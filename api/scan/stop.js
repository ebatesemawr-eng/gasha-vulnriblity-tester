// Vercel Serverless Function: POST /api/scan/stop
import { writeSecurityEvent } from '../_adminAuth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  await writeSecurityEvent({ type: 'scan_stopped', severity: 'medium', actorUid: req.user?.uid || null });
  return res.status(200).json({ success: true, stopped: true });
}
