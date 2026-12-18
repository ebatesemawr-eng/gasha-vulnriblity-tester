import { useEffect, useRef, useState } from 'react';
import { Square } from 'lucide-react';

const STEPS = [
  ['Crawl', 'Discovering pages and endpoints'],
  ['Scan', 'Evaluating endpoints for vulnerabilities and misconfigurations'],
  ['Report', 'Compiling assessment results'],
];

const ACTIVITIES = {
  crawl: [
    'resolving target host and establishing TLS session',
    'discovering robots.txt, sitemap, and public routes',
    'crawling links, forms, scripts, and API endpoints',
    'fingerprinting frameworks and server responses',
  ],
  scan: [
    'checking security headers and content policies',
    'auditing cookies, sessions, and transport settings',
    'testing discovered parameters for injection patterns',
    'correlating responses with vulnerability signatures',
  ],
};

export function MatrixRain() {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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

export default function ScanLive({ prog, url, liveSummary, onStop, showMatrix = true }) {
  const [sec, setSec] = useState(0);
  const [typedCommand, setTypedCommand] = useState('');
  useEffect(() => {
    const id = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const phase = prog.k === 'Crawling site' ? 0 : 1;
  const overall = Math.min(100, Math.max(0, phase === 0 ? Math.round(prog.p * 0.35) : Math.round(35 + prog.p * 0.65)));
  const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');

  const command = phase === 0
    ? `gasha crawl --target ${url}`
    : `gasha probe --target ${url} --depth=active`;
  const activityList = ACTIVITIES[phase === 0 ? 'crawl' : 'scan'];
  const activityIndex = Math.min(activityList.length - 1, Math.floor((Number(prog.p) || 0) / 26));
  const currentActivity = activityList[activityIndex];

  useEffect(() => {
    setTypedCommand('');
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setTypedCommand(command.slice(0, i));
      if (i >= command.length) clearInterval(id);
    }, 24);
    return () => clearInterval(id);
  }, [command]);

  const totalLive = liveSummary ? (
    (Number(liveSummary.High) || 0) +
    (Number(liveSummary.Medium) || 0) +
    (Number(liveSummary.Low) || 0) +
    (Number(liveSummary.Informational) || 0)
  ) : 0;

  return (
    <section className="panel scan-live-panel" aria-live="polite">
      {showMatrix && (
        <div className="scan-live-matrix" aria-hidden="true">
          <MatrixRain />
        </div>
      )}

      <div className="scan-live-content">
        <div className="scan-terminal" aria-label="Live scan terminal output">
          <div className="scan-terminal-bar">
            <span className="terminal-dot terminal-dot-red" />
            <span className="terminal-dot terminal-dot-yellow" />
            <span className="terminal-dot terminal-dot-green" />
            <span className="scan-terminal-title">gasha-scanner / live</span>
          </div>
          <div className="scan-terminal-body">
            <div><span className="terminal-prompt">$</span> {typedCommand} <span className="terminal-progress">[{overall}%]</span><span className="terminal-cursor" /></div>
            <div className="terminal-output"><span className="terminal-ok">[ok]</span> target handshake established</div>
            <div className="terminal-output terminal-active-line"><span className="terminal-info">[run]</span> {currentActivity}</div>
            <div className="terminal-output"><span className="terminal-info">[···]</span> {STEPS[phase][1].toLowerCase()} <span className="terminal-progress">{overall}%</span></div>
            <div className="terminal-output terminal-dim">{totalLive ? `findings buffered: ${totalLive}` : 'no findings confirmed yet'}<span className="terminal-cursor terminal-cursor-small" /></div>
            <div className="terminal-progress-track" role="progressbar" aria-valuenow={overall} aria-valuemin="0" aria-valuemax="100" aria-label="Website scan progress"><span style={{ width: `${overall}%` }} /></div>
          </div>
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
