import { FieldValue, adminDb, requireUser } from '../_adminAuth.js';

const send = (res, status, body) => res.status(status).json(body);
const text = (value, max = 800) => String(value || '').slice(0, max);
const count = (value) => Math.max(0, Math.min(100000, Number.isFinite(Number(value)) ? Number(value) : 0));

export default async function handler(req, res) {
  try {
    const user = await requireUser(req);
    const db = adminDb();

    if (req.method === 'GET') {
      const snap = await db.collection(`users/${user.uid}/scans`).orderBy('date', 'desc').limit(50).get();
      return send(res, 200, { scans: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query?.id || '');
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return send(res, 400, { error: 'Invalid scan id.' });
      await db.doc(`users/${user.uid}/scans/${id}`).delete();
      return send(res, 200, { success: true });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'GET, POST, or DELETE required.' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const scans = Array.isArray(body.scans) ? body.scans.slice(0, 50) : [body.scan || body];
    if (!scans.length) return send(res, 400, { error: 'At least one scan record is required.' });

    const batch = db.batch();
    for (const item of scans) {
      const id = String(item?.id || '');
      let target;
      try { target = new URL(String(item?.url || '')); } catch { return send(res, 400, { error: 'A valid scan URL is required.' }); }
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !['http:', 'https:'].includes(target.protocol)) {
        return send(res, 400, { error: 'Invalid scan record.' });
      }

      const rawSummary = item.summary && typeof item.summary === 'object' ? item.summary : {};
      const summary = {
        High: count(rawSummary.High),
        Medium: count(rawSummary.Medium),
        Low: count(rawSummary.Low),
        Informational: count(rawSummary.Informational),
      };
      const alerts = Array.isArray(item.alerts) ? item.alerts.slice(0, 100).map((alert) => ({
        name: text(alert?.name, 200),
        risk: text(alert?.risk || 'Informational', 40),
        count: count(alert?.count),
        urls: Array.isArray(alert?.urls) ? alert.urls.slice(0, 5).map((url) => text(url, 500)) : [],
        description: text(alert?.description),
        impact: text(alert?.impact),
        solution: text(alert?.solution),
        evidence: text(alert?.evidence),
        reference: text(alert?.reference, 500),
      })) : [];
      const parsedDate = Date.parse(item.date);
      batch.set(db.doc(`users/${user.uid}/scans/${id}`), {
        id,
        uid: user.uid,
        url: target.href,
        domain: target.host,
        date: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : new Date().toISOString(),
        status: 'Completed',
        summary,
        alerts,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();
    return send(res, 200, { success: true, saved: scans.length });
  } catch (error) {
    console.error('[GASHA] Could not persist scan history:', error.code || error.message);
    if (error instanceof SyntaxError) return send(res, 400, { error: 'Invalid JSON request body.' });
    return send(res, error.status || 500, { error: error.status ? error.message : 'Could not save scan history.' });
  }
}
