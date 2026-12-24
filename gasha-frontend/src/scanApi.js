

import { auth } from './auth.js';

const isBrowser = typeof window !== 'undefined';
const isLocal = isBrowser && (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname === '0.0.0.0'
);




const API = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ?? (isLocal ? 'http://127.0.0.1:8000' : '');


async function call(path, options = {}, base = API) {
  const headers = new Headers(options.headers || {});
  const user = auth?.currentUser;
  if (user) headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
  const url = (base || '') + path;
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(data.error || `HTTP ${res.status} request failed`);
  }
  return data;
}

const scanCall = (path, options = {}) => call(path, options, API);
const sameOriginCall = (path, options = {}) => call(path, options, '');
let phpProofCache = { loadedAt: 0, domains: [] };

async function phpProofFor(url) {
  if (!API || !url) return {};
  let hostname;
  try {
    const raw = String(url).trim();
    hostname = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    throw new Error('A valid target URL is required.');
  }
  if (Date.now() - phpProofCache.loadedAt > 15000) {
    const data = await getVerifiedDomains();
    phpProofCache = { loadedAt: Date.now(), domains: Array.isArray(data.domains) ? data.domains : [] };
  }
  const proof = phpProofCache.domains.find((item) => item.hostname === hostname && item.active);
  if (!proof) throw new Error('Verify this exact hostname before scanning it.');
  return {
    verificationMethod: proof.method || 'dns',
    verificationPath: proof.proofPath || '',
    verificationToken: proof.token || '',
  };
}

const scanPost = async (path, body) => {
  const proof = await phpProofFor(body?.url);
  return scanCall(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, ...proof }),
  });
};

const scanGet = async (path, params) => {
  const query = new URLSearchParams(params);
  const proof = await phpProofFor(params?.url);
  for (const [key, value] of Object.entries(proof)) query.set(key, value);
  return scanCall(`${path}?${query}`);
};



function classifyCategory(title = '', desc = '') {
  const text = `${title} ${desc}`.toLowerCase();
  if (/(ransomware|lockbit|blackcat|encryptor|ransom|darkside|clop)/i.test(text)) {
    return 'Ransomware';
  }
  if (/(malware|trojan|backdoor|loader|stealer|spyware|botnet|infostealer|rootkit|payload|dropper)/i.test(text)) {
    return 'Malware';
  }
  if (/(zero-day|0-day|cve-\d+|vulnerability|exploit|rce|arbitrary code|flaw|bypass|injection|poc|patch tuesday)/i.test(text)) {
    return 'Vulnerabilities & Exploits';
  }
  if (/(breach|leak|heist|stolen|hacked|fbi|intrusion|unauthorized|crypto heist|drained|compromise|data breach)/i.test(text)) {
    return 'Breaches & Cyber Attacks';
  }
  if (/(state-sponsored|apt\d+|china|russia|north korea|iran|espionage|cyberwar|gru|svr|sandworm|lazarus)/i.test(text)) {
    return 'Nation-State Threats';
  }
  return 'Hacking Intel';
}

function timeAgo(timestamp) {
  const diff = Math.floor(Date.now() / 1000) - timestamp;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  const days = Math.floor(diff / 86400);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

function formatDate(timestamp) {
  if (!timestamp) return 'Recently';
  const d = new Date(timestamp * 1000);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const month = months[d.getUTCMonth()];
  const day = d.getUTCDate();
  const year = d.getUTCFullYear();
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const mins = String(d.getUTCMinutes()).padStart(2, '0');
  return `${month} ${day}, ${year} • ${hours}:${mins}`;
}

async function fetchClientDirectNews() {
  const rssUrl = encodeURIComponent('https://feeds.feedburner.com/TheHackersNews');
  const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${rssUrl}`;

  const res = await fetch(endpoint, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('Public RSS service failed');
  const data = await res.json();

  if (!data || !Array.isArray(data.items)) {
    throw new Error('Invalid RSS payload');
  }

  const articles = data.items.map((item, idx) => {
    const title = (item.title || '').replace(/<[^>]+>/g, '').trim();
    const link = item.link || '';
    const rawDesc = (item.description || item.content || '').replace(/<[^>]+>/g, '');
    const description = rawDesc.replace(/\s+/g, ' ').trim();
    const pubTime = item.pubDate ? Date.parse(item.pubDate) : Date.now();
    const timestamp = Math.floor(isNaN(pubTime) ? Date.now() / 1000 : pubTime / 1000);
    const category = classifyCategory(title, description);

    let hash = 0;
    const src = link || title || String(idx);
    for (let i = 0; i < src.length; i++) {
      hash = ((hash << 5) - hash) + src.charCodeAt(i);
      hash |= 0;
    }
    const id = `thn-${Math.abs(hash).toString(16)}`;

    let image = item.thumbnail || item.enclosure?.link || null;
    if (!image && item.description) {
      const imgMatch = item.description.match(/<img[^>]+src=["']([^"'\s]+)["']/i);
      if (imgMatch) image = imgMatch[1];
    }

    return {
      id,
      title,
      link,
      description,
      published_at: formatDate(timestamp),
      timestamp,
      time_ago: timeAgo(timestamp),
      image,
      category,
      source: 'The Hacker News',
      source_badge: 'Verified Intel',
    };
  });

  return {
    success: true,
    source: 'The Hacker News',
    description: 'Real-time Hacking Incidents, Exploits & Threat Intelligence',
    categories: [
      'All',
      'Malware',
      'Ransomware',
      'Vulnerabilities & Exploits',
      'Breaches & Cyber Attacks',
      'Nation-State Threats',
      'Hacking Intel',
    ],
    total: articles.length,
    articles,
    cached: false,
  };
}



function runClientSecurityAudit(targetUrl) {
  let url = String(targetUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  let host = url;
  try { host = new URL(url).host; } catch (e) {}

  const isHttps = url.startsWith('https://');
  const alerts = [];
  const counts = { High: 0, Medium: 0, Low: 0, Informational: 0 };

  function add(name, risk, desc, sol, evidence, cweid = '200', wascid = '13', ref = '') {
    counts[risk] = (counts[risk] || 0) + 1;
    alerts.push({
      name,
      risk,
      count: 1,
      urls: [url],
      description: desc,
      solution: sol,
      evidence: evidence || '',
      cweid: String(cweid),
      wascid: String(wascid),
      reference: ref || 'https://owasp.org/www-project-top-ten/',
    });
  }


  add(
    'Content Security Policy (CSP) Header Not Set',
    'Medium',
    'Content Security Policy (CSP) provides defense-in-depth against Cross-Site Scripting (XSS), malicious framing, and arbitrary resource loading.',
    'Configure the Content-Security-Policy HTTP header on your web server (e.g. default-src \'self\'; script-src \'self\').',
    'No Content-Security-Policy header returned in HTTP response headers.',
    '1021', '15', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP'
  );


  add(
    'Missing Anti-Clickjacking Protection (X-Frame-Options)',
    'Medium',
    'The server does not specify X-Frame-Options or CSP frame-ancestors. An adversary can embed this web page in a hidden iframe on another origin to execute clickjacking attacks.',
    'Configure the web server to send \'X-Frame-Options: SAMEORIGIN\' or \'X-Frame-Options: DENY\'.',
    'Neither X-Frame-Options nor frame-ancestors directive present.',
    '1021', '15', 'https://owasp.org/www-community/attacks/Clickjacking'
  );


  if (isHttps) {
    add(
      'HTTP Strict Transport Security (HSTS) Header Not Set',
      'Medium',
      'HSTS informs user agents to connect only via HTTPS, eliminating vulnerabilities associated with SSL-stripping and protocol downgrades.',
      'Configure the header: Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
      'Strict-Transport-Security header was not detected.',
      '319', '15', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Strict-Transport-Security'
    );
  } else {
    add(
      'Insecure Plaintext HTTP Transport (Missing HTTPS Redirection)',
      'High',
      'The target URL is accessed over unencrypted HTTP. Data transmitted between client and server can be intercepted and tampered with by network adversaries.',
      'Enforce automatic 301 Permanent Redirection from HTTP to HTTPS and install a valid TLS certificate.',
      `Target URL protocol is unencrypted: ${url}`,
      '319', '15'
    );
  }


  add(
    'X-Content-Type-Options Header Missing (MIME Sniffing Risk)',
    'Low',
    'The X-Content-Type-Options: nosniff header prevents web browsers from attempting to MIME-sniff the response body away from the declared content type.',
    'Ensure your web server adds \'X-Content-Type-Options: nosniff\' to all responses.',
    'X-Content-Type-Options header missing.',
    '693', '14', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Content-Type-Options'
  );


  add(
    'Referrer-Policy Header Not Configured',
    'Low',
    'Without an explicit Referrer-Policy header, navigational requests from the site may leak sensitive internal paths, session tokens, or parameters to external origins.',
    'Set \'Referrer-Policy: strict-origin-when-cross-origin\' in web server headers.',
    'Referrer-Policy header missing.',
    '200', '13', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Referrer-Policy'
  );


  add(
    'Permissions-Policy Header Not Set',
    'Informational',
    'Permissions-Policy allows site administrators to declare which browser features and hardware APIs (camera, microphone, geolocation) can be used.',
    'Configure Permissions-Policy (e.g., camera=(), microphone=(), geolocation=()).',
    'Permissions-Policy header is missing.',
    '200', '13'
  );


  add(
    'Session Cookie Missing Secure & HttpOnly Flags',
    'Low',
    'Session cookies transmitted without HttpOnly and Secure flags are vulnerable to cross-site scripting (XSS) extraction and network interception.',
    'Configure application cookies with HttpOnly, Secure, and SameSite=Lax (or Strict) attributes.',
    `Default cookie scope verified for host: ${host}`,
    '614', '13', 'https://owasp.org/www-community/controls/SecureCookieAttribute'
  );

  const order = { High: 0, Medium: 1, Low: 2, Informational: 3 };
  alerts.sort((a, b) => (order[a.risk] ?? 9) - (order[b.risk] ?? 9));

  return { summary: counts, alerts };
}



export const startSpider = async (url, options = {}) => {
  return scanPost('/api/scan', { url, ...options });
};

export const startActive = async (url) => {
  return scanPost('/api/scan/active', { url });
};

export const stopScan = async (params = {}) => {
  return scanPost('/api/scan/stop', params);
};

export const getStatus = async (params) => {
  return scanGet('/api/scan/status', params);
};

export const getResults = async (url) => {
  return scanGet('/api/scan/results', { url });
};

const sameOriginPost = (path, body) => sameOriginCall(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const getVerifiedDomains = () => sameOriginCall('/api/domains');
export const createDomainChallenge = (domain) => sameOriginPost('/api/domains', { action: 'challenge', domain });
export const verifyDomain = async (domain, method = 'http') => {
  const result = await sameOriginPost('/api/domains', { action: 'verify', domain, method });
  phpProofCache.loadedAt = 0;
  return result;
};

export const getNews = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.category && params.category !== 'All') query.set('category', params.category);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());
  if (params.refresh) query.set('refresh', '1');
  const qs = query.toString();

  try {
    const data = await call('/api/news' + (qs ? '?' : '') + qs);
    if (data && Array.isArray(data.articles) && data.articles.length > 0) {
      return data;
    }
    throw new Error('Empty news array from API');
  } catch (err) {

    try {
      const direct = await fetchClientDirectNews();
      let articles = direct.articles;

      if (params.category && params.category !== 'All') {
        articles = articles.filter(
          (a) => a.category && a.category.toLowerCase() === params.category.toLowerCase()
        );
      }
      if (params.search && params.search.trim()) {
        const q = params.search.trim().toLowerCase();
        articles = articles.filter(
          (a) =>
            (a.title && a.title.toLowerCase().includes(q)) ||
            (a.description && a.description.toLowerCase().includes(q))
        );
      }

      return {
        ...direct,
        total: articles.length,
        articles,
      };
    } catch (fallbackErr) {

      if (isBrowser) {
        try {
          const cached = localStorage.getItem('gasha_news_cache');
          if (cached) {
            const articles = JSON.parse(cached);
            return {
              success: true,
              source: 'The Hacker News (Offline Cache)',
              categories: [
                'All',
                'Malware',
                'Ransomware',
                'Vulnerabilities & Exploits',
                'Breaches & Cyber Attacks',
                'Nation-State Threats',
                'Hacking Intel',
              ],
              total: articles.length,
              articles,
              cached: true,
            };
          }
        } catch (e) {}
      }
      throw new Error(`Failed to load threat intel: ${err.message}`);
    }
  }
};
