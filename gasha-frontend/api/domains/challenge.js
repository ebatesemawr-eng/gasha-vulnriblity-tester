import { requireUser } from '../_adminAuth.js';
import { createDomainChallenge, sendDomainError } from '../_domainVerification.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST required.' });
  try {
    const user = await requireUser(req);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const challenge = await createDomainChallenge(user.uid, body.domain);
    return res.status(200).json(challenge);
  } catch (error) {
    if (error instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON request body.' });
    return sendDomainError(res, error);
  }
}
