
import { requireUser, writeSecurityEvent } from '../_adminAuth.js';
import { sendDomainError } from '../_domainVerification.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    const user = await requireUser(req);
    await writeSecurityEvent({ type: 'scan_stopped', severity: 'medium', actorUid: user.uid });
  } catch (error) {
    return sendDomainError(res, error);
  }
  return res.status(200).json({ success: true, stopped: true });
}
