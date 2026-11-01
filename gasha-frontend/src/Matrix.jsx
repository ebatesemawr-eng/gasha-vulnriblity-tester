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

    fit();
    window.addEventListener('resize', fit);

    const draw = (now) => {
      id = requestAnimationFrame(draw);
      if (now - last < 50) return;
      last = now;

      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = 'rgba(0, 0, 0, 0.14)';
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
      x.font = `${size}px "JetBrains Mono", Consolas, monospace`;

      for (let i = 0; i < cols; i++) {
        const char = chars[Math.floor(Math.random() * chars.length)];
        const isLead = Math.random() > 0.95;
        
        if (dark) {
          x.fillStyle = isLead ? '#d4ffdf' : (Math.random() > 0.4 ? '#00ff66' : '#059669');
          x.shadowColor = isLead ? 'rgba(0, 255, 102, 0.9)' : 'rgba(0, 255, 102, 0.35)';
          x.shadowBlur = isLead ? 8 : 3;
        } else {
          x.fillStyle = isLead ? '#047857' : '#10b981';
          x.shadowColor = 'transparent';
          x.shadowBlur = 0;
        }

        x.fillText(char, i * size, drops[i] * size);

        if (drops[i] * size > h && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    id = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', fit);
      x.clearRect(0, 0, w, h);
    };
  }, [theme]);

  return <canvas ref={ref} className="matrix" aria-hidden="true" />;
}
