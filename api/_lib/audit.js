import { FieldValue } from 'firebase-admin/firestore';
import { getFirestoreDb } from './firestore.js';
import { isSuperAdminAuth, verifySession } from './adminAuth.js';

function getSessionCookie(req) {
  const raw = String(req?.headers?.cookie ?? '');
  if (!raw) return '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'admin_session') {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

export function formatClientAuditTarget(data, fallback = '') {
  const name = String(data?.nombre || data?.clientName || data?.name || '').trim();
  const cedula = String(data?.idNumber || data?.cedula || '').trim();
  if (name && cedula) return `${name} (C.I. ${cedula})`;
  if (name) return name;
  if (cedula) return `C.I. ${cedula}`;
  return String(fallback || '').trim();
}

export async function logAuditEvent({
  req = null,
  auth = null,
  action,
  category = 'general',
  target = '',
  details = ''
}) {
  try {
    let resolvedAuth = auth || req?.adminAuth || null;
    if (!resolvedAuth && req) {
      const cookie = getSessionCookie(req);
      if (cookie) {
        const res = await verifySession(cookie);
        if (res.ok) resolvedAuth = res;
      }
    }

    const superAdmin = isSuperAdminAuth(resolvedAuth);
    const rawRole = String(resolvedAuth?.data?.role ?? '').trim().toLowerCase();
    const actorRole = superAdmin ? 'superadmin' : (rawRole || 'admin');
    const actorName = String(
      resolvedAuth?.data?.name ||
      resolvedAuth?.data?.username ||
      resolvedAuth?.data?.email ||
      (superAdmin ? 'Superadmin' : 'Administrador')
    ).trim();
    const actorEmail = String(
      resolvedAuth?.data?.email ||
      resolvedAuth?.data?.username ||
      ''
    ).trim();

    const db = getFirestoreDb();
    await db.collection('audit_logs').add({
      action: String(action || 'Cambio de configuración').trim(),
      category: String(category || 'general').trim(),
      target: String(target || '').trim(),
      details: typeof details === 'string' ? details : JSON.stringify(details || ''),
      actorId: String(resolvedAuth?.adminId || ''),
      actorName,
      actorEmail,
      actorRole,
      timestampMs: Date.now(),
      createdAt: FieldValue.serverTimestamp()
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}
