'use server';

import { getDb, generateId, now } from '@/db';
import { registrarAudit } from './audit';
import type { PrecioMiel } from '@/types';

function rowToPrecio(row: Record<string, unknown>): PrecioMiel {
  return {
    id: row.id as string,
    sala_id: row.sala_id as string,
    tipo_miel: (row.tipo_miel as string | null) ?? undefined,
    productor_id: (row.productor_id as string | null) ?? undefined,
    precio_por_kilo: Number(row.precio_por_kilo),
    vigente_desde: row.vigente_desde as string,
    vigente_hasta: (row.vigente_hasta as string | null) ?? undefined,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    productor: row.productor_nombre
      ? { id: row.productor_id as string, nombre: row.productor_nombre as string, cuit: row.productor_cuit as string, created_at: '', updated_at: '' }
      : undefined,
  };
}

export async function getPrecios(sala_id: string): Promise<PrecioMiel[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT pm.*, p.nombre AS productor_nombre, p.cuit AS productor_cuit
          FROM precios_miel pm
          LEFT JOIN productores p ON p.id = pm.productor_id
          WHERE pm.sala_id = ?
          ORDER BY pm.tipo_miel ASC, pm.vigente_desde DESC`,
    args: [sala_id],
  });
  return result.rows.map((row) => rowToPrecio(row as Record<string, unknown>));
}

export async function createPrecio(data: {
  sala_id: string;
  tipo_miel?: string;
  productor_id?: string;
  precio_por_kilo: number;
  vigente_desde: string;
  vigente_hasta?: string;
}): Promise<PrecioMiel> {
  const db = await getDb();
  const id = generateId();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO precios_miel (id, sala_id, tipo_miel, productor_id, precio_por_kilo, vigente_desde, vigente_hasta, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id, data.sala_id,
      data.tipo_miel ?? null,
      data.productor_id ?? null,
      data.precio_por_kilo,
      data.vigente_desde,
      data.vigente_hasta ?? null,
      timestamp, timestamp,
    ],
  });

  await registrarAudit({ accion: 'crear', entidad: 'precio_miel', entidad_id: id, datos_nuevos: data });

  const result = await db.execute({ sql: 'SELECT * FROM precios_miel WHERE id = ?', args: [id] });
  return rowToPrecio(result.rows[0] as Record<string, unknown>);
}

export async function updatePrecio(id: string, data: {
  precio_por_kilo?: number;
  vigente_hasta?: string;
}): Promise<void> {
  const db = await getDb();
  const sets: string[] = [];
  const args: (string | number | null)[] = [];

  if (data.precio_por_kilo !== undefined) { sets.push('precio_por_kilo = ?'); args.push(data.precio_por_kilo); }
  if (data.vigente_hasta !== undefined) { sets.push('vigente_hasta = ?'); args.push(data.vigente_hasta); }

  if (sets.length === 0) return;
  args.push(id);

  await db.execute({ sql: `UPDATE precios_miel SET ${sets.join(', ')} WHERE id = ?`, args });
  await registrarAudit({ accion: 'actualizar', entidad: 'precio_miel', entidad_id: id, datos_nuevos: data });
}

export async function deletePrecio(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: 'DELETE FROM precios_miel WHERE id = ?', args: [id] });
  await registrarAudit({ accion: 'eliminar', entidad: 'precio_miel', entidad_id: id });
}

export async function resolverPrecio(params: {
  sala_id: string;
  tipo_miel?: string;
  productor_id?: string;
  fecha?: string;
}): Promise<number | null> {
  const db = await getDb();
  const fecha = params.fecha ?? new Date().toISOString().split('T')[0];

  // Priority: specific productor+tipo > specific productor > specific tipo > default sala
  const queries = [
    // 1. Productor + tipo_miel specific
    ...(params.productor_id && params.tipo_miel ? [{
      sql: `SELECT precio_por_kilo FROM precios_miel
            WHERE sala_id = ? AND productor_id = ? AND tipo_miel = ?
              AND vigente_desde <= ? AND (vigente_hasta IS NULL OR vigente_hasta >= ?)
            ORDER BY vigente_desde DESC LIMIT 1`,
      args: [params.sala_id, params.productor_id, params.tipo_miel, fecha, fecha],
    }] : []),
    // 2. Productor specific (any tipo)
    ...(params.productor_id ? [{
      sql: `SELECT precio_por_kilo FROM precios_miel
            WHERE sala_id = ? AND productor_id = ? AND tipo_miel IS NULL
              AND vigente_desde <= ? AND (vigente_hasta IS NULL OR vigente_hasta >= ?)
            ORDER BY vigente_desde DESC LIMIT 1`,
      args: [params.sala_id, params.productor_id, fecha, fecha],
    }] : []),
    // 3. Tipo_miel specific (any productor)
    ...(params.tipo_miel ? [{
      sql: `SELECT precio_por_kilo FROM precios_miel
            WHERE sala_id = ? AND productor_id IS NULL AND tipo_miel = ?
              AND vigente_desde <= ? AND (vigente_hasta IS NULL OR vigente_hasta >= ?)
            ORDER BY vigente_desde DESC LIMIT 1`,
      args: [params.sala_id, params.tipo_miel, fecha, fecha],
    }] : []),
    // 4. Default sala price (fallback)
    {
      sql: `SELECT precio_por_kilo FROM precios_miel
            WHERE sala_id = ? AND productor_id IS NULL AND tipo_miel IS NULL
              AND vigente_desde <= ? AND (vigente_hasta IS NULL OR vigente_hasta >= ?)
            ORDER BY vigente_desde DESC LIMIT 1`,
      args: [params.sala_id, fecha, fecha] as (string | number)[],
    },
  ];

  for (const q of queries) {
    const result = await db.execute(q);
    if (result.rows[0]) return Number(result.rows[0].precio_por_kilo);
  }

  // Ultimate fallback: sala's base price
  const salaResult = await db.execute({
    sql: 'SELECT precio_por_kilo FROM salas_extraccion WHERE id = ?',
    args: [params.sala_id],
  });
  return salaResult.rows[0] ? Number(salaResult.rows[0].precio_por_kilo) : null;
}
