import { getFirestoreDb } from '../_lib/firestore.js';
import { requireSuperAdmin } from '../_lib/adminAuth.js';
import { sendJson } from '../_lib/http.js';
import { formatClientAuditTarget } from '../_lib/audit.js';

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
    const fromMsParam = Number(url.searchParams.get('fromMs') || '');
    const toMsParam = Number(url.searchParams.get('toMs') || '');

    let query = db.collection('audit_logs');
    if (Number.isFinite(fromMsParam) && fromMsParam > 0) {
      query = query.where('timestampMs', '>=', fromMsParam);
    } else if (fromParam && /^\d{4}-\d{2}-\d{2}$/.test(fromParam)) {
      const fromMs = new Date(`${fromParam}T00:00:00-04:00`).getTime();
      if (Number.isFinite(fromMs)) query = query.where('timestampMs', '>=', fromMs);
    }
    if (Number.isFinite(toMsParam) && toMsParam > 0) {
      query = query.where('timestampMs', '<=', toMsParam);
    } else if (toParam && /^\d{4}-\d{2}-\d{2}$/.test(toParam)) {
      const toMs = new Date(`${toParam}T23:59:59.999-04:00`).getTime();
      if (Number.isFinite(toMs)) query = query.where('timestampMs', '<=', toMs);
    }

    const snap = await query
      .orderBy('timestampMs', 'desc')
      .limit(limitParam)
      .get();

    const rawLogs = snap.docs.map((doc) => {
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

    const tokenPattern = /^[a-f0-9]{16,}$/i;
    const tokensToResolve = new Set();
    for (const log of rawLogs) {
      if ((log.category === 'puntos' || log.category === 'pendientes') && tokenPattern.test(log.target)) {
        tokensToResolve.add(log.target);
      }
    }

    const tokenLabels = new Map();
    if (tokensToResolve.size > 0) {
      await Promise.all(Array.from(tokensToResolve).map(async (tok) => {
        try {
          let cDoc = await db.collection('clientes').doc(tok).get();
          if (!cDoc.exists) {
            const cSnap = await db.collection('clientes').where('token', '==', tok).limit(1).get();
            if (!cSnap.empty) cDoc = cSnap.docs[0];
          }
          if (cDoc.exists) {
            const label = formatClientAuditTarget(cDoc.data(), '');
            if (label) tokenLabels.set(tok, label);
          }
        } catch (err) {
          console.error('Error resolving audit target client:', tok, err);
        }
      }));
    }

    const logs = rawLogs.map((log) => (
      tokenLabels.has(log.target)
        ? { ...log, target: tokenLabels.get(log.target) }
        : log
    ));

    sendJson(res, 200, { ok: true, logs });
  } catch (err) {
    console.error('Error fetching audit logs:', err);
    sendJson(res, 500, { error: 'Error al obtener registros de auditoría.' });
  }
}
