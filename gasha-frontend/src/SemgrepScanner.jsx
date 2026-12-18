import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Code2, FileCode2, FolderOpen, GitBranch, Loader2, PieChart, ScanLine, ShieldCheck } from 'lucide-react';
import { MatrixRain } from './ScanLive.jsx';

const configuredApi = import.meta.env.VITE_SEMGREP_API_URL || '/api/semgrep';
const API = (() => {
  const value = configuredApi.replace(/\/$/, '');
  if (value.startsWith('/') || /\/api\/semgrep$|\/scan$/.test(value)) return value;
  return `${value}/api/semgrep`;
})();
const COLORS = { ERROR: '#ef4444', WARNING: '#f59e0b', INFO: '#38bdf8' };
const MAX_FILES = 100;
const MAX_BYTES = 1024 * 1024;
const readable = (raw) => raw === 'ERROR' ? 'High' : raw === 'WARNING' ? 'Medium' : 'Low';
const LANGUAGES = {
  py: ['Python', 'python'], js: ['JavaScript', 'javascript'], jsx: ['React JSX', 'react'],
  ts: ['TypeScript', 'typescript'], tsx: ['React TSX', 'react'], java: ['Java', 'java'],
  go: ['Go', 'go'], rb: ['Ruby', 'ruby'], php: ['PHP', 'php'], c: ['C', 'c'],
  h: ['C / C++ header', 'cplusplus'], cpp: ['C++', 'cplusplus'], cs: ['C#', 'csharp'],
  kt: ['Kotlin', 'kotlin'], swift: ['Swift', 'swift'], scala: ['Scala', 'scala'],
  rs: ['Rust', 'rust'], yaml: ['YAML', 'yaml'], yml: ['YAML', 'yaml'],
  json: ['JSON', 'json'], html: ['HTML', 'html5'], vue: ['Vue', 'vuejs'],
  ex: ['Elixir', 'elixir'], exs: ['Elixir', 'elixir'],
};

function LanguageLogo({ path }) {
  const extension = path.split('.').pop()?.toLowerCase();
  const [name, icon] = LANGUAGES[extension] || ['Source file', null];
  const [failed, setFailed] = useState(false);
  if (!icon || failed) return <span className="semgrep-language-fallback" title={name} aria-label={name}>{extension?.slice(0, 3) || 'src'}</span>;
  return <img className="semgrep-language-logo" src={`https://cdn.jsdelivr.net/gh/devicons/devicon@2.16.0/icons/${icon}/${icon}-original.svg`} alt={`${name} logo`} title={name} onError={() => setFailed(true)} />;
}

function CodeScanProgress({ count, source }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return <section className="panel code-scan-progress" aria-live="polite">
    <div className="code-scan-rain" aria-hidden="true"><MatrixRain /></div>
    <div className="code-scan-progress-content">
      <div className="code-scan-target">
        <span className="code-scan-eyebrow"><i /> AUDITING SOURCE FILES</span>
        <strong>{source || `${count} ${count === 1 ? 'file' : 'files'} selected`}</strong>
      </div>
      <div className="code-scan-spinner" role="progressbar" aria-label="Semgrep scan in progress">
        <div className="code-scan-spinner-core">
          <span>LIVE ANALYSIS</span>
          <Code2 size={34} />
          <b>SCANNING</b>
        </div>
      </div>
      <div className="code-scan-steps" aria-label="Scan steps">
        {['Scan', 'Analyze', 'Report'].map((step, index) => <div key={step} className={`code-scan-step ${index === 0 ? 'is-active' : ''}`}>
          <span>{index + 1}</span><b>{step}</b>
        </div>)}
      </div>
      <div className="code-scan-status">Applying Semgrep security audit rules…</div>
      <div className="code-scan-progress-meta"><span>{source ? 'Public repository' : `${count} ${count === 1 ? 'file' : 'files'} queued`}</span><span>Elapsed {elapsed}</span></div>
      <small>Keep this page open while the scan runs.</small>
    </div>
  </section>;
}

export default function SemgrepScanner() {
  const folderRef = useRef(null);
  const filesRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [selected, setSelected] = useState({});
  const [busy, setBusy] = useState(false);
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [activeSource, setActiveSource] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const chosen = useMemo(() => files.filter((f) => selected[f.key]), [files, selected]);
  const severities = useMemo(() => (result?.results || []).reduce((acc, finding) => {
    const level = finding.extra?.severity || 'INFO';
    acc[level] = (acc[level] || 0) + 1;
    return acc;
  }, { ERROR: 0, WARNING: 0, INFO: 0 }), [result]);
  const rules = useMemo(() => {
    const acc = {};
    (result?.results || []).forEach((finding) => { acc[finding.check_id] = (acc[finding.check_id] || 0) + 1; });
    return Object.entries(acc).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [result]);
  const total = (result?.results || []).length;
  const parts = Object.entries(severities).filter(([, count]) => count > 0);
  let offset = 0;
  const gradient = parts.length ? `conic-gradient(${parts.map(([level, count]) => {
    const start = offset; offset += count / total * 100;
    return `${COLORS[level] || COLORS.INFO} ${start}% ${offset}%`;
  }).join(', ')})` : 'conic-gradient(#334155 0% 100%)';

  function addFiles(list) {
    const incoming = Array.from(list || []).filter((file) => file.size <= 256 * 1024 && !file.name.startsWith('.'));
    const combined = [...files];
    for (const file of incoming) {
      const key = file.webkitRelativePath || file.name;
      if (!combined.some((item) => item.key === key)) combined.push({ key, file });
    }
    const next = combined.slice(0, MAX_FILES);
    setFiles(next);
    setSelected(Object.fromEntries(next.map((item) => [item.key, true])));
    setError(incoming.length > MAX_FILES ? `Only the first ${MAX_FILES} files can be added.` : '');
    setResult(null);
  }

  async function scan(repoUrl = '') {
    const targetRepo = repoUrl.trim();
    if (!targetRepo && !chosen.length) return setError('Choose source files or enter a GitHub repository URL to scan.');
    setActiveSource(targetRepo);
    setBusy(true); setError(''); setResult(null);
    try {
      const payloadFiles = targetRepo ? [] : await Promise.all(chosen.map(async ({ key, file }) => ({ path: key, content: await file.text() })));
      const bytes = payloadFiles.reduce((sum, item) => sum + new Blob([item.content]).size, 0);
      if (bytes > MAX_BYTES) throw new Error('Selected source exceeds the 1 MB scan limit. Select fewer or smaller files.');
      const candidates = [API];
      if (/^https?:\/\//i.test(API)) {
        const origin = new URL(API).origin;
        for (const path of ['/api/semgrep', '/scan', '/']) {
          const fallback = `${origin}${path}`;
          if (!candidates.includes(fallback)) candidates.push(fallback);
        }
      }
      let response, data;
      for (const endpoint of candidates) {
        response = await fetch(endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(targetRepo ? { repository_url: targetRepo } : { files: payloadFiles }),
        });
        const responseText = await response.text();
        try { data = JSON.parse(responseText); }
        catch { data = { error: responseText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240) }; }
        if (response.status !== 404) break;
      }
      if (!response.ok) {
        let failedPath = '';
        try { failedPath = new URL(response.url, window.location.origin).pathname; } catch {}
        throw new Error(data.error || data.detail || data.message || `HTTP ${response.status} from ${failedPath || 'scanner endpoint'}. Check that the API route and Semgrep service are deployed at the configured URL.`);
      }
      setResult(data);
    } catch (e) {
      setError(e.message || 'Could not reach the Semgrep service.');
    } finally { setBusy(false); }
  }

  return <div className="semgrep-page">
    <div className="panel semgrep-intro"><div className="semgrep-intro-icon"><Code2 size={22} /></div><div><h3>Semgrep source code analysis</h3><p>Choose a project folder or individual files. Selected source is sent to the configured Semgrep scanner service for analysis.</p></div></div>
    {busy ? <CodeScanProgress count={chosen.length} source={activeSource} /> : <>
    <form className="panel semgrep-github-source" onSubmit={(event) => { event.preventDefault(); scan(repositoryUrl); }}>
      <div className="semgrep-github-heading"><GitBranch size={19} /><div><h3>Scan a GitHub repository</h3><p>Import a public repository’s default branch directly into the Code Scanner.</p></div></div>
      <div className="semgrep-github-controls"><input type="url" value={repositoryUrl} onChange={(event) => setRepositoryUrl(event.target.value)} placeholder="https://github.com/owner/repository" aria-label="Public GitHub repository URL" required /><button type="submit" className="btn p" disabled={!repositoryUrl.trim()}><GitBranch size={15} /> Scan repository</button></div>
      <small>Only public GitHub repositories are supported. Up to 100 supported source files and 1 MB are scanned.</small>
    </form>
    <div className="panel semgrep-picker">
      <div className="semgrep-picker-head"><div><h3><FolderOpen size={18} /> Select source files</h3><p>Up to {MAX_FILES} files and 1 MB of source per scan. Files larger than 256 KB are skipped.</p></div><div className="semgrep-actions">
        <button type="button" className="btn" onClick={() => folderRef.current?.click()}><FolderOpen size={15} /> Choose folder</button>
        <button type="button" className="btn" onClick={() => filesRef.current?.click()}><FileCode2 size={15} /> Choose files</button>
        <input ref={folderRef} hidden type="file" multiple webkitdirectory="" onChange={(e) => addFiles(e.target.files)} />
        <input ref={filesRef} hidden type="file" multiple onChange={(e) => addFiles(e.target.files)} />
      </div></div>
      {files.length > 0 && <><div className="semgrep-file-tools"><label><input type="checkbox" checked={chosen.length === files.length} onChange={(e) => setSelected(Object.fromEntries(files.map((f) => [f.key, e.target.checked])))} /> Select all ({chosen.length}/{files.length})</label><button className="semgrep-clear" type="button" onClick={() => { setFiles([]); setSelected({}); setResult(null); }}>Clear</button></div>
        <div className="semgrep-file-list">{files.map(({ key, file }) => <label className="semgrep-file" key={key}><input type="checkbox" checked={!!selected[key]} onChange={(e) => setSelected((old) => ({ ...old, [key]: e.target.checked }))} /><LanguageLogo path={key} /><span title={key}>{key}</span><small>{Math.ceil(file.size / 1024)} KB</small></label>)}</div></>}
      {files.length === 0 && <button type="button" className="semgrep-drop" onClick={() => folderRef.current?.click()}><FolderOpen size={28} /><b>Choose a folder or source files</b><span>Your files stay in your browser until you start the scan.</span></button>}
      <div className="semgrep-scan-row"><span><ShieldCheck size={15} /> Scan only code you are authorized to assess.</span><button type="button" className="btn p" onClick={() => scan()} disabled={busy || !chosen.length}>{busy ? <><Loader2 size={15} className="semgrep-spin" /> Scanning…</> : <><ScanLine size={15} /> Scan with Semgrep</>}</button></div>
    </div></>}
    {error && <div className="empty" role="alert"><b>Scanner notice</b>{error}</div>}
    {result && <>
      <div className="semgrep-summary"><div className="panel semgrep-total"><span>Total findings</span><b>{total}</b><small>{result.repository_files_truncated ? `Scanned ${result.files_scanned} of ${result.repository_files_available} supported repository files` : result.errors?.length ? `${result.errors.length} scanner message(s)` : 'Semgrep scan complete'}</small></div>{Object.entries(severities).map(([level, count]) => <div className="panel semgrep-total" key={level}><span style={{ color: COLORS[level] }}>{readable(level)}</span><b>{count}</b><small>{level}</small></div>)}</div>
      <div className="semgrep-chart-grid">
        <div className="panel"><h3><PieChart size={17} /> Findings by severity</h3><div className="semgrep-pie-wrap"><div className="semgrep-pie" style={{ background: gradient }}><div><b>{total}</b><small>findings</small></div></div><div className="semgrep-legend">{Object.entries(severities).map(([level, count]) => <span key={level}><i style={{ background: COLORS[level] }} />{readable(level)}<b>{count}</b></span>)}</div></div></div>
        <div className="panel"><h3><BarChart3 size={17} /> Most common rules</h3>{rules.length ? <div className="semgrep-bars">{rules.map(([name, count]) => <div className="semgrep-bar-row" key={name}><span title={name}>{name.split('.').pop()}</span><div><i style={{ width: `${count / rules[0][1] * 100}%` }} /></div><b>{count}</b></div>)}</div> : <p className="semgrep-no-findings">No matching findings for the selected files.</p>}</div>
      </div>
      <div className="panel semgrep-findings"><h3><ShieldCheck size={17} /> Findings</h3>{total ? <div className="semgrep-result-list">{result.results.map((finding, idx) => <article className="semgrep-result" key={`${finding.check_id}-${finding.path}-${finding.start?.line}-${idx}`}><div className="semgrep-result-top"><b>{finding.check_id}</b><span style={{ color: COLORS[finding.extra?.severity] || COLORS.INFO }}>{readable(finding.extra?.severity || 'INFO')}</span></div><p>{finding.extra?.message || 'Semgrep reported a matching rule.'}</p><small>{finding.path}:{finding.start?.line || 1}{finding.end?.line && finding.end.line !== finding.start?.line ? `–${finding.end.line}` : ''}</small>{finding.extra?.lines && <pre>{finding.extra.lines}</pre>}</article>)}</div> : <p className="semgrep-no-findings">No findings were reported. Results depend on the rules configured by the scanner service.</p>}</div>
    </>}
  </div>;
}
