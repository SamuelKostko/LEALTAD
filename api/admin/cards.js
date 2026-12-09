import { FieldValue } from 'firebase-admin/firestore';
import { getFirestoreDb } from '../_lib/firestore.js';
import { readJsonBody, sendJson } from '../_lib/http.js';
import { requireAdmin, requireStaff, verifySession } from '../_lib/adminAuth.js';

function clampInt(value, { min, max, fallback }) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const i = Math.floor(n);
  if (i < min) return min;
  if (i > max) return max;
  return i;
}

function toIso(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value?.toDate === 'function') {
    try {
      return value.toDate().toISOString();
    } catch {
      return '';
    }
  }
  if (typeof value?.toISOString === 'function') {
    try {
      return value.toISOString();
    } catch {
      return '';
    }
  }
  if (typeof value === 'number') {
    try {
      return new Date(value).toISOString();
    } catch {
      return '';
    }
  }
  return '';
}

function parseCookies(header) {
  const raw = String(header ?? '');
  if (!raw) return {};
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(val);
  }
  return out;
}

async function findClientRefByToken(firestore, token) {
  // Primary: token field (this is the canonical identifier used by /card/<token> and transactions)
  const snap = await firestore.collection('clientes').where('token', '==', token).limit(1).get();
  if (!snap.empty) return snap.docs[0].ref;

  // Fallback: docId equals token (legacy/local)
  const docRef = firestore.collection('clientes').doc(token);
  const doc = await docRef.get();
  if (doc.exists) return docRef;

  return null;
}

async function verifyAdminPassword(req, password) {
  const cookies = parseCookies(req.headers.cookie);
  const auth = await verifySession(cookies['admin_session']);
  if (!auth.ok) return { ok: false, status: 401, error: 'No autorizado.' };

  const adminData = auth.data;
  const adminPassword = String(adminData?.password || '').trim();
  const expectedPassword = adminPassword || String(process.env.ADMIN_PASSWORD || '').trim();

  if (!expectedPassword) return { ok: false, status: 500, error: 'Admin no configurado correctamente.' };
  if (String(password || '').trim() !== expectedPassword) {
    return { ok: false, status: 403, error: 'Clave incorrecta.' };
  }

  return { ok: true };
}

export default async function handler(req, res) {
  // GET requires staff session, PATCH/DELETE require full admin session
  if (req.method === 'GET') {
    if (!(await requireStaff(req, res))) return;
  } else {
    if (!(await requireAdmin(req, res, 'clientes'))) return;
  }

  const firestore = getFirestoreDb();

  if (req.method === 'PATCH') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON body' });
      return;
    }

    const token = String(body?.token ?? '').trim();
    const name = String(body?.name ?? '').trim();
    const cedula = String(body?.cedula ?? '').trim();
    const sede = String(body?.sede ?? '').trim();
    let email = String(body?.email ?? '').trim().toLowerCase();

    if (!token) {
      sendJson(res, 400, { error: 'Token requerido.' });
      return;
    }
    if (!name || name.length > 120) {
      sendJson(res, 400, { error: 'Nombre inválido.' });
      return;
    }
    if (!cedula || cedula.length > 40) {
      sendJson(res, 400, { error: 'Cédula inválida.' });
      return;
    }

    try {
      const ref = await findClientRefByToken(firestore, token);
      if (!ref) {
        sendJson(res, 404, { error: 'Cliente no encontrado.' });
        return;
      }

      const updateData = {
        nombre: name,
        idNumber: cedula,
        cedula,
        sedes: sede,
        updatedAt: FieldValue.serverTimestamp()
      };

      if (email) {
        updateData.email = email;
      }

      await ref.set(updateData, { merge: true });

      // Actualizar el correo en la colección 'cards' también si fue proporcionado
      if (email) {
        await firestore.collection('cards').doc(token).set({ email }, { merge: true });
      }

      sendJson(res, 200, { ok: true });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err?.message ?? String(err) });
    }
    return;
  }

  if (req.method === 'DELETE') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON body' });
      return;
    }

    const token = String(body?.token ?? '').trim();
    const password = String(body?.password ?? '').trim();
    const deleteTransactions = body?.deleteTransactions === true;

    if (!token) {
      sendJson(res, 400, { error: 'Token requerido.' });
      return;
    }
    if (!password) {
      sendJson(res, 400, { error: 'Se requiere la clave de administrador para confirmar.' });
      return;
    }

    const pw = await verifyAdminPassword(req, password);
    if (!pw.ok) {
      sendJson(res, pw.status, { ok: false, error: pw.error });
      return;
    }

    try {
      const ref = await findClientRefByToken(firestore, token);
      if (!ref) {
        sendJson(res, 404, { error: 'Cliente no encontrado.' });
        return;
      }

      await ref.delete();

      if (deleteTransactions) {
        const txSnap = await firestore.collection('transactions').where('token', '==', token).get();
        let batch = firestore.batch();
        let count = 0;

        for (const d of txSnap.docs) {
          batch.delete(d.ref);
          count += 1;
          if (count >= 450) {
            await batch.commit();
            batch = firestore.batch();
            count = 0;
          }
        }
        if (count > 0) await batch.commit();
      }

      sendJson(res, 200, { ok: true });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err?.message ?? String(err) });
    }
    return;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const url = new URL(req.url, 'http://localhost');
  const limit = clampInt(url.searchParams.get('limit'), { min: 1, max: 5000, fallback: 50 });
  const search = String(url.searchParams.get('q') ?? '').trim().toLowerCase();

  try {
    const cookies = parseCookies(req.headers.cookie);
    const auth = await verifySession(cookies['admin_session']);
    const isMerchant = String(auth.data?.role ?? '').trim().toLowerCase() === 'merchant';
    const merchantId = String(auth.adminId ?? '').trim();

    let query = firestore.collection('clientes');
    let snap;

    if (!search) {
      // Estado normal: cargar los clientes con más puntos
      try {
        snap = await query.orderBy('totalPoints', 'desc').limit(limit).get();
      } catch (e) {
        // Fallback en caso de que no exista índice o consulta por defecto
        snap = await query.limit(limit).get();
      }
    } else {
      // Estado de búsqueda
      const isNumeric = /^\d+$/.test(search);
      if (isNumeric) {
        // Optimización: si es solo números, intentar buscar la cédula directa primero
        const exactSnap = await query.where('idNumber', '==', search).limit(limit).get();
        if (!exactSnap.empty) {
          snap = exactSnap;
        } else {
          snap = await query.limit(2000).get();
        }
      } else {
        // Fetch a large set for memory filtering
        snap = await query.limit(2000).get();
      }
    }
    let cards = snap.docs.map((d) => {
      const data = d.data() || {};
      let balance = 0;
      if (isMerchant && merchantId) {
        const balances = data.merchantBalances || {};
        balance = Number(balances[merchantId]) || 0;
      } else {
        balance = Number.isFinite(Number(data.totalPoints)) ? Number(data.totalPoints) : 0;
      }
      return {
        token: String(data.token || d.id),
        name: String(data.nombre || data.name || ''),
        email: String(data.email || d.id),
        cedula: String(data.idNumber || data.cedula || ''),
        balance: balance,
        sedes: String(data.sedes || data.sede || 'Sin sede'),
        updatedAt: toIso(data.updatedAt),
        lastOpenedAt: toIso(data.lastOpenedAt)
      };
    });

    if (search) {
      cards = cards.filter(c => 
        c.name.toLowerCase().includes(search) || 
        c.cedula.toLowerCase().includes(search) || 
        c.token.toLowerCase().includes(search) ||
        c.email.toLowerCase().includes(search)
      );
    } else {
      // Ordenar por balance de puntos descendente
      cards.sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0));
    }

    sendJson(res, 200, { ok: true, cards: cards.slice(0, limit) });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err?.message ?? String(err) });
  }
}
