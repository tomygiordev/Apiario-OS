'use server';

import { getDb, generateId, now } from '@/db';
import type { SalaExtraccion } from '@/types';

function rowToSala(row: Record<string, unknown>): SalaExtraccion {
  return {
    id: row.id as string,
    nombre: row.nombre as string,
    cuit: row.cuit as string,
    direccion: (row.direccion as string | null) ?? undefined,
    capacidad_diaria_tambores: Number(row.capacidad_diaria_tambores),
    precio_por_kilo: Number(row.precio_por_kilo),
    comision_porcentaje: Number(row.comision_porcentaje),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

export async function getSala(id: string): Promise<SalaExtraccion | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: 'SELECT * FROM salas_extraccion WHERE id = ?',
    args: [id],
  });
  return result.rows[0] ? rowToSala(result.rows[0] as Record<string, unknown>) : null;
}

export async function upsertSala(data: {
  id: string;
  nombre: string;
  cuit: string;
  direccion?: string;
  capacidad_diaria_tambores: number;
  precio_por_kilo: number;
  comision_porcentaje: number;
}): Promise<SalaExtraccion> {
  const db = await getDb();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO salas_extraccion
            (id, nombre, cuit, direccion, capacidad_diaria_tambores, precio_por_kilo, comision_porcentaje, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            nombre                    = excluded.nombre,
            cuit                      = excluded.cuit,
            direccion                 = excluded.direccion,
            capacidad_diaria_tambores = excluded.capacidad_diaria_tambores,
            precio_por_kilo           = excluded.precio_por_kilo,
            comision_porcentaje       = excluded.comision_porcentaje,
            updated_at                = excluded.updated_at`,
    args: [
      data.id,
      data.nombre,
      data.cuit,
      data.direccion ?? null,
      data.capacidad_diaria_tambores,
      data.precio_por_kilo,
      data.comision_porcentaje,
      timestamp,
      timestamp,
    ],
  });

  const result = await db.execute({
    sql: 'SELECT * FROM salas_extraccion WHERE id = ?',
    args: [data.id],
  });

  return rowToSala(result.rows[0] as Record<string, unknown>);
}
