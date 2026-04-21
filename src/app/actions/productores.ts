'use server';

import { getDb, generateId, now } from '@/db';
import type { Productor } from '@/types';

function rowToProductor(row: Record<string, unknown>): Productor {
  return {
    id: row.id as string,
    nombre: row.nombre as string,
    cuit: row.cuit as string,
    renapa: (row.renapa as string | null) ?? undefined,
    email: (row.email as string | null) ?? undefined,
    telefono: (row.telefono as string | null) ?? undefined,
    direccion: (row.direccion as string | null) ?? undefined,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

export async function getProductores(): Promise<Productor[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: 'SELECT * FROM productores ORDER BY nombre ASC',
    args: [],
  });
  return result.rows.map((row) => rowToProductor(row as Record<string, unknown>));
}

export async function getProductor(id: string): Promise<Productor | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: 'SELECT * FROM productores WHERE id = ?',
    args: [id],
  });
  return result.rows[0] ? rowToProductor(result.rows[0] as Record<string, unknown>) : null;
}

export async function createProductor(data: {
  nombre: string;
  cuit: string;
  renapa?: string;
  email?: string;
  telefono?: string;
  direccion?: string;
}): Promise<Productor> {
  const db = await getDb();
  const id = generateId();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO productores (id, nombre, cuit, renapa, email, telefono, direccion, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      data.nombre,
      data.cuit,
      data.renapa ?? null,
      data.email ?? null,
      data.telefono ?? null,
      data.direccion ?? null,
      timestamp,
      timestamp,
    ],
  });

  const result = await db.execute({
    sql: 'SELECT * FROM productores WHERE id = ?',
    args: [id],
  });

  return rowToProductor(result.rows[0] as Record<string, unknown>);
}

export async function updateProductor(
  id: string,
  data: Partial<{
    nombre: string;
    cuit: string;
    renapa: string;
    email: string;
    telefono: string;
    direccion: string;
  }>
): Promise<void> {
  const db = await getDb();
  const timestamp = now();

  const fields: string[] = [];
  const args: unknown[] = [];

  if (data.nombre !== undefined) { fields.push('nombre = ?'); args.push(data.nombre); }
  if (data.cuit !== undefined) { fields.push('cuit = ?'); args.push(data.cuit); }
  if (data.renapa !== undefined) { fields.push('renapa = ?'); args.push(data.renapa || null); }
  if (data.email !== undefined) { fields.push('email = ?'); args.push(data.email || null); }
  if (data.telefono !== undefined) { fields.push('telefono = ?'); args.push(data.telefono || null); }
  if (data.direccion !== undefined) { fields.push('direccion = ?'); args.push(data.direccion || null); }

  if (fields.length === 0) return;

  fields.push('updated_at = ?');
  args.push(timestamp);
  args.push(id);

  await db.execute({
    sql: `UPDATE productores SET ${fields.join(', ')} WHERE id = ?`,
    args: args as import('@libsql/client').InValue[],
  });
}

export async function deleteProductor(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'DELETE FROM productores WHERE id = ?',
    args: [id],
  });
}
