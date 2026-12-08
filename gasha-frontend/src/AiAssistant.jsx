import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  Trash2,
  ShieldCheck,
  AlertCircle,
  Copy,
  Check,
  FileSearch,
  Loader2,
  X,
  MoveDiagonal2,
} from 'lucide-react';
import {
  aiConfigured,
  askGashaAi,
  buildFullScanAnalysisPrompt,
  loadAiChat,
  saveAiChat,
  clearAiChat,
} from './aiAssistant.js';

const GENERAL_STARTERS = [
  'How do I fix missing Content-Security-Policy and HSTS headers?',
  'Explain SQL Injection and Cross-Site Scripting (XSS) simply.',
  'What is the fastest way to improve a website security score?',
];

function renderInlineFormatting(text) {
  const tokens = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length >= 2) {
      return (
        <code key={i} className="ai-inline-code">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length >= 4) {
      return <strong key={i}>{tok.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function FormattedMessage({ text }) {
  const [copiedIdx, setCopiedIdx] = useState(null);
  const parts = String(text || '').split(/(```[\s\S]*?```)/g);

  const copyCode = (code, idx) => {
    try {
      navigator.clipboard.writeText(code);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch (e) {}
  };

  return (
    <div className="ai-msg-rich">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline > -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline > -1 ? inner.slice(firstNewline + 1) : inner;
          return (
            <div key={idx} className="ai-code-block">
              <div className="ai-code-head">
                <span>{lang || 'code'}</span>
                <button
                  type="button"
                  className="ai-copy-btn"
                  onClick={() => copyCode(code, idx)}
                >
                  {copiedIdx === idx ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedIdx === idx ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre>
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        const lines = part.split('\n');
        return (
          <React.Fragment key={idx}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="ai-spacer" />;
              if (/^#{1,3}\s+/.test(trimmed)) {
                return (
                  <h4 key={lIdx} className="ai-heading">
                    {renderInlineFormatting(trimmed.replace(/^#{1,3}\s+/, ''))}
                  </h4>
                );
              }
              if (/^[-*]\s+/.test(trimmed)) {
                return (
                  <div key={lIdx} className="ai-list-item">
                    <span className="ai-bullet">•</span>
                    <span>{renderInlineFormatting(trimmed.replace(/^[-*]\s+/, ''))}</span>
                  </div>
                );
              }
              return (
                <p key={lIdx} className="ai-para">
                  {renderInlineFormatting(line)}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default function AiAssistant({
  user,
  hist = [],
  activeScanOverride = null,
  lang = 'en',
  t,
  open = false,
  onOpenChange,
  pendingPrompt = null,
  onConsumePendingPrompt,
}) {
  const uid = user?.uid || null;
  const [messages, setMessages] = useState(() => loadAiChat(uid));
  const [input, setInput] = useState('');
  const [panelSize, setPanelSize] = useState({ width: 430, height: 650 });
  const [selectedScanId, setSelectedScanId] = useState(() =>
    activeScanOverride?.id ? String(activeScanOverride.id) : hist[0]?.id ? String(hist[0].id) : ''
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const endRef = useRef(null);
  const consumedRef = useRef(null);
  const resizeOriginRef = useRef(null);

  const startResize = (event) => {
    if (event.button !== 0 && event.pointerType !== 'touch') return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeOriginRef.current = {
      x: event.clientX,
      y: event.clientY,
      width: panelSize.width,
      height: panelSize.height,
    };
  };

  const resizePanel = (event) => {
    const origin = resizeOriginRef.current;
    if (!origin) return;
    const maxWidth = Math.max(320, Math.min(760, window.innerWidth - 24));
    const maxHeight = Math.max(420, Math.min(900, window.innerHeight - 32));
    setPanelSize({
      width: Math.max(320, Math.min(maxWidth, origin.width + origin.x - event.clientX)),
      height: Math.max(420, Math.min(maxHeight, origin.height + origin.y - event.clientY)),
    });
  };

  const stopResize = () => {
    resizeOriginRef.current = null;
  };

  const resizeWithKeyboard = (event) => {
    const step = event.shiftKey ? 48 : 24;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const maxWidth = Math.max(320, Math.min(760, window.innerWidth - 24));
    const maxHeight = Math.max(420, Math.min(900, window.innerHeight - 32));
    setPanelSize((size) => ({
      width: Math.max(320, Math.min(maxWidth, size.width + (event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0))),
      height: Math.max(420, Math.min(maxHeight, size.height + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0))),
    }));
  };

  useEffect(() => {
    setMessages(loadAiChat(uid));
    setErr('');
  }, [uid]);

  useEffect(() => {
    if (activeScanOverride?.id) {
      setSelectedScanId(String(activeScanOverride.id));
    } else if (!selectedScanId && hist.length > 0) {
      setSelectedScanId(String(hist[0].id));
    }
  }, [activeScanOverride, hist, selectedScanId]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, busy, open]);

  const activeScan =
    hist.find((s) => String(s.id) === String(selectedScanId)) ||
    (activeScanOverride && String(activeScanOverride.id) === String(selectedScanId)
      ? activeScanOverride
      : null);

  async function submitPrompt(rawText, scanOverride = null) {
    const text = String(rawText || '').trim();
    if (!text || busy) return;

    const scanForContext = scanOverride || activeScan;
    setErr('');
    const userMsg = { id: Date.now() + '-u', role: 'user', text };
    const assistantId = Date.now() + '-m';
    const historySnapshot = messages;

    const nextWithUser = [...historySnapshot, userMsg, { id: assistantId, role: 'model', text: '' }];
    setMessages(nextWithUser);
    setInput('');
    setBusy(true);

    try {
      const finalText = await askGashaAi({
        prompt: text,
        history: historySnapshot,
        lang,
        scanContext: scanForContext,
        onChunk: (partial) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, text: partial } : m))
          );
        },
      });

      const finalized = [...historySnapshot, userMsg, { id: assistantId, role: 'model', text: finalText }];
      setMessages(finalized);
      saveAiChat(uid, finalized);
    } catch (e) {
      setErr(e?.message || 'AI request failed.');
      const rollback = [...historySnapshot, userMsg];
      setMessages(rollback);
      saveAiChat(uid, rollback);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (pendingPrompt && pendingPrompt.id && consumedRef.current !== pendingPrompt.id && !busy) {
      consumedRef.current = pendingPrompt.id;
      if (pendingPrompt.scanId) {
        setSelectedScanId(String(pendingPrompt.scanId));
      }
      const targetScan =
        pendingPrompt.scan ||
        hist.find((s) => String(s.id) === String(pendingPrompt.scanId)) ||
        activeScan;
      const promptText = pendingPrompt.text;
      if (onOpenChange) onOpenChange(true);
      if (onConsumePendingPrompt) onConsumePendingPrompt();
      submitPrompt(promptText, targetScan);
    }
  }, [pendingPrompt, busy]);

  const handleClear = () => {
    clearAiChat(uid);
    setMessages([]);
    setErr('');
  };

  const handleAnalyzeActive = () => {
    if (!activeScan || busy || !aiConfigured) return;
    submitPrompt(buildFullScanAnalysisPrompt(activeScan), activeScan);
  };

  return (
    <div className="support-widget-root" aria-live="polite">
      {!open ? (
        <button
          type="button"
          className="support-launcher"
          onClick={() => onOpenChange && onOpenChange(true)}
          aria-label={t('aiSupportBtn')}
          title={t('aiSupportBtn')}
        >
          <span className="support-launcher-pulse" />
          <span className="support-launcher-bot">
            <img src="/ai-support-avatar.webp" alt="" width="36" height="36" />
          </span>
          <span className="support-launcher-label">{t('aiSupportBtn')}</span>
        </button>
      ) : (
        <section
          className="support-drawer"
          style={{ '--support-width': `${panelSize.width}px`, '--support-height': `${panelSize.height}px` }}
          role="dialog"
          aria-label={t('aiTitle')}
        >
          <header className="support-drawer-head">
            <div className="support-head-left">
              <div className="support-agent-avatar">
                <img src="/ai-support-avatar.webp" alt="" width="38" height="38" />
                <span className={`support-online-dot ${aiConfigured ? 'on' : 'off'}`} />
              </div>
              <div>
                <div className="support-head-title">{t('aiTitle')}</div>
                <div className="support-head-sub">
                  {aiConfigured ? 'Web security guidance · Online' : 'Support temporarily unavailable'}
                </div>
              </div>
            </div>

            <div className="support-head-actions">
              <button
                type="button"
                className="support-icon-btn support-resize-btn"
                onPointerDown={startResize}
                onPointerMove={resizePanel}
                onPointerUp={stopResize}
                onPointerCancel={stopResize}
                onKeyDown={resizeWithKeyboard}
                title="Drag to resize · Use arrow keys to adjust"
                aria-label="Resize support window. Drag to resize, or use arrow keys."
              >
                <MoveDiagonal2 size={15} />
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  className="support-icon-btn"
                  onClick={handleClear}
                  disabled={busy}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <Trash2 size={15} />
                </button>
              )}
              <button
                type="button"
                className="support-icon-btn"
                onClick={() => onOpenChange && onOpenChange(false)}
                title="Close support chat"
                aria-label="Close support chat"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="support-context-bar">
            <div className="support-context-select">
              <FileSearch size={13} />
              <select
                aria-label="Attach scan result"
                value={selectedScanId}
                onChange={(e) => setSelectedScanId(e.target.value)}
                disabled={busy}
              >
                <option value="">General Security Q&amp;A</option>
                {hist.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.domain} ({new Date(s.date).toLocaleDateString()})
                  </option>
                ))}
              </select>
            </div>

            {activeScan && (
              <button
                type="button"
                className="support-analyze-pill"
                onClick={handleAnalyzeActive}
                disabled={busy || !aiConfigured}
                title="Analyze this scan result and suggest improvements"
              >
                <Sparkles size={12} />
                <span>Analyze Result</span>
              </button>
            )}
          </div>

          {activeScan && (
            <div className="support-scan-meta">
              <ShieldCheck size={13} />
              <span>
                <b>{activeScan.domain}</b> · H:{activeScan.summary?.High || 0} M:
                {activeScan.summary?.Medium || 0} L:{activeScan.summary?.Low || 0} I:
                {activeScan.summary?.Informational || 0}
              </span>
            </div>
          )}

          {err && (
            <div className="support-err-banner" role="alert">
              <AlertCircle size={15} />
              <span>{err}</span>
            </div>
          )}

          <div className="support-messages">
            {messages.length === 0 ? (
              <div className="support-welcome">
                <div className="support-welcome-ico">
                  <Bot size={26} color="#00ff66" />
                </div>
                <h4>{t('aiWelcomeT')}</h4>
                <p>{t('aiWelcomeD')}</p>
                <div className="support-starters">
                  {activeScan && (
                    <button
                      type="button"
                      className="support-starter-btn is-primary"
                      onClick={handleAnalyzeActive}
                      disabled={busy || !aiConfigured}
                    >
                      <Sparkles size={13} />
                      <span>Analyze {activeScan.domain} &amp; suggest improvements</span>
                    </button>
                  )}
                  {GENERAL_STARTERS.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="support-starter-btn"
                      onClick={() => submitPrompt(q)}
                      disabled={busy || !aiConfigured}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`ai-msg ${m.role === 'user' ? 'is-user' : 'is-model'}`}>
                  <div className="ai-msg-label">
                    {m.role === 'user' ? user?.username || user?.displayName || 'You' : 'GASHA Support AI'}
                  </div>
                  <div className="ai-msg-bubble">
                    {m.role === 'model' && !m.text && busy ? (
                      <span className="ai-typing">
                        <Loader2 size={14} className="spin-anim" /> Analyzing...
                      </span>
                    ) : m.role === 'model' ? (
                      <FormattedMessage text={m.text} />
                    ) : (
                      <span>{m.text}</span>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={endRef} />
          </div>

          <form
            className="support-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              submitPrompt(input);
            }}
          >
            <input
              type="text"
              placeholder={
                aiConfigured
                  ? t('aiPlaceholder')
                  : 'Configure Firebase in .env to enable AI support...'
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy || !aiConfigured}
            />
            <button
              type="submit"
              className="support-send-btn"
              disabled={busy || !aiConfigured || !input.trim()}
              aria-label="Send message"
            >
              {busy ? <Loader2 size={16} className="spin-anim" /> : <Send size={16} />}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
