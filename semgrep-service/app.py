import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path, PurePosixPath

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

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
    files: list[SourceFile]


@app.get("/health")
def health():
    return {"ok": True, "scanner": "semgrep"}


@app.post("/")
@app.post("/scan")
@app.post("/api/scan")
@app.post("/api/semgrep")
async def scan(body: ScanRequest):
    if len(body.files) < 1 or len(body.files) > MAX_FILES:
        raise HTTPException(400, f"Choose between 1 and {MAX_FILES} source files.")
    if shutil.which("semgrep") is None:
        raise HTTPException(503, "Semgrep CLI is not installed in the scanner service.")

    total = 0
    with tempfile.TemporaryDirectory(prefix="gasha-semgrep-") as temp_dir:
        root = Path(temp_dir).resolve()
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

        if not any(root.rglob("*")):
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
        output["files_scanned"] = sum(1 for path in root.rglob("*") if path.is_file())
        return output
