import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Search, Code, FileText, ShieldCheck, Sun, Moon, Menu, ArrowRight,
  Send, Shield, Zap, Activity, Cpu, CheckCircle2, ChevronRight, Lock,
  Globe, Radio, Terminal, Volume2, VolumeX, Binary, X as CloseIcon
} from 'lucide-react';
import { T } from './i18n.js';
import { Facebook, Github, X, Instagram } from './icons.jsx';
import Shell from './Dash.jsx';
import Matrix from './Matrix.jsx';
import FuturisticRadar from './FuturisticRadar.jsx';
import CyberTicker from './CyberTicker.jsx';
import VulnerabilityLab from './VulnerabilityLab.jsx';
import { isSoundEnabled, toggleSound, playCyberBlip, playLaunchAuditSound } from './sound.js';
import { EMAIL, SOCIALS, RESOURCES } from './config.js';
import { configured, watch, signIn, logOut } from './auth.js';
import './style.css';

const DASH = ['overview', 'scan', 'code', 'history', 'vulns', 'explore', 'news', 'reports', 'prefs'];
const PAGES = ['home', 'about', 'login', ...DASH];
const NAV = [['home', 'nHome'], ['scan', 'nScan'], ['reports', 'nReports'], ['about', 'nAbout']];
const store = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch (e) {}
  return null;
};
const current = () => {
  const h = location.hash.slice(1);
  return PAGES.includes(h) ? h : 'home';
};
const CARDS = [
  [Search, 'c1', 'MOD-01', 'DAST Web Surface', 'Active fuzzing, SQLi, XSS, CSRF & header leakage audits.'],
  [Code, 'c2', 'MOD-02', 'SAST Source Inspection', 'Heuristic code inspection for hardcoded keys & logic bugs.'],
  [FileText, 'c3', 'MOD-03', 'Remediation Intelligence', 'Developer-ready mitigation roadmaps & downloadable reports.'],
  [ShieldCheck, 'c4', 'MOD-04', 'Continuous Hardening', 'Industry-standard OWASP Top 10 compliance & defense posture.']
];
const ICON = { Facebook, GitHub: Github, X, Instagram, Telegram: Send };
const G = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
);

function TiltCard({ children, className = '' }) {
  return (
    <div className={className}>
      {children}
    </div>
  );
}

function App() {
  const [page, setPage] = useState(current);
  const [menu, setMenu] = useState(false);
  const [user, setUser] = useState(undefined);
  const [msg, setMsg] = useState(null);
  const [quickUrl, setQuickUrl] = useState('');
  const [soundOn, setSoundOn] = useState(isSoundEnabled);
  const [matrixMotion, setMatrixMotion] = useState(() => store('gasha-matrix-motion') !== 'off');
  const [theme, setTheme] = useState(() => store('gasha-theme') === 'light' ? 'light' : 'dark');
  const [lang, setLang] = useState(() => store('gasha-lang') === 'am' ? 'am' : 'en');
  const t = (k) => T[lang]?.[k] || k;

  useEffect(() => watch((u) => setUser(u)), []);
  useEffect(() => {
    if (user && page === 'login') location.hash = 'overview';
  }, [user, page]);

  useEffect(() => {
    const f = () => {
      setPage(current());
      setMenu(false);
      setMsg(null);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    store('gasha-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t('brand') + ' // Quantum Cyber Defense';
    store('gasha-lang', lang);
  }, [lang]);

  async function go(k) {
    if (!configured) return setMsg('authSetup');
    try {
      await signIn(k);
    } catch (e) {
      setMsg('authFail');
    }
  }

  function handleQuickAudit(e) {
    e.preventDefault();
    playLaunchAuditSound();
    const target = quickUrl.trim() || 'https://example.com';
    try {
      sessionStorage.setItem('gasha-pending-target', target);
    } catch (err) {}
    location.hash = 'scan';
  }

  const protectedPage = DASH.includes(page);
  const gated = protectedPage && !user;
  const view = gated ? 'login' : page;

  return (
    <>
      <Matrix theme={theme} enabled={matrixMotion} />

      {/* Futuristic Fixed Header */}
      <header className="hud-header">
        <div className="hud-header-container">
          <div className="hud-header-left">
            <a className="hud-brand" href="#home" aria-label="GASHA Home" onClick={() => playCyberBlip(1200, 0.05)}>
              <div className="hud-logo-wrapper">
                <img src="/logo.webp" alt="GASHA Logo" width="38" height="38" />
                <span className="hud-logo-ring" />
              </div>
              <span className="hud-brand-title">{t('brand')}</span>
            </a>
          </div>

          <nav className={`hud-nav ${menu ? 'is-open' : ''}`}>
            {NAV.map(([p, k]) => (
              <a
                key={p}
                href={'#' + p}
                className={`hud-nav-item ${page === p ? 'active' : ''}`}
                onClick={() => {
                  playCyberBlip(900, 0.04);
                  setMenu(false);
                }}
              >
                <span className="nav-pip" />
                <span>{t(k)}</span>
              </a>
            ))}
            <a
              href="#news"
              className={`hud-nav-item ${page === 'news' ? 'active' : ''}`}
              onClick={() => {
                playCyberBlip(900, 0.04);
                setMenu(false);
              }}
            >
              <span className="nav-pip" />
              <span>{t('dNews')}</span>
            </a>
            {user ? (
              <button className="hud-mob-auth" type="button" onClick={() => { logOut(); setMenu(false); }}>
                {t('logout')}
              </button>
            ) : (
              <a className="hud-mob-auth" href="#login" onClick={() => setMenu(false)}>
                {t('login')}
              </a>
            )}
          </nav>

          <div className="hud-header-right">
            <div className="hud-control-pill">
              <select
                className="hud-select"
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value);
                  playCyberBlip(1100, 0.04);
                }}
                aria-label="Language Selector"
              >
                <option value="en">EN</option>
                <option value="am">አማ</option>
              </select>

              <button
                className="hud-icon-toggle"
                type="button"
                onClick={() => {
                  setTheme(theme === 'dark' ? 'light' : 'dark');
                  playCyberBlip(1300, 0.04);
                }}
                aria-label={t('themeL')}
                title={t('themeL')}
              >
                {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
              </button>

              <button
                className={`hud-icon-toggle ${soundOn ? 'sound-active' : ''}`}
                type="button"
                onClick={() => setSoundOn(toggleSound())}
                aria-label="Toggle Cyber Sound Effects"
                title={soundOn ? 'Cyber SFX Active (Click to mute)' : 'Enable Cyber SFX'}
              >
                {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>

              <button
                className={`hud-icon-toggle ${matrixMotion ? 'active-glow' : ''}`}
                type="button"
                onClick={() => {
                  const next = !matrixMotion;
                  setMatrixMotion(next);
                  store('gasha-matrix-motion', next ? 'on' : 'off');
                  playCyberBlip(1100, 0.04);
                }}
                aria-label="Toggle Matrix Background Motion"
                title={matrixMotion ? 'Matrix Background Motion: ON (Click to turn off)' : 'Matrix Background Motion: OFF (Click to turn on)'}
              >
                <Binary size={15} />
              </button>
            </div>

            {user ? (
              <button className="hud-cta-btn hud-cta-secondary" type="button" onClick={() => logOut()}>
                {t('logout')}
              </button>
            ) : (
              <a
                className="hud-cta-btn hud-cta-primary"
                href="#scan"
                onClick={() => playLaunchAuditSound()}
              >
                <Zap size={14} className="hud-zap-icon" />
                <span>{t('start')}</span>
              </a>
            )}

            <button
              className="hud-icon-toggle hud-menu-btn"
              id="menu"
              type="button"
              aria-label="Toggle Navigation Menu"
              onClick={() => {
                setMenu(!menu);
                playCyberBlip(850, 0.04);
              }}
            >
              {menu ? <CloseIcon size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* Live Threat Intelligence Telemetry Ticker */}
      <CyberTicker />

      <main>
        {view === 'home' && (
          <section className="page on">
            {/* Futuristic Hero Section */}
            <div className="futuristic-hero">
              <div className="hero-content">
                <div className="cyber-pill-eyebrow">
                  <Radio size={14} className="pulse-beacon" />
                  <span>NEXT-GEN AUTOMATED VULNERABILITY AUDITOR</span>
                </div>

                <h1 className="hero-headline">
                  Fortify Your Applications Before{' '}
                  <span className="cyber-gradient-text">Breaches Happen.</span>
                </h1>

                <p className="hero-lead">
                  GASHA automatically scours web architectures and source repositories for OWASP Top 10 flaws,
                  misconfigurations, and zero-day vulnerabilities. Gain immediate, bank-grade security visibility in seconds.
                </p>

                {/* Instant Quick-Audit Input Terminal */}
                <form className="hero-quick-terminal" onSubmit={handleQuickAudit}>
                  <div className="terminal-prompt-prefix">
                    <Terminal size={16} />
                    <span>target://</span>
                  </div>
                  <input
                    type="url"
                    className="terminal-url-input"
                    placeholder="https://your-domain.com"
                    value={quickUrl}
                    onChange={(e) => setQuickUrl(e.target.value)}
                  />
                  <button type="submit" className="terminal-launch-btn">
                    <span>LAUNCH AUDIT</span>
                    <ArrowRight size={16} />
                  </button>
                </form>

                <div className="hero-action-row">
                  <a
                    className="btn p"
                    href="#scan"
                    onClick={() => playLaunchAuditSound()}
                  >
                    <Zap size={16} />
                    <span>{t('start')}</span>
                  </a>
                  <a className="btn s" href="#about" onClick={() => playCyberBlip(1000, 0.04)}>
                    <Shield size={16} />
                    <span>{t('more')}</span>
                  </a>
                </div>

                {/* Micro Trust Indicators */}
                <div className="hero-trust-row">
                  <span className="trust-item"><CheckCircle2 size={14} /> Zero Agent Installs</span>
                  <span className="trust-item"><CheckCircle2 size={14} /> OWASP Top 10 Compliant</span>
                  <span className="trust-item"><CheckCircle2 size={14} /> Real-Time Heuristics</span>
                </div>
              </div>

              {/* Holographic Radar HUD Display */}
              <div className="hero-radar-wrapper">
                <FuturisticRadar />
              </div>
            </div>

            {/* High-Tech Telemetry Stats Ribbon */}
            <div className="telemetry-ribbon">
              <div className="telemetry-col">
                <div className="telemetry-val">100%</div>
                <div className="telemetry-label">Automated Web Surface Analysis</div>
              </div>
              <div className="telemetry-col">
                <div className="telemetry-val">&lt; 30s</div>
                <div className="telemetry-label">Rapid Multi-Endpoint Triage</div>
              </div>
              <div className="telemetry-col">
                <div className="telemetry-val">OWASP</div>
                <div className="telemetry-label">Complete Coverage Matrix</div>
              </div>
              <div className="telemetry-col">
                <div className="telemetry-val">PRO-GRADE</div>
                <div className="telemetry-label">Executive HTML & CSV Reports</div>
              </div>
            </div>

            {/* Futuristic Security Module Cards with 3D Holographic Tilt */}
            <div className="cards">
              {CARDS.map(([I, k, codeName, techTitle, techDesc]) => (
                <TiltCard className="card cyber-module-card" key={k}>
                  <div className="module-header-tag">
                    <span className="module-id">{codeName}</span>
                    <span className="module-pulse-dot" />
                  </div>
                  <div className="ico">
                    <I />
                  </div>
                  <h3>{t(k + 't')}</h3>
                  <p className="card-primary-desc">{t(k + 'd')}</p>
                  <p className="card-tech-detail">{techDesc}</p>
                  <div className="module-card-footer">
                    <span className="module-status">READY TO AUDIT</span>
                    <ChevronRight size={14} className="module-arrow" />
                  </div>
                </TiltCard>
              ))}
            </div>

            {/* Interactive Live Vulnerability & Remediation Lab */}
            <VulnerabilityLab />
          </section>
        )}

        {protectedPage && user && (
          <Shell
            page={page}
            t={t}
            lang={lang}
            setLang={setLang}
            theme={theme}
            setTheme={setTheme}
            matrixMotion={matrixMotion}
            setMatrixMotion={(val) => {
              setMatrixMotion(val);
              store('gasha-matrix-motion', val ? 'on' : 'off');
            }}
          />
        )}

        {view === 'about' && (
          <section className="page on">
            <div className="wrap">
              <div className="cyber-pill-eyebrow">
                <Shield size={14} />
                <span>CYBER INTELLIGENCE ARCHITECTURE</span>
              </div>
              <h2>{t('aTitle')}</h2>
              <p className="lead">{t('a1')}</p>
              <div className="panel cyber-about-panel">
                <div className="about-panel-header">
                  <Cpu size={22} className="about-icon" />
                  <h3>{t('aH')}</h3>
                </div>
                <p>{t('a2')}</p>
              </div>
              <div className="panel cyber-about-panel">
                <div className="about-panel-header">
                  <Lock size={22} className="about-icon" />
                  <h3>{t('aH2')}</h3>
                </div>
                <p>{t('a3')}</p>
              </div>
            </div>
          </section>
        )}

        {view === 'login' && user === undefined && gated ? null : view === 'login' && (
          <section className="page on">
            <div className="auth">
              <div className="auth-l">
                <img src="/logo.webp" alt="GASHA Logo" width="84" height="84" />
                <h2>{t('brand')}</h2>
                <p>{t('fDesc')}</p>
                <ul>
                  {['aBen1', 'aBen2', 'aBen3'].map((k) => (
                    <li key={k}>
                      <ShieldCheck size={18} />
                      {t(k)}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="auth-r">
                <h2>{t('authTitle')}</h2>
                <p className="lead">{gated ? t('need') : t('authSub')}</p>
                <button className="btn prov" type="button" onClick={() => go('google')}>
                  <G />
                  {t('gG')}
                </button>
                <button className="btn prov" type="button" onClick={() => go('facebook')}>
                  <Facebook size={20} color="#1877F2" />
                  {t('gF')}
                </button>
                <button className="btn prov" type="button" onClick={() => go('github')}>
                  <Github size={20} />
                  {t('gH')}
                </button>
                {msg && (
                  <p className="note" role="status">
                    {t(msg)}
                  </p>
                )}
                <p className="fine">{t('authNote')}</p>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* High-Tech Edge-to-Edge Footer */}
      <footer className="foot">
        <div className="fgrid">
          <div className="fb">
            <a className="logo" href="#home">
              <img src="/logo.webp" alt="GASHA Logo" width="34" height="34" />
              <span>{t('brand')}</span>
            </a>
            <p>{t('fDesc')}</p>
          </div>
          <div>
            <h4>{t('fProd')}</h4>
            {[
              ['home', 'nHome'],
              ['scan', 'nScan'],
              ['reports', 'nReports'],
              ['news', 'dNews']
            ].map(([p, k]) => (
              <a key={p} href={'#' + p}>
                {t(k)}
              </a>
            ))}
          </div>
          <div>
            <h4>{t('fComp')}</h4>
            <a href="#about">{t('nAbout')}</a>
            <a href="#explore">{t('dExplore')}</a>
          </div>
          <div>
            <h4>{t('fRes')}</h4>
            {RESOURCES.map(([n, u]) => (
              <a key={n} href={u} target="_blank" rel="noreferrer">
                {n}
              </a>
            ))}
          </div>
          <div>
            <h4>{t('fContact')}</h4>
            <a href={'mailto:' + EMAIL}>{EMAIL}</a>
            <div className="soc">
              {SOCIALS.map(([n, u]) => {
                const I = ICON[n];
                return (
                  <a key={n} href={u} target="_blank" rel="noreferrer" aria-label={n} title={n}>
                    <I size={18} />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
        <div className="fbar">
          <span>{t('foot')}</span>
          <span className="cyber-auth-disclaimer">{t('fAuth')}</span>
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
