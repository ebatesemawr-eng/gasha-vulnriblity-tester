import { auth } from './auth.js';

const KEY_PREFIX = 'gasha-scans:';

const CATS = [
  ['SQL Injection', /sql/i],
  ['XSS', /cross site scripting|xss/i],
  ['fHdr', /header|content security policy|csp|cookie|clickjacking/i],
  ['TLS/SSL', /tls|ssl|hsts|strict-transport/i],
];

const hostOf = (u) => {
  try { return new URL(u).host; } catch (e) { return u; }
};

function keyFor(uid) {
  return uid ? `${KEY_PREFIX}${uid}` : null;
}

function writeLocalScans(uid, list) {
  const key = keyFor(uid);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(0, 50)));
  } catch (e) {}
}

async function callScanHistory(uid, method = 'GET', payload = null) {
  const user = auth?.currentUser;
  if (!user || user.uid !== uid) throw new Error('The signed-in account changed before scan history could be saved.');
  const token = await user.getIdToken();
  const query = method === 'DELETE' ? `?id=${encodeURIComponent(payload?.id || '')}` : '';
  const response = await fetch(`/api/scan/history${query}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    ...(payload && method !== 'DELETE' ? { body: JSON.stringify(payload) } : {}),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The scan-history API returned a non-JSON response.');
  }
  if (!response.ok) throw new Error(data.error || `Scan history request failed (${response.status}).`);
  if (method === 'GET' && !Array.isArray(data.scans)) throw new Error('The scan-history API response is missing scan records.');
  if (method !== 'GET' && data.success !== true) throw new Error('The scan-history API did not confirm the operation.');
  return data;
}

function normalizeScan(raw, uid) {
  return {
    id: raw.id || Date.now(),
    uid: uid || raw.uid || null,
    url: raw.url || '',
    domain: raw.domain || hostOf(raw.url || ''),
    date: raw.date || new Date().toISOString(),
    status: raw.status || 'Completed',
    summary: raw.summary || { High: 0, Medium: 0, Low: 0, Informational: 0 },
    alerts: Array.isArray(raw.alerts)
      ? raw.alerts.map((a) => ({
          name: a.name || '',
          risk: a.risk || 'Informational',
          count: Number(a.count) || 0,
          urls: Array.isArray(a.urls) ? a.urls.slice(0, 10) : [],
          description: String(a.description || '').slice(0, 800),
          impact: String(a.impact || '').slice(0, 800),
          solution: String(a.solution || '').slice(0, 800),
          evidence: a.evidence || '',
          reference: a.reference || '',
        }))
      : [],
  };
}

export function loadScans(uid) {
  const key = keyFor(uid);
  if (!key) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => normalizeScan(item, uid));
  } catch (e) {
    return [];
  }
}

export async function fetchUserScans(uid) {
  if (!uid) return [];
  const local = loadScans(uid);
  if (!auth?.currentUser || auth.currentUser.uid !== uid) return local;

  let remote;
  try {
    const data = await callScanHistory(uid);
    remote = Array.isArray(data.scans) ? data.scans.map((item) => normalizeScan(item, uid)) : [];
  } catch (err) {
    console.warn('[GASHA] Could not load shared scan history (using user-scoped local cache):', err?.code || err?.message);
    return local;
  }

  // Upload this account's browser-only scans so they become visible to admins
  // and available on the account's other devices.
  const remoteIds = new Set(remote.map((scan) => String(scan.id)));
  const localOnly = local.filter((scan) => !remoteIds.has(String(scan.id)));
  if (localOnly.length) {
    try {
      for (let index = 0; index < localOnly.length; index += 5) {
        await callScanHistory(uid, 'POST', { scans: localOnly.slice(index, index + 5) });
      }
    } catch (err) {
      console.warn('[GASHA] Could not sync local scans to shared history:', err?.message || err);
    }
  }

  const byId = new Map();
  remote.forEach((scan) => byId.set(String(scan.id), scan));
  local.forEach((scan) => {
    if (!byId.has(String(scan.id))) byId.set(String(scan.id), scan);
  });
  const merged = Array.from(byId.values())
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 50);
  writeLocalScans(uid, merged);
  return merged;
}

export async function saveScan(url, results, uid) {
  if (!uid) return { scans: [], error: 'Sign in before saving scans to shared history.' };

  const scan = normalizeScan(
    {
      id: Date.now(),
      uid,
      url,
      domain: hostOf(url),
      date: new Date().toISOString(),
      status: 'Completed',
      summary: results.summary || { High: 0, Medium: 0, Low: 0, Informational: 0 },
      alerts: results.alerts || [],
    },
    uid
  );

  const kept = [scan, ...loadScans(uid).filter((s) => String(s.id) !== String(scan.id))].slice(0, 50);
  writeLocalScans(uid, kept);

  try {
    await callScanHistory(uid, 'POST', { scans: [scan] });
    return { scans: kept, error: '' };
  } catch (err) {
    console.warn('[GASHA] Could not persist scan to shared history:', err?.code || err?.message);
    return {
      scans: kept,
      error: 'Scan completed, but this result is only saved in this browser. It could not be added to the shared admin history.',
    };
  }
}

export async function deleteScan(scanId, uid) {
  if (!uid) return [];
  const kept = loadScans(uid).filter((s) => String(s.id) !== String(scanId));
  writeLocalScans(uid, kept);

  try {
    await callScanHistory(uid, 'DELETE', { id: scanId });
  } catch (err) {
    console.warn('[GASHA] Could not delete scan from shared history:', err?.message || err);
  }
  return kept;
}

export function activity(scans, days = 7) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    out.push({
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      n: scans.filter((s) => { const t = new Date(s.date); return t >= d && t < next; }).length,
    });
  }
  return out;
}

export function stats(scans) {
  const byDomain = {};
  scans.forEach((s) => { (byDomain[s.domain] = byDomain[s.domain] || []).push(s); });
  const lists = Object.values(byDomain);          // each list is newest first
  const latest = lists.map((l) => l[0]);

  const sev = { High: 0, Medium: 0, Low: 0, Informational: 0 };
  const cats = {};
  CATS.forEach(([k]) => { cats[k] = 0; });
  let scoreSum = 0;

  latest.forEach((s) => {
    Object.keys(sev).forEach((k) => { sev[k] += s.summary[k] || 0; });
    scoreSum += Math.max(0, 100 - 15 * (s.summary.High || 0) - 5 * (s.summary.Medium || 0) - (s.summary.Low || 0));
    s.alerts.forEach((a) => {
      const c = CATS.find(([, re]) => re.test(a.name));
      if (c) cats[c[0]]++;
    });
  });

  let resolved = 0;                                // issues in the previous scan that are gone now
  lists.forEach((l) => {
    if (l.length < 2) return;
    const now = new Set(l[0].alerts.map((a) => a.name));
    l[1].alerts.forEach((a) => { if (!now.has(a.name)) resolved++; });
  });

  return {
    domains: latest.length,
    sev,
    cats,
    catMax: Math.max(1, ...Object.values(cats)),
    resolved,
    score: latest.length ? Math.round(scoreSum / latest.length) : null,
  };
}
