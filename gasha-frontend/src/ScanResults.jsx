import { Donut, RC } from './ScanViz.jsx';
import { downloadReport, downloadCsv } from './report.js';

const LEVELS = ['High', 'Medium', 'Low', 'Informational'];
const track = { background: 'rgba(128,128,128,.25)', borderRadius: 4, height: 8 };
const dot = (c) => ({ width: 10, height: 10, borderRadius: 2, background: c, display: 'inline-block', flex: '0 0 auto' });
const clamp2 = { fontSize: 12, opacity: 0.65, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' };

function Card({ title, children, style }) {
  return (
    <div style={{ border: '1px solid rgba(128,128,128,.25)', borderRadius: 12, padding: 16, minWidth: 0, ...style }}>
      <div style={{ fontWeight: 600, marginBottom: 12 }}>{title}</div>
      {children}
    </div>
  );
}

export default function ScanResults({ res, scan }) {
  const n = (k) => res.summary[k] || 0;
  const total = LEVELS.reduce((a, k) => a + n(k), 0);
  const max = Math.max(1, ...LEVELS.map(n));

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <b style={{ fontSize: 18 }}>Scan results</b>
        {scan && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn p" type="button" onClick={() => downloadReport(scan)}>Download report (HTML)</button>
            <button className="btn" type="button" onClick={() => downloadCsv(scan)}>Download CSV</button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 12 }}>
        {LEVELS.map((k) => (
          <div key={k} style={{ padding: 12, borderRadius: 8, border: '1px solid ' + RC[k] }}>
            <div style={{ fontSize: 28, color: RC[k] }}>{n(k)}</div>
            <div>{k}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16, marginTop: 20 }}>
        <Card title="Severity distribution">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, flexWrap: 'wrap' }}>
            <Donut parts={LEVELS.map((k) => [RC[k], n(k)])} label="issues" />
            <div>
              {LEVELS.map((k) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '5px 0', fontSize: 13 }}>
                  <i style={dot(RC[k])} />
                  <span style={{ minWidth: 92 }}>{k}</span>
                  <b>{n(k)}</b>
                  <span style={{ opacity: 0.6 }}>({total ? Math.round((n(k) / total) * 100) : 0}%)</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Issues by severity">
          {LEVELS.map((k) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 0' }}>
              <span style={{ flex: '0 0 96px', fontSize: 13 }}>{k}</span>
              <div style={{ flex: 1, ...track, height: 14 }}>
                <div style={{ width: (n(k) / max) * 100 + '%', height: 14, borderRadius: 4, background: RC[k], transition: 'width .4s' }} />
              </div>
              <b style={{ width: 28, textAlign: 'right' }}>{n(k)}</b>
            </div>
          ))}
        </Card>
      </div>

      <Card title="Affected URLs per issue, grouped by severity" style={{ marginTop: 16 }}>
        {LEVELS.map((k) => {
          const list = res.alerts.filter((a) => a.risk === k);
          if (!list.length) return null;
          const m = Math.max(1, ...list.map((a) => a.count));
          return (
            <div key={k} style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: RC[k], fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>
                <i style={dot(RC[k])} />
                {k.toUpperCase()} · {list.length}
              </div>
              {list.map((a, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '10px 0', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ fontSize: 14 }}>{a.name}</div>
                    <div style={clamp2}>{a.solution}</div>
                  </div>
                  <div style={{ flex: '1 1 160px', ...track }}>
                    <div style={{ width: (a.count / m) * 100 + '%', height: 8, borderRadius: 4, background: RC[k] }} />
                  </div>
                  <b style={{ width: 28, textAlign: 'right' }}>{a.count}</b>
                </div>
              ))}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
