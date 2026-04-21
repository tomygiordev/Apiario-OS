import { scryptSync, randomBytes, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { getDb, generateId } from '@/db';
import type { Usuario } from '@/types';

const SESSION_COOKIE = 'apiario_session';
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// ─── Password hashing ───

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  const hashBuffer = Buffer.from(hash, 'hex');
  const derivedKey = scryptSync(password, salt, 64);
  return timingSafeEqual(hashBuffer, derivedKey);
}

// ─── Session management ───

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

export async function createSession(usuario_id: string): Promise<string> {
  const db = await getDb();
  const token = randomBytes(32).toString('hex');
  const expires_at = new Date(Date.now() + SESSION_DURATION_MS).toISOString();

  await db.execute({
    sql: 'INSERT INTO sesiones (id, usuario_id, expires_at) VALUES (?, ?, ?)',
    args: [token, usuario_id, expires_at],
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION_MS / 1000,
  });

  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.execute({ sql: 'DELETE FROM sesiones WHERE id = ?', args: [token] });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<Usuario | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT u.* FROM usuarios u
          INNER JOIN sesiones s ON s.usuario_id = u.id
          WHERE s.id = ? AND s.expires_at > ? AND u.activo = 1`,
    args: [token, new Date().toISOString()],
  });

  if (!result.rows[0]) return null;
  return rowToUsuario(result.rows[0] as Record<string, unknown>);
}

export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

// ─── Seed admin user ───

export async function ensureAdminExists(): Promise<void> {
  const db = await getDb();
  const result = await db.execute({
    sql: "SELECT id FROM usuarios WHERE rol = 'admin' LIMIT 1",
    args: [],
  });

  if (result.rows.length === 0) {
    await db.execute({
      sql: `INSERT INTO usuarios (id, nombre, email, password_hash, rol, activo)
            VALUES (?, ?, ?, ?, 'admin', 1)`,
      args: [generateId(), 'Administrador', 'admin@apiario.local', hashPassword('admin123')],
    });
  }
}
