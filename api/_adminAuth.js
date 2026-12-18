import fs from 'node:fs';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

function adminApp() {
  if (getApps().length) return getApps()[0];
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    || (process.env.FIREBASE_SERVICE_ACCOUNT_JSON_FILE
      ? fs.readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_JSON_FILE, 'utf8')
      : '');
  if (!raw) throw new Error('Server Firebase admin credentials are not configured.');
  const serviceAccount = JSON.parse(raw);
  return initializeApp({ credential: cert(serviceAccount) });
}

export function adminDb() { return getFirestore(adminApp()); }

export async function requireUser(req) {
  const header = String(req.headers?.authorization || '');
  if (!header.startsWith('Bearer ')) { const e = new Error('Authentication required'); e.status = 401; throw e; }
  return getAuth(adminApp()).verifyIdToken(header.slice(7));
}

export async function requireAdmin(req) {
  const token = await requireUser(req);
  if (token.admin !== true) { const e = new Error('Administrator permission required'); e.status = 403; throw e; }
  return token;
}

export async function writeSecurityEvent(data) {
  try {
    await adminDb().collection('securityEvents').add({
      ...data,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (error) {
    console.error('[GASHA] Could not persist security event:', error.message);
  }
}

export { FieldValue };
