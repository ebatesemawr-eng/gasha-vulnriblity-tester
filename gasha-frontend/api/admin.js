import { getAuth } from 'firebase-admin/auth';
import { FieldValue, adminDb, requireAdmin } from './_adminAuth.js';

const send = (res, status, body) => res.status(status).json(body);
const safe = (value) => value?.toDate ? value.toDate().toISOString() : value || null;

export default async function handler(req, res) {
  try {
    const admin = await requireAdmin(req);
    const db = adminDb();
    const action = String(req.query?.action || 'overview');
    if (action === 'overview') {
      const [authUsers, eventSnap, scanSnap] = await Promise.all([
        getAuth().listUsers(1000),
        db.collection('securityEvents').orderBy('createdAt', 'desc').limit(200).get(),
        db.collectionGroup('scans').limit(1000).get(),
      ]);
      const events = eventSnap.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: safe(doc.data().createdAt) }));
      const scans = scanSnap.docs.map((doc) => doc.data());
      return send(res, 200, {
        admin: { uid: admin.uid, email: admin.email || '' },
        metrics: {
          users: authUsers.users.length,
          scans: scans.length,
          activeScans: scans.filter((scan) => ['Active', 'Running'].includes(scan.status)).length,
          failedScans: scans.filter((scan) => scan.status === 'Failed').length,
          suspiciousActivities: events.filter((event) => event.severity && event.severity !== 'low').length,
          blockedAttempts: events.filter((event) => ['blocked_scan_target', 'unauthorized_scan_attempt'].includes(event.type)).length,
        },
        events: events.slice(0, 100),
      });
    }
    if (action === 'events') {
      const snap = await db.collection('securityEvents').orderBy('createdAt', 'desc').limit(300).get();
      return send(res, 200, { events: snap.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: safe(doc.data().createdAt) })) });
    }
    if (action === 'users') {
      const result = await getAuth().listUsers(1000);
      const users = await Promise.all(result.users.map(async (user) => {
        const [profile, scans] = await Promise.all([
          db.doc(`users/${user.uid}`).get(),
          db.collection(`users/${user.uid}/scans`).orderBy('date', 'desc').limit(50).get(),
        ]);
        return {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || '',
          disabled: user.disabled,
          createdAt: user.metadata.creationTime,
          lastSignIn: user.metadata.lastSignInTime || null,
          profile: profile.exists ? profile.data() : {},
          scans: scans.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
        };
      }));
      return send(res, 200, { users });
    }
    if (action === 'user-action' && req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (!body.uid || !['suspend', 'reactivate'].includes(body.operation)) {
        return send(res, 400, { error: 'Invalid user action.' });
      }
      await getAuth().updateUser(body.uid, { disabled: body.operation === 'suspend' });
      await db.collection('adminActions').add({
        adminUid: admin.uid,
        targetUid: body.uid,
        operation: body.operation,
        createdAt: FieldValue.serverTimestamp(),
      });
      await db.collection('securityEvents').add({
        type: 'admin_account_action',
        severity: 'medium',
        actorUid: admin.uid,
        targetUid: body.uid,
        operation: body.operation,
        createdAt: FieldValue.serverTimestamp(),
      });
      return send(res, 200, { success: true });
    }
    return send(res, 404, { error: 'Admin action not found.' });
  } catch (error) {
    console.error('[GASHA] Admin API failure', {
      action: String(req.query?.action || 'overview'),
      code: error.code || null,
      message: error.message || 'Unknown error',
    });
    return send(res, error.status || 500, { error: error.status ? error.message : 'Admin service unavailable.' });
  }
}
