import { useEffect, useRef, useState } from 'react';

export const RC = { High: '#ef4444', Medium: '#f59e0b', Low: '#10b981', Informational: '#00ff66' };

export function MatrixRain() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const chars = 'GASHA0123456789アイウエオカキクケコサシスセソ<>/{}$#';
    const size = 16;
    let w, h, drops, id, last = 0;
    const fit = () => {
      w = c.width = c.offsetWidth;
      h = c.height = c.offsetHeight;
      drops = Array.from({ length: Math.floor(w / size) }, () => Math.random() * -30);
    };
    fit();
    const draw = (ts) => {
      id = requestAnimationFrame(draw);
      if (ts - last < 55) return;
      last = ts;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = size + 'px "JetBrains Mono", monospace';
      drops.forEach((y, i) => {
        ctx.fillStyle = Math.random() > 0.96 ? '#d4ffdf' : '#00ff66';
        ctx.shadowColor = 'rgba(0, 255, 102, 0.5)';
        ctx.shadowBlur = 4;
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * size, y * size);
        drops[i] = y * size > h && Math.random() > 0.97 ? 0 : y + 1;
      });
    };
    id = requestAnimationFrame(draw);
    window.addEventListener('resize', fit);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', fit); };
  }, []);
  return <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} />;
}

const STEPS = [
  ['Crawl', 'Mapping pages and endpoints'],
  ['Scan', 'Testing for XSS, injection and misconfigurations'],
  ['Report', 'Preparing your results'],
];

export function ScanStatus({ prog, url }) {
  const H = 420;
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const phase = prog.k === 'Crawling site' ? 0 : 1;
  const overall = phase === 0 ? Math.round(prog.p * 0.3) : Math.round(30 + prog.p * 0.7);
  const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  const mask = 'radial-gradient(ellipse at center, #000 35%, transparent 75%)';
  return (
    <section aria-live="polite" style={{ position: 'relative', minHeight: H, marginTop: 24 }}>
      <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: mask, maskImage: mask }}>
        <MatrixRain />
      </div>
      <div style={{ position: 'relative', zIndex: 1, minHeight: H, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, padding: '32px 16px', textAlign: 'center', textShadow: '0 0 14px rgba(4,8,5,.95)' }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: 3, opacity: 0.75, fontFamily: '"JetBrains Mono", monospace', color: '#00ff66' }}>SCANNING TARGET</div>
          <div style={{ fontSize: 20, fontWeight: 600, marginTop: 4, wordBreak: 'break-all' }}>{url}</div>
        </div>
        <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1, color: '#00ff66', textShadow: '0 0 25px rgba(0,255,102,0.45)', fontFamily: '"JetBrains Mono", monospace' }}>{overall}%</div>
        <div style={{ width: 'min(560px, 90%)', height: 6, borderRadius: 3, background: 'rgba(0,255,102,.15)' }}>
          <div style={{ width: overall + '%', height: 6, borderRadius: 3, background: 'linear-gradient(90deg,#00ff66,#10b981)', boxShadow: '0 0 12px rgba(0,255,102,0.6)', transition: 'width .4s' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
          {STEPS.map(([name], i) => {
            const done = i < phase;
            const active = i === phase;
            const col = done || active ? '#00ff66' : 'rgba(128,128,128,.75)';
            return (
              <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {i > 0 && <span style={{ width: 36, height: 2, background: done || active ? '#00ff66' : 'rgba(128,128,128,.4)' }} />}
                <span style={{ width: 26, height: 26, borderRadius: '50%', border: '2px solid ' + col, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, color: active ? '#040805' : col, background: active ? col : 'transparent', boxShadow: active ? '0 0 10px rgba(0,255,102,0.5)' : 'none' }}>{done ? '✓' : i + 1}</span>
                <span style={{ fontSize: 13, fontWeight: active ? 700 : 500, color: col }}>{name}</span>
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: 14 }}>{STEPS[phase][1]}...</div>
        <div style={{ fontSize: 12, opacity: 0.7, fontFamily: '"JetBrains Mono", monospace' }}>Elapsed {time} · Step progress {prog.p}%</div>
      </div>
    </section>
  );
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
