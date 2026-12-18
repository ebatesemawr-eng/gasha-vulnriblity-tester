// Lightweight abuse detection for serverless scan endpoints.
// State is intentionally temporary: production deployments should back this with Redis/KV.
const actors = new Map();
const events = [];
const WINDOW_MS = 10 * 60 * 1000;
const PAUSE_MS = 10 * 60 * 1000;
const MAX_EVENTS = 500;

function actorId(req) {
  const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

function targetHost(rawUrl) {
  try { return new URL(String(rawUrl)).hostname.toLowerCase(); } catch { return ''; }
}

function blockedTarget(rawUrl) {
  const host = targetHost(rawUrl);
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost') || host === 'metadata.google.internal') return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  if (/^(0\.|224\.|225\.|240\.)/.test(host)) return true;
  return false;
}

function record(actor, type, detail = {}) {
  const severity = type === 'blocked_scan_target' ? 'high' : type === 'scan_temporarily_paused' ? 'critical' : 'medium';
  const event = { at: new Date().toISOString(), actor, type, severity, detail };
  events.push(event);
  if (events.length > MAX_EVENTS) events.shift();
  persistEvent(event);
  notifyAdmin(event);
}

async function persistEvent(event) {
  try {
    const { writeSecurityEvent } = await import('./_adminAuth.js');
    await writeSecurityEvent(event);
  } catch { /* local detection remains available if admin storage is unavailable */ }
}

async function notifyAdmin(event) {
  const webhook = process.env.ABUSE_ADMIN_WEBHOOK_URL;
  if (!webhook) return;
  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source: 'gasha-abuse-guard', event }),
      signal: AbortSignal.timeout(2500),
    });
  } catch { /* alert delivery must never break the scan request */ }
}

export function inspectScanRequest(req, targetUrl, action = 'scan') {
  const id = actorId(req);
  const now = Date.now();
  const state = actors.get(id) || { hits: [], strikes: 0, pausedUntil: 0 };
  state.hits = state.hits.filter((t) => now - t < WINDOW_MS);

  const reasons = [];
  if (blockedTarget(targetUrl)) reasons.push('blocked_target');
  if (state.hits.length >= 12) reasons.push('excessive_api_usage');
  if (state.hits.length >= 20) reasons.push('rate_limit_bypass');
  // The current public scanner may legitimately be used before auth middleware is
  // deployed. Treat missing auth as suspicious only after repeated requests.
  if (!req.headers?.authorization && state.hits.length >= 8) reasons.push('repeated_unauthorized_attempts');

  state.hits.push(now);
  if (reasons.length) {
    state.strikes += reasons.includes('blocked_target') ? 2 : 1;
    record(id, reasons.includes('blocked_target') ? 'blocked_scan_target' : 'suspicious_scan', {
      action, targetHost: targetHost(targetUrl), reasons, strikes: state.strikes,
    });
  }

  if (state.strikes >= 3 || state.hits.length >= 20) {
    state.pausedUntil = Math.max(state.pausedUntil, now + PAUSE_MS);
  }
  actors.set(id, state);

  if (state.pausedUntil > now) {
    record(id, 'scan_temporarily_paused', { action, until: new Date(state.pausedUntil).toISOString() });
    return { allowed: false, status: 429, retryAfter: Math.ceil((state.pausedUntil - now) / 1000), reasons };
  }
  if (reasons.includes('blocked_target')) {
    return { allowed: false, status: 403, retryAfter: 0, reasons };
  }
  return { allowed: true, reasons };
}

export function abuseResponse(res, decision) {
  if (decision.allowed) return false;
  if (decision.retryAfter) res.setHeader('Retry-After', String(decision.retryAfter));
  res.status(decision.status).json({
    error: decision.status === 403 ? 'Target is not allowed for scanning.' : 'Scanning is temporarily paused due to unusual activity.',
    code: decision.status === 403 ? 'blocked_target' : 'temporarily_paused',
    retryAfter: decision.retryAfter || undefined,
  });
  return true;
}

export function abuseEvents() {
  return events.slice(-100);
}
