// Vercel Serverless Function: POST /api/scan/active
import { normalizeUrl, isValidUrl, encodeSession, auditTarget } from '../_scannerEngine.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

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

  // Trigger deeper active audit
  auditTarget(normUrl).catch(() => {});

  const scanId = encodeSession(normUrl, 'active');

  return res.status(200).json({
    phase: 'active',
    scanId,
  });
}
