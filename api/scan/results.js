// Vercel Serverless Function: GET /api/scan/results
import { normalizeUrl, isValidUrl, auditTarget } from '../_scannerEngine.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const url = req.query?.url || '';
  if (!url || !isValidUrl(url)) {
    return res.status(400).json({ error: 'Valid url required' });
  }

  try {
    const results = await auditTarget(normalizeUrl(url));
    return res.status(200).json(results);
  } catch (err) {
    return res.status(502).json({
      error: `Failed to compile audit results: ${err.message}`,
    });
  }
}
