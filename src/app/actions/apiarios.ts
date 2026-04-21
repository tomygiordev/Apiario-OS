'use server';

import { getDb, generateId, now } from '@/db';
import type { Apiario } from '@/types';

function rowToApiario(row: Record<string, unknown>): Apiario & { productor_nombre?: string } {
  return {
    id: row.id as string,
    productor_id: row.productor_id as string,
    nombre: row.nombre as string,
    ubicacion: (row.ubicacion as string | null) ?? undefined,
    cantidad_colmenas: Number(row.cantidad_colmenas),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    productor_nombre: (row.productor_nombre as string | null) ?? undefined,
  };
}

export async function getApiarios(productor_id?: string): Promise<(Apiario & { productor_nombre?: string })[]> {
  const db = await getDb();

  const conditions: string[] = [];
  const args: string[] = [];

  if (productor_id) {
    conditions.push('a.productor_id = ?');
    args.push(productor_id);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await db.execute({
    sql: `SELECT a.*, p.nombre AS productor_nombre
          FROM apiarios a
          LEFT JOIN productores p ON p.id = a.productor_id
          ${where}
          ORDER BY p.nombre ASC, a.nombre ASC`,
    args,
  });

  return result.rows.map((row) => rowToApiario(row as Record<string, unknown>));
}

export async function getApiario(id: string): Promise<Apiario | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: 'SELECT * FROM apiarios WHERE id = ?',
    args: [id],
  });
  return result.rows[0] ? rowToApiario(result.rows[0] as Record<string, unknown>) : null;
}

export async function createApiario(data: {
  productor_id: string;
  nombre: string;
  ubicacion?: string;
  cantidad_colmenas: number;
}): Promise<Apiario> {
  const db = await getDb();
  const id = generateId();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO apiarios (id, productor_id, nombre, ubicacion, cantidad_colmenas, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      data.productor_id,
      data.nombre,
      data.ubicacion ?? null,
      data.cantidad_colmenas,
      timestamp,
      timestamp,
    ],
  });

  const result = await db.execute({
    sql: 'SELECT * FROM apiarios WHERE id = ?',
    args: [id],
  });

  return rowToApiario(result.rows[0] as Record<string, unknown>);
}

export async function updateApiario(
  id: string,
  data: Partial<{
    nombre: string;
    ubicacion: string;
    cantidad_colmenas: number;
  }>
): Promise<void> {
  const db = await getDb();
  const timestamp = now();

  const fields: string[] = [];
  const args: unknown[] = [];

  if (data.nombre !== undefined) { fields.push('nombre = ?'); args.push(data.nombre); }
  if (data.ubicacion !== undefined) { fields.push('ubicacion = ?'); args.push(data.ubicacion || null); }
  if (data.cantidad_colmenas !== undefined) { fields.push('cantidad_colmenas = ?'); args.push(data.cantidad_colmenas); }

  if (fields.length === 0) return;

  fields.push('updated_at = ?');
  args.push(timestamp);
  args.push(id);

  await db.execute({
    sql: `UPDATE apiarios SET ${fields.join(', ')} WHERE id = ?`,
    args: args as import('@libsql/client').InValue[],
  });
}

export async function deleteApiario(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'DELETE FROM apiarios WHERE id = ?',
    args: [id],
  });
}
