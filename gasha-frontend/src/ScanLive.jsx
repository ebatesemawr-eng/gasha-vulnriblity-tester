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
      ctx.font = size + 'px monospace';
      drops.forEach((y, i) => {
        ctx.fillStyle = Math.random() > 0.96 ? '#d9fff9' : '#19d3c5';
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

export default function ScanStatus({ prog, url }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const phase = prog.k === 'Crawling site' ? 0 : 1;
  const overall = phase === 0 ? Math.round(prog.p * 0.3) : Math.round(30 + prog.p * 0.7);
  const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  const mask = 'linear-gradient(to bottom, transparent 0%, #000 16%, #000 84%, transparent 100%)';

  return (
    <section aria-live="polite" style={{ position: 'relative', width: '100%', minHeight: 'clamp(340px, 55vh, 520px)', marginTop: 24 }}>
      <div style={{ position: 'absolute', inset: 0, WebkitMaskImage: mask, maskImage: mask }}>
        <MatrixRain />
      </div>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, rgba(5,10,20,.75) 0%, transparent 60%)', pointerEvents: 'none' }} />
      <div style={{
        position: 'relative', zIndex: 1, minHeight: 'inherit', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 18, padding: '32px 16px', textAlign: 'center',
        textShadow: '0 0 14px rgba(5,10,20,.95)',
      }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: 3, opacity: 0.75 }}>SCANNING TARGET</div>
          <div style={{ fontSize: 'clamp(15px, 2.6vw, 20px)', fontWeight: 600, marginTop: 4, wordBreak: 'break-all' }}>{url}</div>
        </div>
        <div style={{ fontSize: 'clamp(46px, 11vw, 72px)', fontWeight: 700, lineHeight: 1, color: '#19d3c5' }}>{overall}%</div>
        <div style={{ width: 'min(560px, 90%)', height: 6, borderRadius: 3, background: 'rgba(128,128,128,.35)' }}>
          <div style={{ width: overall + '%', height: 6, borderRadius: 3, background: 'linear-gradient(90deg,#19d3c5,#287BFF)', transition: 'width .4s' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
          {STEPS.map(([name], i) => {
            const done = i < phase;
            const active = i === phase;
            const col = done || active ? '#19d3c5' : 'rgba(128,128,128,.75)';
            return (
              <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {i > 0 && <span style={{ width: 28, height: 2, background: done || active ? '#19d3c5' : 'rgba(128,128,128,.4)' }} />}
                <span style={{ width: 26, height: 26, borderRadius: '50%', border: '2px solid ' + col, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, color: active ? '#050a14' : col, background: active ? col : 'transparent' }}>{done ? '✓' : i + 1}</span>
                <span style={{ fontSize: 13, fontWeight: active ? 700 : 500, color: col }}>{name}</span>
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: 14 }}>{STEPS[phase][1]}...</div>
        <div style={{ fontSize: 12, opacity: 0.7 }}>Elapsed {time} · Step progress {prog.p}%</div>
      </div>
    </section>
  );
}
