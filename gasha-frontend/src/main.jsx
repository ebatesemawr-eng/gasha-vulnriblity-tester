import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Search, FileText, ShieldCheck, Sun, Moon, Menu, ArrowRight,
  Send, Shield, Zap, Cpu, CheckCircle2, Lock,
  Globe, Radio, X as CloseIcon, Loader2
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
import { watch, logOut } from './auth.js';
import AuthForm from './AuthForm.jsx';
import AdminDashboard from './AdminDashboard.jsx';
import { isAdminEmail } from './adminApi.js';
import './style.css';

const DASH = ['overview', 'scan', 'history', 'vulns', 'explore', 'news', 'reports', 'prefs'];
const AUTH_PAGES = ['login', 'signup', 'register'];
const PAGES = ['home', 'about', ...AUTH_PAGES, ...DASH];
const NAV = [['home', 'nHome'], ['scan', 'nScan'], ['reports', 'nReports'], ['about', 'nAbout']];
const store = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch (e) {}
  return null;
};
const getInitialTheme = () => {
  const appliedTheme = document.documentElement.dataset.theme;
  if (appliedTheme === 'light' || appliedTheme === 'dark') return appliedTheme;
  const savedTheme = store('gasha-theme');
  if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};
const current = () => {
  const h = location.hash.slice(1);
  if (h === 'admin' || location.pathname === '/admin') return 'admin';
  return PAGES.includes(h) ? h : 'home';
};
const CARDS = [
  [Search, 'c1', 'DAST', 'Web Surface Scanning', 'Automated endpoint discovery and testing for SQLi, XSS, CSRF, and misconfigurations.'],
  [Lock, 'c2', 'POSTURE', 'HTTP & TLS Verification', 'Evaluation of CSP, HSTS, X-Frame-Options, Referrer-Policy, and cookie flags.'],
  [FileText, 'c3', 'REPORTS', 'Structured Audit Exports', 'Severity distributions, affected URLs, and exportable HTML and CSV reports.'],
  [ShieldCheck, 'c4', 'WEB SECURITY', 'Actionable Guidance', 'Practical remediation recommendations for common web security risks.']
];
const ICON = { Facebook, GitHub: Github, X, Instagram, Telegram: Send };

function FeatureCard({ children, className = '' }) {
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
  const [quickUrl, setQuickUrl] = useState('');
  const [soundOn, setSoundOn] = useState(isSoundEnabled);
  const [scanMode, setScanMode] = useState(() => store('gasha-default-scan-mode') === 'full' ? 'full' : 'quick');
  const [matrixMotion, setMatrixMotion] = useState(() => store('gasha-matrix-motion') !== 'off');
  const [theme, setTheme] = useState(getInitialTheme);
  const [lang, setLang] = useState(() => store('gasha-lang') === 'am' ? 'am' : 'en');
  const t = (k) => T[lang]?.[k] || k;

  useEffect(() => watch((u) => setUser(u)), []);
  useEffect(() => {
    if (user && AUTH_PAGES.includes(page)) location.hash = 'overview';
  }, [user, page]);

  useEffect(() => {
    const f = () => {
      setPage(current());
      setMenu(false);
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
    document.title = `${t('brand')} — Web Security & Vulnerability Scanner`;
    store('gasha-lang', lang);
  }, [lang]);

  function handleQuickAudit(e) {
    e.preventDefault();
    playLaunchAuditSound();
    const target = quickUrl.trim() || 'https://example.com';
    try {
      sessionStorage.setItem('gasha-pending-target', target);
    } catch (err) {}
    location.hash = 'scan';
  }

  function changeScanMode(nextMode) {
    setScanMode(nextMode);
    store('gasha-default-scan-mode', nextMode);
  }

  const protectedPage = DASH.includes(page);
  const gated = (protectedPage || page === 'admin') && !user;
  const isAuthPage = AUTH_PAGES.includes(page);
  const view = gated ? 'login' : page;

  if (view === 'admin' && user && isAdminEmail(user)) return <div className="admin-app-shell"><AdminDashboard theme={theme} onThemeChange={setTheme} /></div>;
  if (view === 'admin' && user) return <div className="admin-app-shell"><section className="panel admin-denied"><Lock size={28} /><h2>Administrator access required</h2><p>This account is not authorized for the GASHA administrator console.</p></section></div>;

  return (
    <>
      <Matrix theme={theme} enabled={matrixMotion} />

      {/* Header */}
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
              <>
                <a className="hud-mob-auth" href="#login" onClick={() => setMenu(false)}>
                  {t('tabSignIn')}
                </a>
                <a className="hud-mob-auth" href="#signup" onClick={() => setMenu(false)}>
                  {t('signUpNav')}
                </a>
              </>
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
                aria-label={theme === 'dark' ? t('themeSwitchToLight') : t('themeSwitchToDark')}
                title={theme === 'dark' ? t('themeSwitchToLight') : t('themeSwitchToDark')}
                aria-pressed={theme === 'dark'}
              >
                {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              </button>

            </div>

            {user ? (() => {
              const publicEmail = user.email && !user.email.endsWith('@users.gasha.local') ? user.email : '';
              const chipLabel = user.username || user.displayName || (publicEmail ? publicEmail.split('@')[0] : 'Account');
              const chipTitle = [user.username ? `@${user.username}` : '', user.fullName || user.displayName || '', publicEmail]
                .filter((val, idx, arr) => val && arr.indexOf(val) === idx)
                .join(' · ');
              return (
                <div className="hud-auth-group">
                  <span className="hud-user-chip" title={chipTitle || chipLabel}>
                    <span className="hud-user-dot" />
                    <span>{chipLabel}</span>
                  </span>
                  <button className="hud-cta-btn hud-cta-secondary" type="button" onClick={() => logOut()}>
                    {t('logout')}
                  </button>
                </div>
              );
            })() : (
              <div className="hud-auth-group">
                <a
                  className="hud-cta-btn hud-cta-secondary hud-desktop-auth"
                  href="#login"
                  onClick={() => playCyberBlip(1000, 0.04)}
                >
                  <span>{t('tabSignIn')}</span>
                </a>
                <a
                  className="hud-cta-btn hud-cta-primary"
                  href="#scan"
                  onClick={() => playLaunchAuditSound()}
                >
                  <Zap size={14} className="hud-zap-icon" />
                  <span>{t('start')}</span>
                </a>
              </div>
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

      {/* Threat Intelligence Ticker */}
      <CyberTicker />

      <main>
        {view === 'home' && (
          <section className="page on">
            {/* Hero Section */}
            <div className="futuristic-hero">
              <div className="hero-content">
                <div className="cyber-pill-eyebrow">
                  <Radio size={14} className="pulse-beacon" />
                  <span>{t('eyebrow')}</span>
                </div>

                <h1 className="hero-headline">
                  {t('h1a')}{' '}
                  <span className="cyber-gradient-text">{t('h1b')}</span>
                </h1>

                <p className="hero-lead">{t('lead')}</p>

                {/* Quick Website Scan Form */}
                <form className="hero-quick-terminal" onSubmit={handleQuickAudit}>
                  <div className="terminal-prompt-prefix">
                    <Globe size={16} />
                    <span>URL</span>
                  </div>
                  <input
                    type="url"
                    className="terminal-url-input"
                    placeholder="https://example.com"
                    value={quickUrl}
                    onChange={(e) => setQuickUrl(e.target.value)}
                    aria-label="Website URL to scan"
                  />
                  <button type="submit" className="terminal-launch-btn">
                    <span>{t('start')}</span>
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

                {/* Key Capabilities */}
                <div className="hero-trust-row">
                  <span className="trust-item"><CheckCircle2 size={14} /> Agentless Web Scanning</span>
                  <span className="trust-item"><CheckCircle2 size={14} /> Web Security Coverage</span>
                  <span className="trust-item"><CheckCircle2 size={14} /> Exportable Audit Reports</span>
                </div>
              </div>

              {/* Radar Visualization */}
              <div className="hero-radar-wrapper">
                <FuturisticRadar />
              </div>
            </div>

            {/* Platform Summary Ribbon */}
            <div className="telemetry-ribbon">
              <div className="telemetry-col">
                <div className="telemetry-val">GASHA</div>
                <div className="telemetry-label">Top 10 Web Risk Coverage</div>
              </div>
              <div className="telemetry-col">
                <div className="telemetry-val">&lt; 30s</div>
                <div className="telemetry-label">Rapid Passive Header Triage</div>
              </div>
              <div className="telemetry-col">
                <div className="telemetry-val">DAST</div>
                <div className="telemetry-label">Crawling &amp; Active Vulnerability Checks</div>
              </div>
              <div className="telemetry-col">
                <div className="telemetry-val">HTML / CSV</div>
                <div className="telemetry-label">Structured Security Reports</div>
              </div>
            </div>

            {/* Core Security Capabilities */}
            <div className="cards">
              {CARDS.map(([I, k, codeName, techTitle, techDesc]) => (
                <FeatureCard className="card cyber-module-card" key={k}>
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
                    <span className="module-status">{techTitle}</span>
                  </div>
                </FeatureCard>
              ))}
            </div>

            {/* Interactive Vulnerability & Remediation Reference */}
            <VulnerabilityLab />
          </section>
        )}

        {protectedPage && user && (
          <Shell
            key={user.uid || 'user'}
            user={user}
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
            soundOn={soundOn}
            onToggleSound={() => setSoundOn(toggleSound())}
            scanMode={scanMode}
            setScanMode={changeScanMode}
          />
        )}

        {view === 'about' && (
          <section className="page on">
            <div className="wrap">
              <div className="cyber-pill-eyebrow">
                <Shield size={14} />
                <span>Security Methodology</span>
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

        {(gated || isAuthPage) && user === undefined ? (
          <section className="page on auth-session-page" role="status" aria-label="Loading account">
            <div className="auth-session-loading">
              <span className="auth-session-spinner" aria-hidden="true"><Loader2 size={22} /></span>
            </div>
          </section>
        ) : (gated || isAuthPage) && (
          <section className="page on">
            <AuthForm
              t={t}
              gated={gated}
              initialMode={page === 'signup' || page === 'register' ? 'signup' : 'signin'}
            />
          </section>
        )}
      </main>

      {/* Footer */}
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
