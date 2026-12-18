import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="GASHA Semgrep scanner")
origins = [item.strip() for item in os.getenv("SEMGREP_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if item.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["POST", "GET"], allow_headers=["Content-Type"])

MAX_FILES = 100
MAX_BYTES = 1024 * 1024
MAX_FILE_BYTES = 256 * 1024
ALLOWED_SUFFIXES = {".py", ".js", ".jsx", ".ts", ".tsx", ".java", ".go", ".rb", ".php", ".c", ".h", ".cpp", ".cs", ".kt", ".swift", ".scala", ".rs", ".yaml", ".yml", ".json", ".html", ".vue", ".ex", ".exs"}


class SourceFile(BaseModel):
    path: str
    content: str


class ScanRequest(BaseModel):
    files: list[SourceFile] = Field(default_factory=list)
    repository_url: str | None = None


def github_clone_url(value: str) -> str:
    try:
        parsed = urlsplit(value.strip())
        if parsed.scheme != "https" or parsed.hostname != "github.com" or parsed.port not in (None, 443):
            raise ValueError
        if parsed.username or parsed.password or parsed.query or parsed.fragment:
            raise ValueError
        parts = [part for part in parsed.path.strip("/").split("/") if part]
        if len(parts) != 2:
            raise ValueError
        owner, repository = parts
        if repository.lower().endswith(".git"):
            repository = repository[:-4]
        if not re.fullmatch(r"[A-Za-z0-9_.-]+", owner) or not re.fullmatch(r"[A-Za-z0-9_.-]+", repository):
            raise ValueError
        if owner in {".", ".."} or repository in {".", ".."}:
            raise ValueError
        return f"https://github.com/{owner}/{repository}.git"
    except (ValueError, AttributeError):
        raise HTTPException(400, "Enter a public GitHub repository URL such as https://github.com/owner/repository.")


def repo_source_files(repository_url: str, temp_root: Path) -> tuple[Path, bool, int]:
    if shutil.which("git") is None:
        raise HTTPException(503, "Git is not installed in the scanner service.")
    clone_url = github_clone_url(repository_url)
    repo_root = temp_root / "repository"
    git_env = {
        **os.environ,
        "GIT_TERMINAL_PROMPT": "0",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_LFS_SKIP_SMUDGE": "1",
        "SEMGREP_SEND_METRICS": "off",
    }
    try:
        clone = subprocess.run(
            ["git", "-c", "protocol.ext.allow=never", "-c", "core.hooksPath=/dev/null",
             "clone", "--depth=1", "--filter=blob:none", "--no-checkout", "--quiet", "--",
             clone_url, str(repo_root)],
            capture_output=True, text=True, timeout=35, check=False, env=git_env,
        )
    except subprocess.TimeoutExpired:
        raise HTTPException(504, "Cloning the GitHub repository timed out.")
    except OSError:
        raise HTTPException(503, "Could not start Git to read the repository.")
    if clone.returncode:
        details = (clone.stderr or "").strip()[-1000:]
        raise HTTPException(400, details or "Could not clone the public GitHub repository.")

    try:
        listing = subprocess.run(
            ["git", "-C", str(repo_root), "ls-tree", "-r", "-l", "-z", "HEAD"],
            capture_output=True, timeout=20, check=False, env=git_env,
        )
    except subprocess.TimeoutExpired:
        raise HTTPException(504, "Reading the GitHub repository file list timed out.")
    if listing.returncode:
        raise HTTPException(400, "Could not read the GitHub repository file list.")
    if len(listing.stdout) > 16 * 1024 * 1024:
        raise HTTPException(413, "This GitHub repository has too many files to import safely.")

    entries = []
    for record in listing.stdout.split(b"\0"):
        if not record:
            continue
        metadata, separator, raw_path = record.partition(b"\t")
        fields = metadata.split()
        if not separator or len(fields) != 4 or fields[1] != b"blob" or not fields[3].isdigit():
            continue
        try:
            path = raw_path.decode("utf-8")
        except UnicodeDecodeError:
            continue
        relative = PurePosixPath(path)
        if relative.is_absolute() or not relative.parts or any(part in {"..", "."} for part in relative.parts):
            continue
        if relative.suffix.lower() in ALLOWED_SUFFIXES:
            entries.append((path, fields[2].decode("ascii"), int(fields[3])))

    available = len(entries)
    truncated = available > MAX_FILES
    total = 0
    selected = 0
    for path, object_id, declared_size in entries[:MAX_FILES]:
        if declared_size > MAX_FILE_BYTES or total + declared_size > MAX_BYTES:
            truncated = True
            continue
        try:
            content = subprocess.run(
                ["git", "-C", str(repo_root), "cat-file", "blob", object_id],
                capture_output=True, timeout=10, check=False, env=git_env,
            )
        except subprocess.TimeoutExpired:
            raise HTTPException(504, "Reading source files from the GitHub repository timed out.")
        if content.returncode or len(content.stdout) != declared_size:
            continue
        target = (repo_root / Path(*PurePosixPath(path).parts)).resolve()
        if repo_root not in target.parents:
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content.stdout)
        total += len(content.stdout)
        selected += 1

    if selected == 0:
        raise HTTPException(400, "No supported source files within the scan size limits were found in this repository.")
    if selected < available:
        truncated = True
    return repo_root, truncated, available


@app.get("/health")
def health():
    return {"ok": True, "scanner": "semgrep"}


@app.post("/")
@app.post("/scan")
@app.post("/api/scan")
@app.post("/api/semgrep")
async def scan(body: ScanRequest):
    if body.repository_url and body.files:
        raise HTTPException(400, "Choose uploaded files or a GitHub repository, not both.")
    if not body.repository_url and (len(body.files) < 1 or len(body.files) > MAX_FILES):
        raise HTTPException(400, f"Choose between 1 and {MAX_FILES} source files.")
    if shutil.which("semgrep") is None:
        raise HTTPException(503, "Semgrep CLI is not installed in the scanner service.")

    total = 0
    with tempfile.TemporaryDirectory(prefix="gasha-semgrep-") as temp_dir:
        root = Path(temp_dir).resolve()
        repo_truncated = False
        repo_available = 0
        if body.repository_url:
            root, repo_truncated, repo_available = repo_source_files(body.repository_url, root)
        else:
            for item in body.files:
                relative = PurePosixPath(item.path.replace("\\", "/"))
                if relative.is_absolute() or not relative.parts or any(part in {"..", "."} for part in relative.parts):
                    raise HTTPException(400, "A selected file has an unsafe path.")
                if relative.suffix.lower() not in ALLOWED_SUFFIXES:
                    continue
                encoded = item.content.encode("utf-8")
                total += len(encoded)
                if len(encoded) > MAX_FILE_BYTES or total > MAX_BYTES:
                    raise HTTPException(413, "Selected source exceeds the scan size limit.")
                target = (root / Path(*relative.parts)).resolve()
                if root not in target.parents:
                    raise HTTPException(400, "A selected file has an unsafe path.")
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(encoded)

        if not any(path.is_file() and path.suffix.lower() in ALLOWED_SUFFIXES for path in root.rglob("*")):
            raise HTTPException(400, "No supported source files were selected.")

        try:
            command = ["semgrep", "scan"]
            if os.getenv("SEMGREP_APP_TOKEN"):
                command.append("--pro")
            command.extend(["--config", "p/security-audit", "--json", "--metrics=off", "--quiet", str(root)])
            proc = subprocess.run(
                command,
                capture_output=True, text=True, timeout=120, check=False,
                env={**os.environ, "SEMGREP_SEND_METRICS": "off"},
            )
        except subprocess.TimeoutExpired:
            raise HTTPException(504, "Semgrep scan timed out after 120 seconds.")
        except OSError:
            raise HTTPException(503, "Could not start the Semgrep CLI.")

        # Semgrep returns exit code 1 when it finds results; JSON is still valid.
        try:
            output = json.loads(proc.stdout)
        except (json.JSONDecodeError, TypeError):
            details = (proc.stderr or "").strip()[-1500:]
            raise HTTPException(502, details or "Semgrep did not return valid JSON results.")
        if proc.returncode not in (0, 1):
            details = (proc.stderr or "").strip()[-1500:]
            raise HTTPException(502, details or "Semgrep scan failed.")

        # Return paths relative to the submitted workspace, never the temp directory.
        for finding in output.get("results", []):
            finding_path = Path(finding.get("path", ""))
            try:
                finding["path"] = finding_path.resolve().relative_to(root).as_posix()
            except (ValueError, OSError):
                finding["path"] = finding_path.name
        output["errors"] = output.get("errors", [])
        output["files_scanned"] = sum(
            1 for path in root.rglob("*")
            if path.is_file() and ".git" not in path.parts and path.suffix.lower() in ALLOWED_SUFFIXES
        )
        if body.repository_url:
            output["repository_url"] = github_clone_url(body.repository_url).removesuffix(".git")
            output["repository_files_available"] = repo_available
            output["repository_files_truncated"] = repo_truncated
        return output
