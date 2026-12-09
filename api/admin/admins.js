import { FieldValue } from 'firebase-admin/firestore';
import { getFirestoreDb } from '../_lib/firestore.js';
import { readJsonBody, sendJson } from '../_lib/http.js';
import { ALL_ADMIN_PERMISSIONS, requireSuperAdmin } from '../_lib/adminAuth.js';
import { logAuditEvent } from '../_lib/audit.js';

function sanitizePermissions(raw) {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(ALL_ADMIN_PERMISSIONS);
  const out = [];
  for (const item of raw) {
    const key = String(item ?? '').trim();
    if (key && allowed.has(key) && !out.includes(key)) {
      out.push(key);
    }
  }
  return out;
}

export default async function handler(req, res) {
  if (!(await requireSuperAdmin(req, res))) return;

  const db = getFirestoreDb();

  if (req.method === 'GET') {
    try {
      const snap = await db.collection('admins').get();
      const admins = snap.docs
        .map((doc) => {
          const d = doc.data();
          return {
            id: doc.id,
            name: String(d.name ?? ''),
            email: String(d.email ?? d.username ?? ''),
            permissions: Array.isArray(d.permissions) ? d.permissions : [],
            active: d.active !== false,
            createdAt: d.createdAt?.toDate?.()?.toISOString?.() || d.createdAt || null,
            updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || d.updatedAt || null,
            lastLogin: d.sessionCreatedAt || null
          };
        })
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));

      sendJson(res, 200, { ok: true, admins, availablePermissions: ALL_ADMIN_PERMISSIONS });
      return;
    } catch (err) {
      console.error('Error listing admins:', err);
      sendJson(res, 500, { error: 'Error al obtener administradores.' });
      return;
    }
  }

  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'JSON inválido.' });
    return;
  }

  if (req.method === 'POST') {
    const name = String(body?.name ?? '').trim();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '').trim();
    const permissions = sanitizePermissions(body?.permissions);
    const active = body?.active !== false;

    if (!name || !email || !password) {
      sendJson(res, 400, { error: 'Nombre, correo/usuario y contraseña son requeridos.' });
      return;
    }
    if (password.length < 4) {
      sendJson(res, 400, { error: 'La contraseña debe tener al menos 4 caracteres.' });
      return;
    }

    try {
      const [existingAdmin, existingConfig] = await Promise.all([
        db.collection('admins').where('email', '==', email).limit(1).get(),
        db.collection('config').where('email', '==', email).limit(1).get()
      ]);

      if (!existingAdmin.empty || !existingConfig.empty) {
        sendJson(res, 409, { error: 'Ya existe un administrador con ese correo/usuario.' });
        return;
      }

      const ref = await db.collection('admins').add({
        name,
        email,
        password,
        role: 'admin',
        permissions,
        active,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        sessionId: null,
        sessionCreatedAt: null,
        sessionExpiresAt: null
      });

      await logAuditEvent({
        req,
        action: 'Creó administrador',
        category: 'admins',
        target: `${name} (${email})`,
        details: `Permisos: ${permissions.join(', ') || 'ninguno'}`
      });

      sendJson(res, 201, {
        ok: true,
        admin: {
          id: ref.id,
          name,
          email,
          permissions,
          active
        }
      });
      return;
    } catch (err) {
      console.error('Error creating admin:', err);
      sendJson(res, 500, { error: 'Error al crear administrador.' });
      return;
    }
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const id = String(body?.id ?? '').trim();
    if (!id) {
      sendJson(res, 400, { error: 'ID de administrador requerido.' });
      return;
    }

    try {
      const docRef = db.collection('admins').doc(id);
      const docSnap = await docRef.get();
      if (!docSnap.exists) {
        sendJson(res, 404, { error: 'Administrador no encontrado.' });
        return;
      }

      const updates = {
        updatedAt: FieldValue.serverTimestamp()
      };

      if (body.name !== undefined) {
        const name = String(body.name).trim();
        if (!name) {
          sendJson(res, 400, { error: 'El nombre no puede estar vacío.' });
          return;
        }
        updates.name = name;
      }

      if (body.email !== undefined) {
        const email = String(body.email).trim().toLowerCase();
        if (!email) {
          sendJson(res, 400, { error: 'El correo/usuario no puede estar vacío.' });
          return;
        }
        const [dupAdmin, dupConfig] = await Promise.all([
          db.collection('admins').where('email', '==', email).limit(1).get(),
          db.collection('config').where('email', '==', email).limit(1).get()
        ]);
        const sameDoc = !dupAdmin.empty && dupAdmin.docs[0].id === id;
        if ((!dupAdmin.empty && !sameDoc) || !dupConfig.empty) {
          sendJson(res, 409, { error: 'Ese correo/usuario ya está en uso.' });
          return;
        }
        updates.email = email;
      }

      if (body.password !== undefined && String(body.password).trim() !== '') {
        const password = String(body.password).trim();
        if (password.length < 4) {
          sendJson(res, 400, { error: 'La contraseña debe tener al menos 4 caracteres.' });
          return;
        }
        updates.password = password;
      }

      if (body.permissions !== undefined) {
        updates.permissions = sanitizePermissions(body.permissions);
      }

      if (body.active !== undefined) {
        updates.active = Boolean(body.active);
        if (!updates.active) {
          updates.sessionId = null;
          updates.sessionCreatedAt = null;
          updates.sessionExpiresAt = null;
        }
      }

      await docRef.update(updates);
      const prev = docSnap.data() || {};
      await logAuditEvent({
        req,
        action: 'Actualizó administrador',
        category: 'admins',
        target: `${updates.name || prev.name || ''} (${updates.email || prev.email || id})`,
        details: updates.permissions ? `Permisos: ${updates.permissions.join(', ') || 'ninguno'}` : (updates.active !== undefined ? `Estado: ${updates.active ? 'Activo' : 'Desactivado'}` : 'Credenciales actualizadas')
      });
      sendJson(res, 200, { ok: true });
      return;
    } catch (err) {
      console.error('Error updating admin:', err);
      sendJson(res, 500, { error: 'Error al actualizar administrador.' });
      return;
    }
  }

  if (req.method === 'DELETE') {
    const id = String(body?.id ?? req.query?.id ?? '').trim();
    if (!id) {
      sendJson(res, 400, { error: 'ID de administrador requerido.' });
      return;
    }

    try {
      const targetSnap = await db.collection('admins').doc(id).get();
      const targetData = targetSnap.exists ? targetSnap.data() : {};
      await db.collection('admins').doc(id).delete();
      await logAuditEvent({
        req,
        action: 'Eliminó administrador',
        category: 'admins',
        target: `${targetData?.name || ''} (${targetData?.email || id})`
      });
      sendJson(res, 200, { ok: true });
      return;
    } catch (err) {
      console.error('Error deleting admin:', err);
      sendJson(res, 500, { error: 'Error al eliminar administrador.' });
      return;
    }
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}
