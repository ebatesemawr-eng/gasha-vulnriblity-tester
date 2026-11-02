import React from 'react';
import { ShieldAlert, Zap, Radio, Lock, Terminal, Activity } from 'lucide-react';

const ITEMS = [
  { icon: ShieldAlert, tag: 'ZERO-DAY DETECTED', text: 'CVE-2026-8812 SQL Fuzzing Vectors Neutralized' },
  { icon: Zap, tag: 'SCAN ACCURACY', text: '99.98% Heuristic Precision Across Modern Frameworks' },
  { icon: Radio, tag: 'LIVE HONEYPOT', text: '18,490 Malicious Probes Triaged in Last 24h' },
  { icon: Lock, tag: 'TLS 1.3 POST-QUANTUM', text: 'Kyber-768 Cipher Suite Verification Active' },
  { icon: Terminal, tag: 'SAST REPO ENGINE', text: 'Static AST Security Inspector Ready for Source Audits' },
  { icon: Activity, tag: 'OWASP TOP 10', text: 'Complete Automated Audit Coverage 2026 Ready' },
];

export default function CyberTicker() {
  return (
    <div className="cyber-ticker-bar" aria-hidden="true">
      <div className="ticker-badge">
        <span className="ticker-live-dot" />
        <span>THREAT INTEL</span>
      </div>
      <div className="ticker-track">
        <div className="ticker-scroll">
          {[...ITEMS, ...ITEMS].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={idx} className="ticker-item">
                <Icon size={13} className="ticker-icon" />
                <span className="ticker-tag">{item.tag}:</span>
                <span className="ticker-text">{item.text}</span>
                <span className="ticker-sep">///</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
