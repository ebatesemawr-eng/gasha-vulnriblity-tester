import React, { useState, useEffect } from 'react';
import { ShieldAlert, Zap, Radio, Lock, Globe, Activity, Flame } from 'lucide-react';
import { getNews } from './scanApi.js';

const BASE_ITEMS = [
  { icon: ShieldAlert, tag: 'DAST ENGINE', text: 'Automated web crawling and vulnerability inspection ready' },
  { icon: Lock, tag: 'SECURITY HEADERS', text: 'Verification for CSP, HSTS, X-Frame-Options, and Referrer-Policy' },
  { icon: Globe, tag: 'TRANSPORT AUDIT', text: 'HTTPS enforcement and session cookie flag analysis' },
  { icon: Activity, tag: 'WEB SECURITY', text: 'Assessment coverage for SQLi, XSS, CSRF, and misconfigurations' },
  { icon: Zap, tag: 'QUICK SCAN', text: 'Rapid passive endpoint posture checks in under 30 seconds' },
  { icon: Radio, tag: 'EXPORTABLE REPORTS', text: 'Structured HTML and CSV security assessment exports' },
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
            tag: (a.category === 'Hacking Intel' ? 'SECURITY INTEL' : (a.category || 'THREAT INTEL')).toUpperCase(),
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
          tag: (a.category === 'Hacking Intel' ? 'SECURITY INTEL' : (a.category || 'THREAT INTEL')).toUpperCase(),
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
    <div className="cyber-ticker-bar" aria-label="Security Advisories and Platform Capabilities">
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
