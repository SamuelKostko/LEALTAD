import { getFirestoreDb } from '../_lib/firestore.js';
import { requireSuperAdmin } from '../_lib/adminAuth.js';
import { sendJson } from '../_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  if (!(await requireSuperAdmin(req, res))) return;

  try {
    const db = getFirestoreDb();
    const url = new URL(req.url, 'http://localhost');
    const limitParam = Math.min(Math.max(Number(url.searchParams.get('limit') || 200), 10), 500);
    const fromParam = String(url.searchParams.get('from') || '').trim();
    const toParam = String(url.searchParams.get('to') || '').trim();

    let query = db.collection('audit_logs');
    if (fromParam && /^\d{4}-\d{2}-\d{2}$/.test(fromParam)) {
      const fromMs = new Date(`${fromParam}T00:00:00`).getTime();
      if (Number.isFinite(fromMs)) query = query.where('timestampMs', '>=', fromMs);
    }
    if (toParam && /^\d{4}-\d{2}-\d{2}$/.test(toParam)) {
      const toMs = new Date(`${toParam}T23:59:59.999`).getTime();
      if (Number.isFinite(toMs)) query = query.where('timestampMs', '<=', toMs);
    }

    const snap = await query
      .orderBy('timestampMs', 'desc')
      .limit(limitParam)
      .get();

    const logs = snap.docs.map((doc) => {
      const d = doc.data() || {};
      const ts = Number(d.timestampMs || 0) || (d.createdAt?.toMillis?.() ?? 0);
      return {
        id: doc.id,
        action: String(d.action || ''),
        category: String(d.category || 'general'),
        target: String(d.target || ''),
        details: String(d.details || ''),
        actorName: String(d.actorName || ''),
        actorEmail: String(d.actorEmail || ''),
        actorRole: String(d.actorRole || 'admin'),
        timestampMs: ts
      };
    });

    sendJson(res, 200, { ok: true, logs });
  } catch (err) {
    console.error('Error fetching audit logs:', err);
    sendJson(res, 500, { error: 'Error al obtener registros de auditoría.' });
  }
}
