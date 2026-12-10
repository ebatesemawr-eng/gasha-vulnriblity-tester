// Vercel proxy for the separately hosted Semgrep CLI service.
// Set SEMGREP_SERVICE_URL to that service's full /api/semgrep endpoint.
export default async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      scannerConfigured: Boolean(process.env.SEMGREP_SERVICE_URL),
      endpoint: '/api/semgrep',
    });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Submit a POST request.' });
  }

  const configuredUrl = process.env.SEMGREP_SERVICE_URL;
  if (!configuredUrl) {
    return res.status(503).json({
      error: 'Semgrep service is not configured. Set SEMGREP_SERVICE_URL to the scanner service /api/semgrep endpoint.',
    });
  }

  try {
    const target = new URL(configuredUrl);
    if (!target.pathname || target.pathname === '/') target.pathname = '/api/semgrep';
    const candidates = [target.toString()];
    for (const path of ['/api/semgrep', '/scan', '/']) {
      const fallback = new URL(configuredUrl);
      fallback.pathname = path;
      fallback.search = '';
      if (!candidates.includes(fallback.toString())) candidates.push(fallback.toString());
    }

    let response;
    for (const url of candidates) {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body || {}),
        signal: AbortSignal.timeout(180_000),
      });
      if (response.status !== 404) break;
    }
    if (response.status === 404) {
      return res.status(502).json({
        error: 'The Semgrep service returned 404 for /api/semgrep, /scan, and /. Check SEMGREP_SERVICE_URL and redeploy the scanner service with the latest code.',
      });
    }
    const payload = await response.text();
    res.status(response.status);
    res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
    return res.send(payload);
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError';
    return res.status(timedOut ? 504 : 502).json({
      error: timedOut
        ? 'Semgrep scan timed out while waiting for the scanner service.'
        : `Could not reach the Semgrep service: ${error.message}`,
    });
  }
}
