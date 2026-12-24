import { requireUser } from './_adminAuth.js';
import {
  createDomainChallenge,
  listVerifiedDomains,
  sendDomainError,
  verifyDomainChallenge,
} from './_domainVerification.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  try {
    const user = await requireUser(req);
    if (req.method === 'GET') {
      return res.status(200).json({ domains: await listVerifiedDomains(user.uid) });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (body.action === 'challenge') {
        return res.status(200).json(await createDomainChallenge(user.uid, body.domain));
      }
      if (body.action === 'verify') {
        const hostname = await verifyDomainChallenge(user.uid, body.domain, body.method || 'http');
        return res.status(200).json({ success: true, hostname });
      }
      return res.status(400).json({ error: 'Choose a domain verification action.' });
    }
    return res.status(405).json({ error: 'GET or POST required.' });
  } catch (error) {
    return sendDomainError(res, error);
  }
}
