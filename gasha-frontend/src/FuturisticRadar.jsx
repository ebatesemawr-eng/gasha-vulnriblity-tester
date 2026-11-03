import React, { useEffect, useRef } from 'react';

export default function FuturisticRadar() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let angle = 0;
    let animId;

    const blips = [
      { r: 85, angle: 0.8, size: 4, label: 'XSS FILTER' },
      { r: 130, angle: 2.2, size: 5, label: 'SQLi ENGINE' },
      { r: 175, angle: 4.1, size: 4, label: 'SSL HANDSHAKE' },
      { r: 110, angle: 5.3, size: 4.5, label: 'AUTH BYPASS' },
    ];

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 480;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;

    const render = () => {
      ctx.clearRect(0, 0, size, size);

      // Radar Concentric Circles
      const rings = [60, 110, 160, 210];
      rings.forEach((r, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = idx === rings.length - 1 ? 'rgba(0, 255, 0, 0.6)' : 'rgba(0, 255, 0, 0.25)';
        ctx.lineWidth = idx === rings.length - 1 ? 1.5 : 1;
        if (idx % 2 === 1) {
          ctx.setLineDash([4, 6]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Radar Crosshairs
      ctx.beginPath();
      ctx.moveTo(cx - 220, cy);
      ctx.lineTo(cx + 220, cy);
      ctx.moveTo(cx, cy - 220);
      ctx.lineTo(cx, cy + 220);
      ctx.strokeStyle = 'rgba(0, 255, 0, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Outer Ticks
      for (let i = 0; i < 360; i += 15) {
        const rad = (i * Math.PI) / 180;
        const r1 = 210;
        const r2 = i % 45 === 0 ? 222 : 216;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
        ctx.lineTo(cx + Math.cos(rad) * r2, cy + Math.sin(rad) * r2);
        ctx.strokeStyle = i % 45 === 0 ? '#00ff00' : 'rgba(0, 255, 0, 0.4)';
        ctx.lineWidth = i % 45 === 0 ? 1.5 : 1;
        ctx.stroke();
      }

      // Radar Sweeping Cone
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 210, angle, angle + 0.6);
      ctx.closePath();
      const sweepGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 210);
      sweepGrad.addColorStop(0, 'rgba(0, 255, 0, 0.4)');
      sweepGrad.addColorStop(0.7, 'rgba(0, 255, 0, 0.18)');
      sweepGrad.addColorStop(1, 'rgba(0, 255, 0, 0.0)');
      ctx.fillStyle = sweepGrad;
      ctx.fill();

      // Sweep Leading Edge
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle + 0.6) * 210, cy + Math.sin(angle + 0.6) * 210);
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#00ff00';
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();

      // Render Threat Target Blips
      blips.forEach((blip) => {
        const bx = cx + Math.cos(blip.angle) * blip.r;
        const by = cy + Math.sin(blip.angle) * blip.r;
        const diff = (angle + 0.6 - blip.angle + Math.PI * 4) % (Math.PI * 2);
        const intensity = Math.max(0.2, 1 - diff / 2.5);

        ctx.save();
        ctx.beginPath();
        ctx.arc(bx, by, blip.size * (intensity > 0.8 ? 1.4 : 1), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 255, 0, ${intensity})`;
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = intensity > 0.8 ? 18 : 8;
        ctx.fill();

        // Target Reticle Box
        if (intensity > 0.7) {
          ctx.strokeStyle = `rgba(0, 255, 0, ${intensity * 0.95})`;
          ctx.lineWidth = 1;
          const boxSize = 12;
          ctx.strokeRect(bx - boxSize / 2, by - boxSize / 2, boxSize, boxSize);

          // Mini coordinate tag (White text)
          ctx.font = '8px "JetBrains Mono", monospace';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(blip.label, bx + 10, by - 6);
        }
        ctx.restore();
      });

      angle = (angle + 0.024) % (Math.PI * 2);
      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div className="radar-container" aria-hidden="true">
      <div className="radar-canvas-wrap">
        <canvas ref={canvasRef} className="radar-canvas" />
      </div>

      <div className="radar-core-shield">
        <div className="shield-targeting-reticle" />
        <img
          src="/shield.webp"
          alt="GASHA Quantum Shield"
          className="radar-shield-img"
          width="260"
          height="260"
        />
        <div className="shield-quantum-halo" />
      </div>

      {/* Floating HUD Telemetry Chips */}
      <div className="hud-telemetry-chip chip-top-left">
        <span className="chip-indicator" />
        <span className="chip-label">OWASP 2026: ACTIVE</span>
      </div>

      <div className="hud-telemetry-chip chip-top-right">
        <span className="chip-indicator pulse" />
        <span className="chip-label">HEURISTIC AI: 99.8%</span>
      </div>

      <div className="hud-telemetry-chip chip-bottom-left">
        <span className="chip-label">LATENCY: 12ms</span>
      </div>

      <div className="hud-telemetry-chip chip-bottom-right">
        <span className="chip-label">DEFENSE: SECURED</span>
      </div>
    </div>
  );
}
