'use server';

import { getDb, generateId, now } from '@/db';
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  getCurrentUser,
  ensureAdminExists,
} from '@/lib/auth';
import type { Usuario } from '@/types';

function rowToUsuario(row: Record<string, unknown>): Usuario {
  return {
    id: row.id as string,
    nombre: row.nombre as string,
    email: row.email as string,
    rol: row.rol as Usuario['rol'],
    productor_id: (row.productor_id as string | null) ?? undefined,
    activo: Boolean(row.activo),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

export async function login(
  email: string,
  password: string
): Promise<{ ok: true; user: Usuario } | { ok: false; error: string }> {
  await ensureAdminExists();
  const db = await getDb();

  const result = await db.execute({
    sql: 'SELECT * FROM usuarios WHERE email = ? AND activo = 1',
    args: [email.toLowerCase().trim()],
  });

  if (!result.rows[0]) {
    return { ok: false, error: 'Email o contraseña incorrectos.' };
  }

  const row = result.rows[0] as Record<string, unknown>;
  if (!verifyPassword(password, row.password_hash as string)) {
    return { ok: false, error: 'Email o contraseña incorrectos.' };
  }

  const user = rowToUsuario(row);
  await createSession(user.id);
  return { ok: true, user };
}

export async function logout(): Promise<void> {
  await destroySession();
}

export async function getMe(): Promise<Usuario | null> {
  await ensureAdminExists();
  return getCurrentUser();
}

export async function getUsuarios(): Promise<Usuario[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: 'SELECT * FROM usuarios ORDER BY nombre ASC',
    args: [],
  });
  return result.rows.map((row) => rowToUsuario(row as Record<string, unknown>));
}

export async function createUsuario(data: {
  nombre: string;
  email: string;
  password: string;
  rol: Usuario['rol'];
  productor_id?: string;
}): Promise<Usuario> {
  const db = await getDb();
  const id = generateId();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO usuarios (id, nombre, email, password_hash, rol, productor_id, activo, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    args: [
      id,
      data.nombre,
      data.email.toLowerCase().trim(),
      hashPassword(data.password),
      data.rol,
      data.productor_id ?? null,
      timestamp,
      timestamp,
    ],
  });

  const result = await db.execute({ sql: 'SELECT * FROM usuarios WHERE id = ?', args: [id] });
  return rowToUsuario(result.rows[0] as Record<string, unknown>);
}

export async function updateUsuario(
  id: string,
  data: { nombre?: string; email?: string; rol?: Usuario['rol']; productor_id?: string | null; activo?: boolean }
): Promise<void> {
  const db = await getDb();
  const sets: string[] = [];
  const args: (string | number | null)[] = [];

  if (data.nombre !== undefined) { sets.push('nombre = ?'); args.push(data.nombre); }
  if (data.email !== undefined) { sets.push('email = ?'); args.push(data.email.toLowerCase().trim()); }
  if (data.rol !== undefined) { sets.push('rol = ?'); args.push(data.rol); }
  if (data.productor_id !== undefined) { sets.push('productor_id = ?'); args.push(data.productor_id); }
  if (data.activo !== undefined) { sets.push('activo = ?'); args.push(data.activo ? 1 : 0); }

  if (sets.length === 0) return;
  args.push(id);

  await db.execute({
    sql: `UPDATE usuarios SET ${sets.join(', ')} WHERE id = ?`,
    args,
  });
}

export async function resetPassword(id: string, newPassword: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'UPDATE usuarios SET password_hash = ? WHERE id = ?',
    args: [hashPassword(newPassword), id],
  });
}

export async function deleteUsuario(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'UPDATE usuarios SET activo = 0 WHERE id = ?',
    args: [id],
  });
}
