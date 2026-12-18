// Vercel Serverless Function: POST /api/scan
import { normalizeUrl, isValidUrl, encodeSession, auditTarget } from '../_scannerEngine.js';
import { inspectScanRequest, abuseResponse } from '../_abuseGuard.js';
import { writeSecurityEvent } from '../_adminAuth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Support both POST body and GET query
  let url = '';
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    url = body.url || '';
  } else {
    url = req.query?.url || '';
  }

  if (!url || !isValidUrl(url)) {
    return res.status(400).json({ error: 'A valid http(s) URL is required' });
  }

  const normUrl = normalizeUrl(url);
  if (abuseResponse(res, inspectScanRequest(req, normUrl, 'spider'))) return;
  await writeSecurityEvent({ type: 'scan_started', severity: 'low', actorUid: req.user?.uid || null, action: 'spider', targetHost: new URL(normUrl).hostname });

  // Pre-trigger background audit to warm cache
  auditTarget(normUrl).catch(() => {});

  const spiderId = encodeSession(normUrl, 'spider');

  return res.status(200).json({
    phase: 'spider',
    url: normUrl,
    spiderId,
  });
}
