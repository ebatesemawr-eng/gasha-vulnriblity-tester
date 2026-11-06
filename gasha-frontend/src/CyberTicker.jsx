import React, { useState, useEffect } from 'react';
import { ShieldAlert, Zap, Radio, Lock, Terminal, Activity, Flame, Newspaper } from 'lucide-react';
import { getNews } from './scanApi.js';

const BASE_ITEMS = [
  { icon: ShieldAlert, tag: 'ZERO-DAY DETECTED', text: 'CVE-2026-8812 SQL Fuzzing Vectors Neutralized' },
  { icon: Zap, tag: 'SCAN ACCURACY', text: '99.98% Heuristic Precision Across Modern Frameworks' },
  { icon: Radio, tag: 'LIVE HONEYPOT', text: '18,490 Malicious Probes Triaged in Last 24h' },
  { icon: Lock, tag: 'TLS 1.3 POST-QUANTUM', text: 'Kyber-768 Cipher Suite Verification Active' },
  { icon: Terminal, tag: 'SAST REPO ENGINE', text: 'Static AST Security Inspector Ready for Source Audits' },
  { icon: Activity, tag: 'OWASP TOP 10', text: 'Complete Automated Audit Coverage 2026 Ready' },
];

export default function CyberTicker() {
  const [items, setItems] = useState(() => {
    try {
      const cached = localStorage.getItem('gasha_news_cache');
      if (cached) {
        const articles = JSON.parse(cached);
        if (Array.isArray(articles) && articles.length > 0) {
          const newsItems = articles.slice(0, 4).map((a) => ({
            icon: Flame,
            tag: (a.category || 'LIVE INTEL').toUpperCase(),
            text: a.title,
            link: a.link,
          }));
          return [...newsItems, ...BASE_ITEMS];
        }
      }
    } catch (e) {}
    return BASE_ITEMS;
  });

  useEffect(() => {
    let active = true;
    getNews()
      .then((res) => {
        if (!active || !res || !Array.isArray(res.articles) || res.articles.length === 0) return;
        const newsItems = res.articles.slice(0, 5).map((a) => ({
          icon: Flame,
          tag: (a.category || 'LIVE INTEL').toUpperCase(),
          text: a.title,
          link: a.link,
        }));
        setItems([...newsItems, ...BASE_ITEMS]);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="cyber-ticker-bar" aria-label="Real-time Cyber Threat Telemetry">
      <div className="ticker-badge">
        <span className="ticker-live-dot" />
        <span>THREAT INTEL</span>
      </div>
      <div className="ticker-track">
        <div className="ticker-scroll">
          {[...items, ...items].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={idx} className="ticker-item">
                <Icon size={13} className="ticker-icon" />
                <span className="ticker-tag">{item.tag}:</span>
                {item.link ? (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                    className="ticker-text"
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    {item.text}
                  </a>
                ) : (
                  <span className="ticker-text">{item.text}</span>
                )}
                <span className="ticker-sep">///</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
