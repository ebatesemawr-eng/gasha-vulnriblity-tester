import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Mail, Lock, User, AtSign, Eye, EyeOff,
  ArrowRight, CheckCircle2, AlertCircle, KeyRound, ArrowLeft, Users
} from 'lucide-react';
import { Facebook } from './icons.jsx';
import { playCyberBlip } from './sound.js';
import {
  configured,
  signIn,
  registerAccount,
  loginWithCredentials,
  resetPassword,
} from './auth.js';

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

function evaluatePassword(pw) {
  const checks = {
    length: pw.length >= 8,
    caseMix: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^a-zA-Z0-9]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const levels = ['', 'pwWeak', 'pwFair', 'pwGood', 'pwStrong'];
  return { checks, score, labelKey: levels[score] || 'pwWeak' };
}

export default function AuthForm({ t, gated, initialMode = 'signin' }) {
  const [mode, setMode] = useState(initialMode);
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState(null);
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success', text: string }

  // Sign In state
  const [identifier, setIdentifier] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Create Account state
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [sex, setSex] = useState('');
  const [email, setEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [acceptPolicy, setAcceptPolicy] = useState(false);

  // Reset Password state
  const [resetTarget, setResetTarget] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setFeedback(null);
  }, [initialMode]);

  const switchMode = (nextMode) => {
    playCyberBlip(1050, 0.04);
    setMode(nextMode);
    setFeedback(null);
  };

  const resolveErrorText = (err) => {
    const code = err?.code;
    const base = code && t(code) !== code ? t(code) : err?.message || t('authFail');
    if (err?.rawCode && (code === 'errFirestoreDenied' || code === 'errFirestoreUnavailable' || code === 'authFail')) {
      return `${base} (${err.rawCode})`;
    }
    return base;
  };

  async function handleSocial(providerKey) {
    if (busy || socialBusy) return;
    playCyberBlip(1150, 0.05);
    setFeedback(null);
    if (!configured) {
      setFeedback({ type: 'error', text: t('authSetup') });
      return;
    }
    setSocialBusy(providerKey);
    try {
      await signIn(providerKey);
    } catch (err) {
      setFeedback({ type: 'error', text: resolveErrorText(err) });
    } finally {
      setSocialBusy(null);
    }
  }

  async function handleSignIn(e) {
    e.preventDefault();
    if (busy || socialBusy) return;
    playCyberBlip(1200, 0.05);
    setFeedback(null);

    if (!identifier.trim() || !loginPass) {
      setFeedback({ type: 'error', text: t('errMissingFields') });
      return;
    }

    setBusy(true);
    try {
      await loginWithCredentials({ identifier, password: loginPass });
    } catch (err) {
      if (err?.code === 'errUsernameNotFound' || err?.code === 'errAccountNotFound') {
        const rawIdentifier = identifier.trim();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawIdentifier)) {
          setEmail(rawIdentifier);
        } else {
          setUsername(rawIdentifier);
        }
        switchMode('signup');
        setFeedback({ type: 'error', text: t('accountNotFoundPrompt') });
        return;
      }
      setFeedback({ type: 'error', text: resolveErrorText(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (busy || socialBusy) return;
    playCyberBlip(1200, 0.05);
    setFeedback(null);

    const cleanName = fullName.trim();
    const cleanUser = username.trim();
    const cleanSex = sex.trim();
    const cleanEmail = email.trim();

    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanUser)) {
      setFeedback({ type: 'error', text: t('errBadUsername') });
      return;
    }
    if (!cleanSex) {
      setFeedback({ type: 'error', text: t('errMissingSex') });
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ type: 'error', text: t('errInvalidEmail') });
      return;
    }
    if (regPass.length < 8) {
      setFeedback({ type: 'error', text: t('errWeakPass') });
      return;
    }
    if (regPass !== confirmPass) {
      setFeedback({ type: 'error', text: t('errPassMatch') });
      return;
    }
    if (!acceptPolicy) {
      setFeedback({ type: 'error', text: t('errPolicy') });
      return;
    }

    setBusy(true);
    try {
      await registerAccount({
        fullName: cleanName,
        username: cleanUser,
        sex: cleanSex,
        email: cleanEmail,
        password: regPass,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: resolveErrorText(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    if (busy) return;
    playCyberBlip(1100, 0.05);
    setFeedback(null);
    setBusy(true);
    try {
      const sentEmail = await resetPassword(resetTarget);
      setFeedback({
        type: 'success',
        text: `${t('resetSent')} (${sentEmail})`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: resolveErrorText(err) });
    } finally {
      setBusy(false);
    }
  }

  const pwStats = evaluatePassword(regPass);
  const usernameValid = username.trim().length > 0 && /^[a-zA-Z0-9_.-]{3,24}$/.test(username.trim());
  const passwordsMatch = confirmPass.length > 0 && regPass === confirmPass;

  const socialProviders = [
    { key: 'google', label: t('sGoogle'), icon: <GoogleMark /> },
    { key: 'facebook', label: t('sFacebook'), icon: <Facebook size={18} color="#1877F2" /> },
  ];

  return (
    <div className="auth">
      <div className="auth-l">
        <img src="/logo.webp" alt="GASHA Logo" width="84" height="84" />
        <div className="auth-badge-row">
          <span className="auth-status-pill">
            <span className="auth-status-dot" />
            <span>AUTHORIZED WORKSPACE</span>
          </span>
        </div>
        <h2>{t('brand')}</h2>
        <p>{t('fDesc')}</p>
        <ul>
          {['aBen1', 'aBen2', 'aBen3', 'aBen4'].map((k) => (
            <li key={k}>
              <ShieldCheck size={18} />
              <span>{t(k)}</span>
            </li>
          ))}
        </ul>
        <div className="auth-left-foot">
          <span>OWASP TOP 10 // WEB SECURITY WORKSPACE</span>
        </div>
      </div>

      <div className="auth-r">
        <a href="#home" className="auth-back-link auth-home-link">
          <ArrowLeft size={15} />
          <span>Back to home</span>
        </a>
        {mode !== 'reset' ? (
          <div className="auth-tabs" role="tablist" aria-label="Authentication Mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
              onClick={() => switchMode('signin')}
            >
              {t('tabSignIn')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              {t('tabSignUp')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="auth-back-link"
            onClick={() => switchMode('signin')}
          >
            <ArrowLeft size={15} />
            <span>{t('backToSignIn')}</span>
          </button>
        )}

        <h2>
          {mode === 'signup'
            ? t('regTitle')
            : mode === 'reset'
              ? t('resetTitle')
              : t('authTitle')}
        </h2>
        <p className="lead">
          {gated && mode === 'signin'
            ? t('need')
            : mode === 'signup'
              ? t('regSub')
              : mode === 'reset'
                ? t('resetSub')
                : t('authSub')}
        </p>

        {feedback && (
          <div
            className={`auth-alert ${feedback.type === 'success' ? 'is-success' : 'is-error'}`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
          >
            {feedback.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
            <span>{feedback.text}</span>
          </div>
        )}

        {mode === 'signin' && (
          <form className="auth-form" onSubmit={handleSignIn} noValidate>
            <div className="auth-field">
              <label htmlFor="auth-identifier">{t('lIdentifier')}</label>
              <div className="auth-input-wrap">
                <User size={16} className="auth-input-ico" />
                <input
                  id="auth-identifier"
                  type="text"
                  autoComplete="username"
                  placeholder={t('phIdentifier')}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  disabled={busy}
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <div className="auth-label-row">
                <label htmlFor="auth-login-pass">{t('lPass')}</label>
                <button
                  type="button"
                  className="auth-text-link"
                  onClick={() => {
                    setResetTarget(identifier);
                    switchMode('reset');
                  }}
                >
                  {t('forgotPass')}
                </button>
              </div>
              <div className="auth-input-wrap has-toggle">
                <Lock size={16} className="auth-input-ico" />
                <input
                  id="auth-login-pass"
                  type={showLoginPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowLoginPass(!showLoginPass)}
                  aria-label={showLoginPass ? t('hide') : t('show')}
                  title={showLoginPass ? t('hide') : t('show')}
                >
                  {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button className="btn p auth-submit" type="submit" disabled={busy || Boolean(socialBusy)}>
              <span>{busy ? t('signingIn') : t('lSign')}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        )}

        {mode === 'signup' && (
          <form className="auth-form" onSubmit={handleRegister} noValidate>
            <div className="auth-grid-2">
              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor="reg-username">{t('regUsername')}</label>
                  {username.trim().length > 0 && (
                    <span className={`auth-hint ${usernameValid ? 'ok' : 'bad'}`}>
                      {usernameValid ? t('hintValid') : t('hintUserRule')}
                    </span>
                  )}
                </div>
                <div className="auth-input-wrap">
                  <AtSign size={16} className="auth-input-ico" />
                  <input
                    id="reg-username"
                    type="text"
                    autoComplete="username"
                    placeholder={t('phUsername')}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={busy}
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="reg-sex">{t('regSex')}</label>
                <div className="auth-input-wrap">
                  <Users size={16} className="auth-input-ico" />
                  <select
                    id="reg-sex"
                    className="auth-select"
                    value={sex}
                    onChange={(e) => setSex(e.target.value)}
                    disabled={busy}
                    required
                  >
                    <option value="">{t('sexSelect')}</option>
                    <option value="male">{t('sexMale')}</option>
                    <option value="female">{t('sexFemale')}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="auth-field">
                <label htmlFor="reg-fullname">{t('regNameOpt')}</label>
                <div className="auth-input-wrap">
                  <User size={16} className="auth-input-ico" />
                  <input
                    id="reg-fullname"
                    type="text"
                    autoComplete="name"
                    placeholder={t('phName')}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={busy}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="reg-email">{t('lEmailOpt')}</label>
                <div className="auth-input-wrap">
                  <Mail size={16} className="auth-input-ico" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder={t('phEmail')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={busy}
                  />
                </div>
              </div>
            </div>

            <div className="auth-field">
              <div className="auth-label-row">
                <label htmlFor="reg-pass">{t('lPass')}</label>
                {regPass.length > 0 && (
                  <span className={`auth-hint strength-${pwStats.score}`}>
                    {t(pwStats.labelKey)}
                  </span>
                )}
              </div>
              <div className="auth-input-wrap has-toggle">
                <Lock size={16} className="auth-input-ico" />
                <input
                  id="reg-pass"
                  type={showRegPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('phNewPass')}
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowRegPass(!showRegPass)}
                  aria-label={showRegPass ? t('hide') : t('show')}
                  title={showRegPass ? t('hide') : t('show')}
                >
                  {showRegPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {regPass.length > 0 && (
                <div className="auth-pw-meter">
                  <div className="auth-pw-bars" aria-hidden="true">
                    {[1, 2, 3, 4].map((n) => (
                      <span
                        key={n}
                        className={`auth-pw-bar ${pwStats.score >= n ? `lvl-${pwStats.score}` : ''}`}
                      />
                    ))}
                  </div>
                  <div className="auth-pw-checks">
                    <span className={pwStats.checks.length ? 'met' : ''}>8+ chars</span>
                    <span className={pwStats.checks.caseMix ? 'met' : ''}>A-z</span>
                    <span className={pwStats.checks.number ? 'met' : ''}>0-9</span>
                    <span className={pwStats.checks.symbol ? 'met' : ''}>!@#</span>
                  </div>
                </div>
              )}
            </div>

            <div className="auth-field">
              <div className="auth-label-row">
                <label htmlFor="reg-confirm">{t('regConfirm')}</label>
                {confirmPass.length > 0 && (
                  <span className={`auth-hint ${passwordsMatch ? 'ok' : 'bad'}`}>
                    {passwordsMatch ? t('hintMatch') : t('hintNoMatch')}
                  </span>
                )}
              </div>
              <div className="auth-input-wrap has-toggle">
                <KeyRound size={16} className="auth-input-ico" />
                <input
                  id="reg-confirm"
                  type={showConfirmPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('phConfirmPass')}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  aria-label={showConfirmPass ? t('hide') : t('show')}
                  title={showConfirmPass ? t('hide') : t('show')}
                >
                  {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <label className="chk auth-policy-chk">
              <input
                type="checkbox"
                checked={acceptPolicy}
                onChange={(e) => setAcceptPolicy(e.target.checked)}
                disabled={busy}
              />
              <span>{t('regAgree')}</span>
            </label>

            <button className="btn p auth-submit" type="submit" disabled={busy || Boolean(socialBusy)}>
              <span>{busy ? t('creatingAcc') : t('regBtn')}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form className="auth-form" onSubmit={handleReset} noValidate>
            <div className="auth-field">
              <label htmlFor="reset-target">{t('lIdentifier')}</label>
              <div className="auth-input-wrap">
                <Mail size={16} className="auth-input-ico" />
                <input
                  id="reset-target"
                  type="text"
                  autoComplete="username"
                  placeholder={t('phIdentifier')}
                  value={resetTarget}
                  onChange={(e) => setResetTarget(e.target.value)}
                  disabled={busy}
                  required
                />
              </div>
            </div>

            <button className="btn p auth-submit" type="submit" disabled={busy}>
              <span>{busy ? t('sendingReset') : t('resetBtn')}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        )}

        {mode !== 'reset' && (
          <>
            <div className="auth-divider">
              <span>{t('orContinueWith')}</span>
            </div>

            <div className="auth-social-grid">
              {socialProviders.map(({ key, label, icon }) => (
                <button
                  key={key}
                  className="btn prov auth-social-btn"
                  type="button"
                  disabled={busy || Boolean(socialBusy)}
                  onClick={() => handleSocial(key)}
                >
                  {icon}
                  <span>{socialBusy === key ? t('connecting') : label}</span>
                </button>
              ))}
            </div>

            <p className="auth-switch-copy">
              {mode === 'signin' ? (
                <>
                  {t('noAccount')}{' '}
                  <button
                    type="button"
                    className="auth-text-link"
                    onClick={() => switchMode('signup')}
                  >
                    {t('tabSignUp')}
                  </button>
                </>
              ) : (
                <>
                  {t('haveAccount')}{' '}
                  <button
                    type="button"
                    className="auth-text-link"
                    onClick={() => switchMode('signin')}
                  >
                    {t('tabSignIn')}
                  </button>
                </>
              )}
            </p>
          </>
        )}

        <p className="fine">{t('authNote')}</p>
      </div>
    </div>
  );
}
