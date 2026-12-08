import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './auth.js';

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
  if (!db) return local;

  try {
    const q = query(
      collection(db, 'users', uid, 'scans'),
      orderBy('date', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    const remote = [];
    snap.forEach((d) => {
      remote.push(normalizeScan({ id: d.id, ...d.data() }, uid));
    });

    // Merge remote & local by scan id so any scan saved while offline or before rules update is preserved
    const byId = new Map();
    remote.forEach((s) => byId.set(String(s.id), s));
    local.forEach((s) => {
      if (!byId.has(String(s.id))) {
        byId.set(String(s.id), s);
      }
    });

    const merged = Array.from(byId.values())
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 50);

    writeLocalScans(uid, merged);
    return merged;
  } catch (err) {
    console.warn('[GASHA] Could not sync Firestore scan history (using user-scoped local cache):', err?.code || err?.message);
    return local;
  }
}

export function saveScan(url, results, uid) {
  if (!uid) return [];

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

  if (db) {
    setDoc(doc(db, 'users', uid, 'scans', String(scan.id)), {
      ...scan,
      createdAt: serverTimestamp(),
    }).catch((err) => {
      console.warn('[GASHA] Could not persist scan to Firestore:', err?.code || err?.message);
    });
  }

  return kept;
}

export async function deleteScan(scanId, uid) {
  if (!uid) return [];
  const kept = loadScans(uid).filter((s) => String(s.id) !== String(scanId));
  writeLocalScans(uid, kept);

  if (db) {
    try {
      await deleteDoc(doc(db, 'users', uid, 'scans', String(scanId)));
    } catch (err) {
      console.warn('[GASHA] Could not delete scan from Firestore:', err?.code || err?.message);
    }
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
