// Shared Cloud Scanner Engine for GASHA Vulnerability Auditor

const SCAN_CACHE = new Map();

export function normalizeUrl(url) {
  let u = String(url || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) {
    u = 'https://' + u;
  }
  return u;
}

export function isValidUrl(url) {
  try {
    const parsed = new URL(normalizeUrl(url));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

export function encodeSession(url, phase = 'spider') {
  const norm = normalizeUrl(url);
  const ts = Date.now();
  const b64 = Buffer.from(norm).toString('base64url');
  return `${phase}_${ts}_${b64}`;
}

export function decodeSession(sessionId) {
  try {
    if (!sessionId) return null;
    const parts = sessionId.split('_');
    if (parts.length < 3) return null;
    const phase = parts[0];
    const timestamp = parseInt(parts[1], 10);
    const url = Buffer.from(parts[2], 'base64url').toString('utf8');
    return { phase, timestamp, url };
  } catch (e) {
    return null;
  }
}

export async function auditTarget(targetUrl) {
  const url = normalizeUrl(targetUrl);
  if (SCAN_CACHE.has(url)) {
    const cached = SCAN_CACHE.get(url);
    if (Date.now() - cached.timestamp < 300000) {
      return cached.results;
    }
  }

  const alerts = [];
  const counts = { High: 0, Medium: 0, Low: 0, Informational: 0 };

  function addAlert(name, risk, desc, sol, evidence, cweid = '200', wascid = '13', ref = '') {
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

  let headers = {};
  let status = 0;
  let body = '';
  let finalUrl = url;

  // Primary GET probe
  try {
    const resp = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(9000),
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) GASHA-Auditor/2.0 (Security Scanner)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    status = resp.status;
    finalUrl = resp.url || url;

    for (const [k, v] of resp.headers.entries()) {
      headers[k.toLowerCase()] = v;
    }

    try {
      body = (await resp.text()).slice(0, 100000); // 100kb sample
    } catch (e) {}
  } catch (err) {
    // If connection failed completely, record unreachable alert
    addAlert(
      'Target Connection / Host Timeout',
      'Medium',
      `The scanner could not establish a direct HTTP connection to the target host (${err.message}). The host may be blocking incoming automated probes or offline.`,
      'Verify target domain DNS, public firewall rules, and ensure HTTPS service is active.',
      `Error: ${err.message}`,
      '200', '13'
    );
  }

  // 1. Content-Security-Policy (CSP)
  const csp = headers['content-security-policy'] || '';
  if (!csp) {
    addAlert(
      'Content Security Policy (CSP) Header Not Set',
      'Medium',
      'Content Security Policy (CSP) is an effective defense against Cross-Site Scripting (XSS), data injection, and malicious asset loading. Without CSP, modern browsers cannot restrict script execution sources.',
      'Configure the Content-Security-Policy header in your web server or edge reverse proxy (e.g., default-src \'self\'; script-src \'self\'; object-src \'none\').',
      'Content-Security-Policy header missing from server response.',
      '1021', '15', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP'
    );
  } else {
    if (csp.includes('unsafe-inline') || csp.includes('unsafe-eval')) {
      addAlert(
        'Weak Content Security Policy (unsafe-inline / unsafe-eval)',
        'Low',
        'The Content-Security-Policy header permits \'unsafe-inline\' or \'unsafe-eval\', reducing its efficacy against XSS attacks.',
        'Refactor inline scripts and eval() invocations to use strict hashes (sha256) or cryptographically random nonces.',
        `CSP Directive: ${csp.slice(0, 150)}...`,
        '79', '8', 'https://owasp.org/www-community/attacks/xss/'
      );
    }
  }

  // 2. Anti-Clickjacking (X-Frame-Options)
  const xfo = headers['x-frame-options'] || '';
  const hasFrameAncestors = csp.includes('frame-ancestors');
  if (!xfo && !hasFrameAncestors) {
    addAlert(
      'Missing Anti-Clickjacking Protection (X-Frame-Options)',
      'Medium',
      'The response does not include an X-Frame-Options or CSP frame-ancestors directive. An attacker could wrap this application inside a transparent iframe on a malicious website to trick users into unintended clicks.',
      'Configure your web server to include \'X-Frame-Options: SAMEORIGIN\' or \'X-Frame-Options: DENY\', or configure CSP frame-ancestors.',
      'Neither X-Frame-Options nor frame-ancestors directive present.',
      '1021', '15', 'https://owasp.org/www-community/attacks/Clickjacking'
    );
  }

  // 3. HTTP Strict Transport Security (HSTS)
  const hsts = headers['strict-transport-security'] || '';
  if (url.startsWith('https://')) {
    if (!hsts) {
      addAlert(
        'HTTP Strict Transport Security (HSTS) Header Not Set',
        'Medium',
        'HTTP Strict Transport Security (HSTS) instructs modern web browsers that the site must only be accessed using HTTPS. Missing HSTS enables SSL-stripping and Man-in-the-Middle (MitM) attacks.',
        'Add the header: Strict-Transport-Security: max-age=31536000; includeSubDomains; preload to all HTTPS responses.',
        'Header Strict-Transport-Security was absent.',
        '319', '15', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Strict-Transport-Security'
      );
    } else {
      const maxAgeMatch = hsts.match(/max-age=(\d+)/i);
      const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 0;
      if (maxAge < 10368000) {
        addAlert(
          'HSTS Header Duration Too Short',
          'Low',
          'The Strict-Transport-Security max-age directive is set to less than 120 days (10,368,000 seconds), weakening long-term HTTPS downgrade defense.',
          'Increase max-age to at least 31536000 (1 year) and consider adding includeSubDomains and preload.',
          `Current Strict-Transport-Security: ${hsts}`,
          '319', '15'
        );
      }
    }
  }

  // 4. X-Content-Type-Options
  const xcto = headers['x-content-type-options'] || '';
  if (xcto.toLowerCase() !== 'nosniff') {
    addAlert(
      'X-Content-Type-Options Header Missing (MIME Sniffing Risk)',
      'Low',
      'The X-Content-Type-Options: nosniff header prevents browsers from MIME-sniffing a response away from the declared content-type, blocking attacks where user-supplied content is executed as JavaScript or CSS.',
      'Configure the server to send: X-Content-Type-Options: nosniff on all responses.',
      `Value found: ${xcto || '(none)'}`,
      '693', '14', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Content-Type-Options'
    );
  }

  // 5. Referrer-Policy
  const rp = headers['referrer-policy'] || '';
  if (!rp || rp.toLowerCase().includes('unsafe-url')) {
    addAlert(
      'Referrer-Policy Header Not Configured',
      'Low',
      'Without an explicit Referrer-Policy, user navigating away from pages containing sensitive parameters or tokens in the URL may leak that data to third-party endpoints.',
      'Configure: Referrer-Policy: strict-origin-when-cross-origin or no-referrer.',
      `Referrer-Policy: ${rp || '(none)'}`,
      '200', '13', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Referrer-Policy'
    );
  }

  // 6. Permissions-Policy
  const perm = headers['permissions-policy'] || headers['feature-policy'] || '';
  if (!perm) {
    addAlert(
      'Permissions-Policy Header Not Set',
      'Informational',
      'Permissions-Policy allows site administrators to declare which browser APIs and hardware features (geolocation, camera, microphone, payment) may be used.',
      'Set Permissions-Policy header to restrict unused hardware APIs (e.g. camera=(), microphone=(), geolocation=()).',
      'Permissions-Policy header is missing.',
      '200', '13'
    );
  }

  // 7. Server & Technology Fingerprint Disclosure
  const srv = headers['server'] || '';
  const xpb = headers['x-powered-by'] || '';
  const xasp = headers['x-aspnet-version'] || '';
  if (srv && /[0-9]/.test(srv)) {
    addAlert(
      'Server Software Version Disclosure',
      'Low',
      'The Server HTTP header reveals specific version numbers of the underlying server software, helping malicious actors find known CVEs.',
      'Configure banner suppression (e.g., ServerTokens Prod in Apache, server_tokens off in Nginx).',
      `Server: ${srv}`,
      '200', '13'
    );
  } else if (srv) {
    addAlert(
      'Server Information Leakage via HTTP Banner',
      'Informational',
      'The Server header reveals the technology stack used by the web application.',
      'Consider removing or standardizing the Server header.',
      `Server: ${srv}`,
      '200', '13'
    );
  }

  if (xpb || xasp) {
    addAlert(
      'X-Powered-By / Backend Framework Fingerprint Leakage',
      'Low',
      'The application exposes its backend application engine via X-Powered-By or X-AspNet headers.',
      'Disable X-Powered-By header in your framework configuration (e.g., app.disable(\'x-powered-by\') in Express, expose_php = Off in php.ini).',
      `X-Powered-By: ${xpb || xasp}`,
      '200', '13'
    );
  }

  // 8. CORS Wildcard Check with Origin Probe
  try {
    const corsResp = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
      headers: {
        'Origin': 'https://gasha-exploit-verifier.attacker.com',
      },
    });
    const acao = corsResp.headers.get('access-control-allow-origin') || '';
    const acac = corsResp.headers.get('access-control-allow-credentials') || '';

    if (acao === '*' && acac === 'true') {
      addAlert(
        'Critical CORS Misconfiguration: Wildcard with Credentials',
        'High',
        'The server returns Access-Control-Allow-Origin: * while allowing Access-Control-Allow-Credentials: true. This allows any arbitrary domain to read authenticated responses.',
        'Ensure that Access-Control-Allow-Origin is strictly whitelisted and never combined with credentials for wildcard origins.',
        `ACAO: ${acao}, ACAC: ${acac}`,
        '346', '15', 'https://owasp.org/www-project-top-ten/2017/A6_2017-Security_Misconfiguration'
      );
    } else if (acao === 'https://gasha-exploit-verifier.attacker.com' && acac === 'true') {
      addAlert(
        'Critical CORS Misconfiguration: Origin Reflection with Credentials',
        'High',
        'The server dynamically reflects arbitrary Origin headers with Access-Control-Allow-Credentials enabled, bypassing SOP completely.',
        'Validate Origin headers against a strict compile-time whitelist before echoing in Access-Control-Allow-Origin.',
        `Reflected Origin: ${acao}`,
        '346', '15'
      );
    }
  } catch (e) {}

  // 9. Sensitive Directory & File Exposure Check
  try {
    const parsed = new URL(url);
    const origin = parsed.origin;

    // Check /.env
    const envResp = await fetch(`${origin}/.env`, {
      method: 'GET',
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': 'GASHA-Auditor/2.0' },
    });
    if (envResp.ok && envResp.status === 200) {
      const envText = (await envResp.text()).slice(0, 500);
      if (/(DB_PASSWORD|APP_KEY|AWS_SECRET|SECRET_KEY|DATABASE_URL)/i.test(envText)) {
        addAlert(
          'Critical Secret Exposure: /.env File Publicly Accessible',
          'High',
          'The environment configuration file (/.env) is publicly accessible via direct HTTP request, exposing database credentials, API keys, and cryptographic secrets.',
          'Immediately block web access to hidden files (.*) in your web server configuration and rotate all compromised keys.',
          `Exposed snippet: ${envText.slice(0, 100)}...`,
          '538', '13', 'https://owasp.org/www-project-top-ten/'
        );
      }
    }

    // Check /.git/HEAD
    const gitResp = await fetch(`${origin}/.git/HEAD`, {
      method: 'GET',
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': 'GASHA-Auditor/2.0' },
    });
    if (gitResp.ok && gitResp.status === 200) {
      const gitText = await gitResp.text();
      if (gitText.startsWith('ref: refs/') || gitText.length === 41) {
        addAlert(
          'Git Repository Exposure: /.git/HEAD Directory Accessible',
          'High',
          'The .git source control directory is exposed on the web server, allowing an attacker to reconstruct the entire application source code and commit history.',
          'Deny HTTP access to the .git folder in web server configuration.',
          `git HEAD: ${gitText.trim()}`,
          '538', '13'
        );
      }
    }

    // Check /robots.txt
    const robResp = await fetch(`${origin}/robots.txt`, {
      method: 'GET',
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': 'GASHA-Auditor/2.0' },
    });
    if (robResp.ok && robResp.status === 200) {
      const robText = await robResp.text();
      if (/(disallow:\s*\/admin|disallow:\s*\/backup|disallow:\s*\/private|disallow:\s*\/internal)/i.test(robText)) {
        addAlert(
          'Robots.txt Discloses Sensitive Administrative Endpoints',
          'Informational',
          'The robots.txt file reveals paths intended to remain hidden, such as /admin, /backup, or /private directories.',
          'Avoid relying on robots.txt for security through obscurity. Protect administrative routes using strict authentication and authorization checks.',
          `robots.txt lines matching sensitive patterns.`,
          '200', '13'
        );
      }
    }
  } catch (e) {}

  // 10. DOM & Form Insecurity Check
  if (body) {
    if (/<form[^>]+action=["']http:\/\//i.test(body)) {
      addAlert(
        'Insecure Form Action Over Plaintext HTTP',
        'Medium',
        'The webpage includes an HTML form that transmits data over unencrypted HTTP, leaving form submissions vulnerable to eavesdropping.',
        'Ensure all form actions point strictly to HTTPS endpoints.',
        'Form action contains http:// URL.',
        '319', '15'
      );
    }
  }

  const order = { High: 0, Medium: 1, Low: 2, Informational: 3 };
  alerts.sort((a, b) => (order[a.risk] ?? 9) - (order[b.risk] ?? 9));

  const results = { summary: counts, alerts };
  SCAN_CACHE.set(url, { timestamp: Date.now(), results });
  return results;
}
