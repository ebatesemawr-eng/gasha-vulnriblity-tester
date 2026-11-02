import React, { useEffect, useRef } from 'react';

export default function Matrix({ theme }) {
  const ref = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = ref.current;
    if (!c) return;
    const x = c.getContext('2d');
    const size = 16;
    const dark = theme === 'dark';
    const chars = '01アイウエオカキクケコサシスセソタチツテト0123456789ABCDEF$#@%&*<>{}[]/\\=+~'.split('');
    let w, h, cols, drops, id, last = 0;
    let mouse = { x: -1000, y: -1000, active: false };

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / size);
      drops = Array.from({ length: cols }, () => Math.random() * (h / size));
    };

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    const draw = (now) => {
      id = requestAnimationFrame(draw);
      if (now - last < 45) return;
      last = now;

      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = 'rgba(0, 0, 0, 0.14)';
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
      x.font = `${size}px "JetBrains Mono", Consolas, monospace`;

      for (let i = 0; i < cols; i++) {
        const char = chars[Math.floor(Math.random() * chars.length)];
        const isLead = Math.random() > 0.95;
        const px = i * size;
        const py = drops[i] * size;

        // Interactive mouse proximity field
        let nearMouse = false;
        if (mouse.active) {
          const dx = px - mouse.x;
          const dy = py - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 110) {
            nearMouse = true;
            if (Math.random() > 0.7) {
              x.beginPath();
              x.moveTo(mouse.x, mouse.y);
              x.lineTo(px, py);
              x.strokeStyle = `rgba(0, 229, 255, ${0.2 * (1 - dist / 110)})`;
              x.lineWidth = 1;
              x.stroke();
            }
          }
        }

        if (dark) {
          if (nearMouse) {
            x.fillStyle = '#00e5ff';
            x.shadowColor = 'rgba(0, 229, 255, 0.9)';
            x.shadowBlur = 10;
          } else {
            x.fillStyle = isLead ? '#d4ffdf' : (Math.random() > 0.4 ? '#00ff66' : '#059669');
            x.shadowColor = isLead ? 'rgba(0, 255, 102, 0.9)' : 'rgba(0, 255, 102, 0.35)';
            x.shadowBlur = isLead ? 8 : 3;
          }
        } else {
          x.fillStyle = nearMouse ? '#0284c7' : (isLead ? '#047857' : '#10b981');
          x.shadowColor = 'transparent';
          x.shadowBlur = 0;
        }

        x.fillText(char, px, py);

        if (py > h && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    id = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', fit);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      x.clearRect(0, 0, w, h);
    };
  }, [theme]);

  return <canvas ref={ref} className="matrix" aria-hidden="true" />;
}
