import { requireUser } from './_adminAuth.js';
import { listVerifiedDomains, sendDomainError } from './_domainVerification.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  try {
    const user = await requireUser(req);
    if (req.method === 'GET') {
      return res.status(200).json({ domains: await listVerifiedDomains(user.uid) });
    }
    return res.status(405).json({ error: 'GET required.' });
  } catch (error) {
    return sendDomainError(res, error);
  }
}
