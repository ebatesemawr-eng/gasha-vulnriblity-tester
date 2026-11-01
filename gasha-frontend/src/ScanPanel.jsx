import { useState, useRef, useEffect } from 'react';
import { startSpider, startActive, getStatus, getResults } from './scanApi';

const COLORS = {
  High: '#e5484d',
  Medium: '#f5a524',
  Low: '#d4b106',
  Informational: '#3e8ef7',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function ScanPanel() {
  const [url, setUrl] = useState('http://127.0.0.1:9000');
  const [phase, setPhase] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  async function run() {
    setError('');
    setResults(null);
    setProgress(0);
    setPhase('spider');
    try {
      const s = await startSpider(url);
      let p = 0;
      while (p < 100) {
        await sleep(2000);
        if (!alive.current) return;
        p = (await getStatus({ spiderId: s.spiderId })).progress;
        setProgress(p);
      }

      setPhase('active');
      setProgress(0);
      const a = await startActive(url);
      p = 0;
      while (p < 100) {
        await sleep(3000);
        if (!alive.current) return;
        p = (await getStatus({ scanId: a.scanId })).progress;
        setProgress(p);
      }

      setResults(await getResults(url));
      setPhase('done');
    } catch (e) {
      setError(e.message);
      setPhase('idle');
    }
  }

  const busy = phase === 'spider' || phase === 'active';
  const label = phase === 'spider' ? 'Crawling site' : phase === 'active' ? 'Scanning for vulnerabilities' : '';

  return (
    <div style={{ maxWidth: 900, margin: '24px auto', padding: 16 }}>
      <h2>Scan a website</h2>
      <p style={{ opacity: 0.7 }}>Only scan sites you own or have written permission to test.</p>

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          style={{ flex: 1, padding: 8 }}
          disabled={busy}
        />
        <button onClick={run} disabled={busy || !url} style={{ padding: '8px 16px' }}>
          {busy ? 'Scanning...' : 'Start scan'}
        </button>
      </div>

      {error && <p style={{ color: '#e5484d' }}>Error: {error}</p>}

      {busy && (
        <div style={{ marginTop: 16 }}>
          <div>{label}: {progress}%</div>
          <div style={{ background: '#333', height: 10, borderRadius: 5, marginTop: 6 }}>
            <div style={{ width: progress + '%', height: 10, borderRadius: 5, background: '#3e8ef7', transition: 'width .3s' }} />
          </div>
        </div>
      )}

      {results && (
        <div style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            {Object.entries(results.summary).map(([risk, n]) => (
              <div key={risk} style={{ flex: 1, padding: 12, borderRadius: 8, border: '1px solid ' + COLORS[risk] }}>
                <div style={{ fontSize: 28, color: COLORS[risk] }}>{n}</div>
                <div>{risk}</div>
              </div>
            ))}
          </div>

          <table style={{ width: '100%', marginTop: 16, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left' }}>
                <th>Severity</th><th>Issue</th><th>Affected URLs</th>
              </tr>
            </thead>
            <tbody>
              {results.alerts.map((a, i) => (
                <tr key={i} style={{ borderTop: '1px solid #444' }}>
                  <td style={{ color: COLORS[a.risk], fontWeight: 600, padding: 8 }}>{a.risk}</td>
                  <td style={{ padding: 8 }}>
                    {a.name}
                    <div style={{ fontSize: 12, opacity: 0.7 }}>{a.solution.split('\n')[0]}</div>
                  </td>
                  <td style={{ padding: 8 }}>{a.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
