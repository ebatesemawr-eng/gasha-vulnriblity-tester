import ScanLive from './ScanLive.jsx';

export const RC = { High: '#ef4444', Medium: '#f59e0b', Low: '#10b981', Informational: '#00ff66' };

export function ScanStatus(props) {
  return <ScanLive {...props} />;
}

export function Donut({ parts, label = 'issues' }) {
  const total = parts.reduce((a, [, n]) => a + n, 0);
  const r = 52;
  const C = 2 * Math.PI * r;
  let acc = 0;
  return (
    <svg viewBox="0 0 140 140" width="160" height="160" role="img" aria-label={label}>
      <g transform="rotate(-90 70 70)">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(0,255,102,.12)" strokeWidth="18" />
        {total > 0 && parts.map(([color, n], i) => {
          const len = (n / total) * C;
          const el = (
            <circle key={i} cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="18"
              strokeDasharray={len + ' ' + (C - len)} strokeDashoffset={-acc} />
          );
          acc += len;
          return el;
        })}
      </g>
      <text x="70" y="70" textAnchor="middle" fontSize="28" fontWeight="700" fill="currentColor" fontFamily='"JetBrains Mono", monospace'>{total}</text>
      <text x="70" y="90" textAnchor="middle" fontSize="11" fill="currentColor" opacity=".7">{label}</text>
    </svg>
  );
}

export function IssueBars({ alerts }) {
  const max = Math.max(1, ...alerts.map((a) => a.count));
  return (
    <div>
      {alerts.map((a, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0' }}>
          <span title={a.name} style={{ flex: '0 0 38%', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
          <div style={{ flex: 1, background: 'rgba(0,255,102,.12)', borderRadius: 4, height: 10 }}>
            <div style={{ width: (a.count / max) * 100 + '%', height: 10, borderRadius: 4, background: RC[a.risk] || '#888' }} />
          </div>
          <b style={{ width: 24, textAlign: 'right', fontFamily: '"JetBrains Mono", monospace' }}>{a.count}</b>
        </div>
      ))}
    </div>
  );
}

export function ActivityBars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <svg viewBox="0 0 280 120" width="100%" role="img" aria-label="Scans per day">
      {data.map((d, i) => {
        const h = (d.n / max) * 70;
        return (
          <g key={i}>
            <rect x={i * 40 + 8} y={95 - h} width="24" height={h} rx="4" fill="url(#actGrad)" />
            {d.n > 0 && <text x={i * 40 + 20} y={90 - h} textAnchor="middle" fontSize="10" fill="#00ff66" fontFamily='"JetBrains Mono", monospace'>{d.n}</text>}
            <text x={i * 40 + 20} y="112" textAnchor="middle" fontSize="10" fill="currentColor" opacity=".7">{d.label}</text>
          </g>
        );
      })}
      <defs>
        <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00ff66" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
    </svg>
  );
}
