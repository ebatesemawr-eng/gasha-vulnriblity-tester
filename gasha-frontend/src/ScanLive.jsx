import { useEffect, useRef, useState } from 'react';
import { Check, ShieldAlert, Square } from 'lucide-react';

const STEPS = [
  ['Crawl', 'Discovering pages and endpoints'],
  ['Scan', 'Evaluating endpoints for vulnerabilities and misconfigurations'],
  ['Report', 'Compiling assessment results'],
];

export function MatrixRain() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const chars = 'GASHA0123456789アイウエオカキクケコサシスセソ<>/{}$#';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, size = 16, drops = [], speeds = [], id = 0, last = 0;

    const fit = () => {
      w = c.offsetWidth;
      h = c.offsetHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = w < 520 ? 12 : 16;
      drops = Array.from({ length: Math.ceil(w / size) }, () => Math.random() * (h / size));
      speeds = drops.map(() => 0.35 + Math.random() * 0.55);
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
        const x = i * size;
        const trail = 5 + Math.floor((speeds[i] / 0.9) * 4);
        for (let row = trail; row >= 0; row -= 1) {
          const charY = (y - row) * size;
          if (charY < 0 || charY > h) continue;
          ctx.globalAlpha = row === 0 ? 0.95 : 0.58 * (1 - row / (trail + 1));
          ctx.fillStyle = row === 0 ? '#caffd7' : '#00ff66';
          ctx.shadowColor = 'rgba(0, 255, 102, 0.55)';
          ctx.shadowBlur = row === 0 ? 7 : 3;
          ctx.fillText(chars[Math.floor(Math.random() * chars.length)], x, charY);
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        drops[i] = y > h / size + trail && Math.random() > 0.97 ? -Math.random() * 24 : y + speeds[i];
      });
    };
    id = requestAnimationFrame(draw);

    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => { cancelAnimationFrame(id); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} />;
}

export default function ScanLive({ prog, url, liveSummary, onStop, showMatrix = true }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const phase = prog.k === 'Crawling site' ? 0 : 1;
  const overall = Math.min(100, Math.max(0, phase === 0 ? Math.round(prog.p * 0.35) : Math.round(35 + prog.p * 0.65)));
  const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');

  const totalLive = liveSummary ? (
    (Number(liveSummary.High) || 0) +
    (Number(liveSummary.Medium) || 0) +
    (Number(liveSummary.Low) || 0) +
    (Number(liveSummary.Informational) || 0)
  ) : 0;

  // Circular SVG geometry
  const size = 228;
  const center = size / 2;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - overall / 100);
  const rotationDeg = (overall / 100) * 360;

  return (
    <section className="panel scan-live-panel" aria-live="polite">
      {showMatrix && (
        <div className="scan-live-matrix" aria-hidden="true">
          <MatrixRain />
        </div>
      )}

      <div className="scan-live-content">
        <div className="scan-live-header">
          <span className="scan-live-badge">
            <span className="scan-live-dot" />
            <span>AUDITING LIVE TARGET</span>
          </span>
          <div className="scan-live-url">{url}</div>
        </div>

        {/* Circular Scanning Animation */}
        <div className="scan-circle-stage" role="progressbar" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100} aria-label="Website scan progress">
          <div className="scan-pulse-ring" aria-hidden="true" />
          <div className="scan-orbit-outer" aria-hidden="true" />
          <div className="scan-orbit-sweep" aria-hidden="true" />

          <svg className="scan-progress-svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
            <defs>
              <linearGradient id="scanRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00ff66" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>

            {/* Subtle inner guide ring */}
            <circle
              cx={center}
              cy={center}
              r={radius - 14}
              fill="none"
              stroke="rgba(0, 255, 0, 0.14)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />

            {/* Base progress track */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="rgba(0, 255, 0, 0.14)"
              strokeWidth="7"
            />

            {/* Active progress arc */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="url(#scanRingGrad)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${center} ${center})`}
              className="scan-progress-arc"
            />

            {/* Leading indicator dot synced smoothly along circumference */}
            {overall > 0 && overall < 100 && (
              <g
                className="scan-progress-tip-wrap"
                style={{ transform: `rotate(${rotationDeg}deg)`, transformOrigin: `${center}px ${center}px` }}
              >
                <circle
                  cx={center}
                  cy={center - radius}
                  r="5"
                  fill="#ffffff"
                  stroke="#00ff66"
                  strokeWidth="2.5"
                  className="scan-progress-tip"
                />
              </g>
            )}
          </svg>

          <div className="scan-circle-center">
            <span className="scan-circle-phase">STEP {phase + 1}/3 · {phase === 0 ? 'CRAWL' : 'SCAN'}</span>
            <span className="scan-circle-pct">{overall}<small>%</small></span>
            <span className="scan-circle-mode"><i />{phase === 0 ? 'SPIDER CRAWL' : 'ACTIVE SCAN'}</span>
          </div>
        </div>

        {totalLive > 0 && (
          <div className="scan-live-summary">
            <span className="scan-summary-lead">
              <ShieldAlert size={14} />
              <span>Findings detected: {totalLive}</span>
            </span>
            {liveSummary.High > 0 && <span style={{ color: '#ef4444' }}>High: {liveSummary.High}</span>}
            {liveSummary.Medium > 0 && <span style={{ color: '#f59e0b' }}>Medium: {liveSummary.Medium}</span>}
            {liveSummary.Low > 0 && <span style={{ color: '#10b981' }}>Low: {liveSummary.Low}</span>}
            {liveSummary.Informational > 0 && <span style={{ color: '#38bdf8' }}>Info: {liveSummary.Informational}</span>}
          </div>
        )}

        <div className="scan-stepper">
          {STEPS.map(([name], i) => {
            const done = i < phase;
            const active = i === phase;
            return (
              <div key={name} className={`scan-step ${done ? 'is-done' : ''} ${active ? 'is-active' : ''}`}>
                {i > 0 && <span className="scan-step-line" aria-hidden="true" />}
                <span className="scan-step-node">
                  {done ? <Check size={13} strokeWidth={2.8} /> : i + 1}
                </span>
                <span className="scan-step-label">{name}</span>
              </div>
            );
          })}
        </div>

        <div className="scan-live-meta">
          <div className="scan-live-detail">{STEPS[phase][1]}...</div>
          <div className="scan-live-submeta">Elapsed {time} · Current phase {prog.p}%</div>
        </div>

        {onStop && (
          <button
            type="button"
            className="btn scan-stop-btn"
            onClick={onStop}
          >
            <Square size={13} />
            <span>Stop Scan &amp; View Results</span>
          </button>
        )}
      </div>
    </section>
  );
}
