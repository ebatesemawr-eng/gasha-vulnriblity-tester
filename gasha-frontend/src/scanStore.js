const KEY = 'gasha-scans';

const CATS = [
  ['SQL Injection', /sql/i],
  ['XSS', /cross site scripting|xss/i],
  ['fHdr', /header|content security policy|csp|cookie|clickjacking/i],
  ['TLS/SSL', /tls|ssl|hsts|strict-transport/i],
];

const hostOf = (u) => {
  try { return new URL(u).host; } catch (e) { return u; }
};

export function loadScans() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
}

export function saveScan(url, results) {
  const scan = {
    id: Date.now(),
    url,
    domain: hostOf(url),
    date: new Date().toISOString(),
    status: 'Completed',
    summary: results.summary || { High: 0, Medium: 0, Low: 0, Informational: 0 },
    alerts: (results.alerts || []).map((a) => ({
      name: a.name,
      risk: a.risk,
      count: a.count,
      urls: (a.urls || []).slice(0, 10),
      description: (a.description || '').slice(0, 800),
      solution: (a.solution || '').slice(0, 800),
      evidence: a.evidence || '',
      reference: a.reference || '',
    })),
  };
  const kept = [scan, ...loadScans()].slice(0, 50);
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) {}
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
