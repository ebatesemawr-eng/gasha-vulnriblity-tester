
import { normalizeUrl, isValidUrl, encodeSession, auditTarget } from '../_scannerEngine.js';
import { inspectScanRequest, abuseResponse } from '../_abuseGuard.js';
import { writeSecurityEvent } from '../_adminAuth.js';
import { requireVerifiedTarget, sendDomainError } from '../_domainVerification.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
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
  let user;
  try {
    user = await requireVerifiedTarget(req, normUrl);
  } catch (error) {
    return sendDomainError(res, error);
  }
  if (abuseResponse(res, inspectScanRequest(req, normUrl, 'active'))) return;
  await writeSecurityEvent({ type: 'scan_started', severity: 'medium', actorUid: user.uid, action: 'active', targetHost: new URL(normUrl).hostname });


  auditTarget(normUrl).catch(() => {});

  const scanId = encodeSession(normUrl, 'active');

  return res.status(200).json({
    phase: 'active',
    scanId,
  });
}
