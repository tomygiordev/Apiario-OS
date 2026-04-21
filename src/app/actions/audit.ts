'use server';

import { getDb, generateId } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import type { AuditLogEntry } from '@/types';

export async function registrarAudit(params: {
  accion: string;
  entidad: string;
  entidad_id?: string;
  datos_anteriores?: unknown;
  datos_nuevos?: unknown;
}): Promise<void> {
  const db = await getDb();
  const user = await getCurrentUser();

  await db.execute({
    sql: `INSERT INTO audit_log (id, usuario_id, usuario_nombre, accion, entidad, entidad_id, datos_anteriores, datos_nuevos)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      generateId(),
      user?.id ?? null,
      user?.nombre ?? 'Sistema',
      params.accion,
      params.entidad,
      params.entidad_id ?? null,
      params.datos_anteriores ? JSON.stringify(params.datos_anteriores) : null,
      params.datos_nuevos ? JSON.stringify(params.datos_nuevos) : null,
    ],
  });
}

function rowToAuditEntry(row: Record<string, unknown>): AuditLogEntry {
  return {
    id: row.id as string,
    usuario_id: (row.usuario_id as string | null) ?? undefined,
    usuario_nombre: (row.usuario_nombre as string | null) ?? undefined,
    accion: row.accion as string,
    entidad: row.entidad as string,
    entidad_id: (row.entidad_id as string | null) ?? undefined,
    datos_anteriores: (row.datos_anteriores as string | null) ?? undefined,
    datos_nuevos: (row.datos_nuevos as string | null) ?? undefined,
    created_at: row.created_at as string,
  };
}

export async function getAuditLog(filtros?: {
  entidad?: string;
  usuario_id?: string;
  limit?: number;
  offset?: number;
}): Promise<{ entries: AuditLogEntry[]; total: number }> {
  const db = await getDb();
  const conditions: string[] = [];
  const args: (string | number)[] = [];

  if (filtros?.entidad) {
    conditions.push('entidad = ?');
    args.push(filtros.entidad);
  }
  if (filtros?.usuario_id) {
    conditions.push('usuario_id = ?');
    args.push(filtros.usuario_id);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = filtros?.limit ?? 50;
  const offset = filtros?.offset ?? 0;

  const [countResult, result] = await Promise.all([
    db.execute({ sql: `SELECT COUNT(*) AS total FROM audit_log ${where}`, args }),
    db.execute({
      sql: `SELECT * FROM audit_log ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      args: [...args, limit, offset],
    }),
  ]);

  return {
    entries: result.rows.map((row) => rowToAuditEntry(row as Record<string, unknown>)),
    total: Number(countResult.rows[0]?.total ?? 0),
  };
}
