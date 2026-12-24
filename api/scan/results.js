
import { normalizeUrl, isValidUrl, auditTarget } from '../_scannerEngine.js';
import { inspectScanRequest, abuseResponse } from '../_abuseGuard.js';
import { writeSecurityEvent } from '../_adminAuth.js';
import { requireVerifiedTarget, sendDomainError } from '../_domainVerification.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const url = req.query?.url || '';
  if (!url || !isValidUrl(url)) {
    return res.status(400).json({ error: 'Valid url required' });
  }
  let user;
  const normUrl = normalizeUrl(url);
  try {
    user = await requireVerifiedTarget(req, normUrl);
  } catch (error) {
    return sendDomainError(res, error);
  }
  if (abuseResponse(res, inspectScanRequest(req, normUrl, 'results'))) return;

  try {
    const results = await auditTarget(normUrl);
    await writeSecurityEvent({ type: 'scan_completed', severity: 'low', actorUid: user.uid, targetHost: new URL(normUrl).hostname, findings: results.alerts?.length || 0 });
    return res.status(200).json(results);
  } catch (err) {
    await writeSecurityEvent({ type: 'scan_failed', severity: 'medium', actorUid: user.uid, targetHost: targetHostSafe(url), error: 'audit_failed' });
    return res.status(502).json({
      error: `Failed to compile audit results: ${err.message}`,
    });
  }
}

function targetHostSafe(value) { try { return new URL(normalizeUrl(value)).hostname; } catch { return ''; } }
