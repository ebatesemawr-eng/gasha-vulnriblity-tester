import React, { useEffect, useRef } from 'react';

/**
 * Matrix Cyber Rain Engine
 * - Pure Hacker Green (#00ff00) over Solid Black (#000000)
 * - Authentic Katakana, Hex, Binary, and Cyber Symbols
 * - Dynamic Multi-speed Parallax Streams with Mutating Code
 * - Interactive Mouse Ripple Field and Cyber Data Packets
 */

const KATAKANA = 'ｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ';
const HEX_BINARY = '0101010123456789ABCDEF';
const CYBER_SYMBOLS = '<>{}[]/*-+~%&|#$_=;:';
const ALL_CHARS = (KATAKANA + HEX_BINARY + CYBER_SYMBOLS).split('');

function getRandomChar() {
  return ALL_CHARS[Math.floor(Math.random() * ALL_CHARS.length)];
}

export default function Matrix({ theme, enabled = true }) {
  const ref = useRef(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const x = c.getContext('2d');

    // If disabled by user setting, clear canvas and stop immediately
    if (!enabled) {
      x.clearRect(0, 0, c.width, c.height);
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const dark = theme === 'dark';
    let w = window.innerWidth;
    let h = window.innerHeight;
    let animId;
    let lastTime = 0;
    const mouse = { x: -2000, y: -2000, active: false };

    // Column configuration
    const colWidth = 19;
    let cols = 0;
    let columns = [];

    // Floating cyber data nodes
    let particles = [];
    const numParticles = 24;

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / colWidth);
      columns = [];

      for (let i = 0; i < cols; i++) {
        const isForeground = Math.random() > 0.45;
        const fontSize = isForeground ? 16 : 13;
        const speed = isForeground
          ? 0.9 + Math.random() * 1.5
          : 0.5 + Math.random() * 0.9;
        const len = Math.floor(10 + Math.random() * 22);

        columns.push({
          x: i * colWidth,
          y: Math.random() * (h / fontSize), // Initial staggered drop
          speed,
          baseSpeed: speed,
          fontSize,
          length: len,
          isForeground,
          chars: Array.from({ length: len }, () => getRandomChar()),
          lastMutation: 0,
        });
      }

      // Initialize floating cyber particles
      particles = [];
      for (let p = 0; p < numParticles; p++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.4 - Math.random() * 0.7,
          size: 1 + Math.random() * 2,
          alpha: 0.2 + Math.random() * 0.6,
        });
      }
    };

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
      mouse.x = -2000;
      mouse.y = -2000;
    };

    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    const draw = (timestamp) => {
      animId = requestAnimationFrame(draw);

      // Regulate to ~40-50fps for smooth cinematic phosphor look
      if (timestamp - lastTime < 30) return;
      lastTime = timestamp;

      // Authentic phosphor decay trail on True Black
      if (dark) {
        x.fillStyle = 'rgba(0, 0, 0, 0.085)';
        x.fillRect(0, 0, w, h);
      } else {
        x.fillStyle = 'rgba(240, 251, 244, 0.16)';
        x.fillRect(0, 0, w, h);
      }

      // Render Floating Cyber Data Nodes
      if (dark) {
        for (let p = 0; p < particles.length; p++) {
          const pt = particles[p];
          pt.x += pt.vx;
          pt.y += pt.vy;
          if (pt.y < -10) {
            pt.y = h + 10;
            pt.x = Math.random() * w;
          }
          if (pt.x < 0) pt.x = w;
          if (pt.x > w) pt.x = 0;

          x.fillStyle = `rgba(0, 255, 0, ${pt.alpha * 0.55})`;
          x.shadowColor = '#00ff00';
          x.shadowBlur = 6;
          x.beginPath();
          x.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          x.fill();
        }
      }

      // Render Matrix Stream Columns
      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        const px = col.x;
        const py = Math.floor(col.y) * col.fontSize;

        // Interactive mouse proximity field
        let nearMouse = false;
        let mouseDist = 9999;
        if (mouse.active) {
          const dx = px - mouse.x;
          const dy = py - mouse.y;
          mouseDist = Math.sqrt(dx * dx + dy * dy);
          if (mouseDist < 140) {
            nearMouse = true;
          }
        }

        // Randomly mutate characters inside the stream (Matrix code mutation)
        if (Math.random() < 0.18) {
          const charIdx = Math.floor(Math.random() * col.length);
          col.chars[charIdx] = getRandomChar();
        }

        // Speed boost near mouse
        col.speed = nearMouse ? col.baseSpeed * 2.2 : col.baseSpeed;

        x.font = `${col.isForeground ? 'bold ' : ''}${col.fontSize}px "JetBrains Mono", Consolas, monospace`;

        // Render characters in the vertical stream
        for (let j = 0; j < col.length; j++) {
          const charY = py - j * col.fontSize;
          if (charY < -col.fontSize || charY > h + col.fontSize) continue;

          const char = col.chars[j] || getRandomChar();

          if (dark) {
            if (j === 0) {
              // Lead head: White-hot phosphor core with brilliant hacker green glow
              x.fillStyle = '#ffffff';
              x.shadowColor = '#00ff00';
              x.shadowBlur = nearMouse ? 18 : 12;
            } else if (j === 1) {
              // Immediate trailing drop: Bright green
              x.fillStyle = '#33ff33';
              x.shadowColor = '#00ff00';
              x.shadowBlur = 8;
            } else if (j < 5) {
              // Pure Hacker Green #00ff00
              x.fillStyle = '#00ff00';
              x.shadowColor = '#00ff00';
              x.shadowBlur = 4;
            } else {
              // Fading phosphor tail into true black
              const fadeRatio = 1 - j / col.length;
              const alpha = Math.max(0.12, fadeRatio * (col.isForeground ? 0.95 : 0.6));
              x.fillStyle = `rgba(0, 255, 0, ${alpha})`;
              x.shadowColor = 'transparent';
              x.shadowBlur = 0;
            }
          } else {
            // Light Theme styling
            if (j === 0) {
              x.fillStyle = '#047857';
            } else {
              const alpha = Math.max(0.15, (1 - j / col.length) * 0.85);
              x.fillStyle = `rgba(5, 150, 105, ${alpha})`;
            }
            x.shadowColor = 'transparent';
            x.shadowBlur = 0;
          }

          x.fillText(char, px, charY);
        }

        // Interactive mouse connection vectors
        if (dark && nearMouse && Math.random() > 0.6) {
          x.beginPath();
          x.moveTo(mouse.x, mouse.y);
          x.lineTo(px, py);
          x.strokeStyle = `rgba(0, 255, 0, ${0.35 * (1 - mouseDist / 140)})`;
          x.lineWidth = 1;
          x.stroke();
        }

        // Advance stream
        col.y += col.speed * 0.35;

        // Reset column when it passes bottom
        if ((col.y - col.length) * col.fontSize > h) {
          if (Math.random() > 0.96) {
            col.y = 0;
            col.baseSpeed = col.isForeground
              ? 0.9 + Math.random() * 1.6
              : 0.5 + Math.random() * 0.9;
            col.speed = col.baseSpeed;
            col.length = Math.floor(10 + Math.random() * 22);
            col.chars = Array.from({ length: col.length }, () => getRandomChar());
          }
        }
      }
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', fit);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      x.clearRect(0, 0, w, h);
    };
  }, [theme, enabled]);

  if (!enabled) return null;

  return <canvas ref={ref} className="matrix" aria-hidden="true" />;
}
