// Vercel Serverless Function: GET /api/scan/status
import { decodeSession, auditTarget } from '../_scannerEngine.js';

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

  const { spiderId, scanId } = req.query || {};

  let phase = 'spider';
  let progress = 0;
  let targetUrl = '';

  if (scanId) {
    const session = decodeSession(scanId);
    if (session) {
      targetUrl = session.url;
      const elapsed = Date.now() - session.timestamp;
      // Active scan reaches 100% in ~12 seconds
      progress = Math.min(100, Math.floor((elapsed / 12000) * 100));
      phase = progress >= 100 ? 'done' : 'active';
    } else {
      progress = 100;
      phase = 'done';
    }
  } else if (spiderId) {
    const session = decodeSession(spiderId);
    if (session) {
      targetUrl = session.url;
      const elapsed = Date.now() - session.timestamp;
      // Spider reaches 100% in ~6 seconds
      progress = Math.min(100, Math.floor((elapsed / 6000) * 100));
      phase = progress >= 100 ? 'spider_done' : 'spider';
    } else {
      progress = 100;
      phase = 'spider_done';
    }
  }

  let liveSummary = { High: 0, Medium: 0, Low: 0, Informational: 0 };
  if (targetUrl) {
    try {
      const results = await auditTarget(targetUrl);
      if (results && results.summary) {
        liveSummary = results.summary;
      }
    } catch (e) {}
  }

  return res.status(200).json({
    phase,
    progress,
    alertsSummary: liveSummary,
  });
}
