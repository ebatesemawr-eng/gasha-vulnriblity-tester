import { useEffect, useRef, useState } from 'react';

const STEPS = [
  ['Crawl', 'Mapping pages and endpoints'],
  ['Scan', 'Testing for XSS, injection and misconfigurations'],
  ['Report', 'Preparing your results'],
];

function MatrixRain() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const chars = 'GASHA0123456789アイウエオカキクケコサシスセソ<>/{}$#';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, size = 16, drops = [], id = 0, last = 0;

    const fit = () => {
      w = c.offsetWidth;
      h = c.offsetHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = w < 520 ? 12 : 16;
      drops = Array.from({ length: Math.ceil(w / size) }, () => Math.random() * -30);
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
        ctx.shadowColor = 'rgba(0, 255, 102, 0.4)';
        ctx.shadowBlur = 4;
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * size, y * size);
        drops[i] = y * size > h && Math.random() > 0.97 ? 0 : y + 1;
      });
    };
    id = requestAnimationFrame(draw);

    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => { cancelAnimationFrame(id); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} />;
}

export default function ScanLive({ prog, url, liveSummary, onStop }) {
  const H = 450;
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const phase = prog.k === 'Crawling site' ? 0 : 1;
  const overall = phase === 0 ? Math.round(prog.p * 0.35) : Math.round(35 + prog.p * 0.65);
  const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  const mask = 'radial-gradient(ellipse at center, #000 35%, transparent 75%)';

  const totalLive = liveSummary ? (
    (Number(liveSummary.High) || 0) +
    (Number(liveSummary.Medium) || 0) +
    (Number(liveSummary.Low) || 0) +
    (Number(liveSummary.Informational) || 0)
  ) : 0;

  return (
    <section aria-live="polite" style={{ position: 'relative', minHeight: H, marginTop: 24, borderRadius: 16, overflow: 'hidden', border: '1px solid rgba(0,255,102,0.2)', background: 'var(--card)' }}>
      <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: mask, maskImage: mask, pointerEvents: 'none' }}>
        <MatrixRain />
      </div>
      <div style={{ position: 'relative', zIndex: 1, minHeight: H, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '32px 16px', textAlign: 'center', textShadow: '0 0 14px rgba(4,8,5,.95)' }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: 3, opacity: 0.75, fontFamily: '"JetBrains Mono", monospace', color: '#00ff66' }}>AUDITING LIVE TARGET</div>
          <div style={{ fontSize: 20, fontWeight: 600, marginTop: 4, wordBreak: 'break-all' }}>{url}</div>
        </div>

        <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1, color: '#00ff66', textShadow: '0 0 25px rgba(0,255,102,0.45)', fontFamily: '"JetBrains Mono", monospace' }}>{overall}%</div>

        <div style={{ width: 'min(560px, 90%)', height: 6, borderRadius: 3, background: 'rgba(0,255,102,.15)' }}>
          <div style={{ width: overall + '%', height: 6, borderRadius: 3, background: 'linear-gradient(90deg,#00ff66,#10b981)', boxShadow: '0 0 12px rgba(0,255,102,0.6)', transition: 'width .4s' }} />
        </div>

        {totalLive > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 14px', borderRadius: 20, background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(0,255,102,0.3)', fontSize: 13, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span style={{ color: '#00ff66', fontWeight: 600 }}>⚡ Discovered: {totalLive} issues</span>
            {liveSummary.High > 0 && <span style={{ color: '#ef4444' }}>High: {liveSummary.High}</span>}
            {liveSummary.Medium > 0 && <span style={{ color: '#f59e0b' }}>Medium: {liveSummary.Medium}</span>}
            {liveSummary.Low > 0 && <span style={{ color: '#10b981' }}>Low: {liveSummary.Low}</span>}
            {liveSummary.Informational > 0 && <span style={{ color: '#38bdf8' }}>Info: {liveSummary.Informational}</span>}
          </div>
        )}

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

        {onStop && (
          <button
            type="button"
            className="btn"
            onClick={onStop}
            style={{
              marginTop: 6,
              background: 'rgba(245, 158, 11, 0.1)',
              borderColor: '#f59e0b',
              color: '#f59e0b',
              fontSize: 13,
              padding: '8px 18px'
            }}
          >
            ⏹ Stop & Show Results Now
          </button>
        )}
      </div>
    </section>
  );
}
