'use server';

import { getDb, generateId, now } from '@/db';
import type { Dte } from '@/types';

function rowToDte(row: Record<string, unknown>): Dte {
  return {
    id: row.id as string,
    productor_id: row.productor_id as string,
    turno_id: (row.turno_id as string | null) ?? undefined,
    numero_dte: row.numero_dte as string,
    fecha_emision: row.fecha_emision as string,
    apiario_origen_id: (row.apiario_origen_id as string | null) ?? undefined,
    estado: row.estado as Dte['estado'],
    payload_offline: row.payload_offline ? JSON.parse(row.payload_offline as string) : undefined,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    productor: row.productor_nombre
      ? {
          id: row.productor_id as string,
          nombre: row.productor_nombre as string,
          cuit: (row.productor_cuit as string) ?? '',
          renapa: (row.productor_renapa as string | null) ?? undefined,
          created_at: '',
          updated_at: '',
        }
      : undefined,
    apiario: row.apiario_nombre
      ? {
          id: row.apiario_origen_id as string,
          productor_id: row.productor_id as string,
          nombre: row.apiario_nombre as string,
          ubicacion: (row.apiario_ubicacion as string | null) ?? undefined,
          cantidad_colmenas: 0,
          created_at: '',
          updated_at: '',
        }
      : undefined,
    cantidad_tambores: row.cantidad_tambores !== undefined
      ? Number(row.cantidad_tambores)
      : undefined,
  };
}

export async function getDtes(filtros?: {
  productor_id?: string;
  estado?: Dte['estado'];
}): Promise<Dte[]> {
  const db = await getDb();

  const conditions: string[] = [];
  const args: unknown[] = [];

  if (filtros?.productor_id) {
    conditions.push('d.productor_id = ?');
    args.push(filtros.productor_id);
  }
  if (filtros?.estado) {
    conditions.push('d.estado = ?');
    args.push(filtros.estado);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await db.execute({
    sql: `SELECT d.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit,
                 p.renapa AS productor_renapa,
                 a.nombre AS apiario_nombre,
                 a.ubicacion AS apiario_ubicacion,
                 (SELECT COUNT(*) FROM tambores t WHERE t.dte_id = d.id) AS cantidad_tambores
          FROM dtes d
          LEFT JOIN productores p ON p.id = d.productor_id
          LEFT JOIN apiarios a ON a.id = d.apiario_origen_id
          ${where}
          ORDER BY d.fecha_emision DESC`,
    args: args as import('@libsql/client').InValue[],
  });

  return result.rows.map((row) => rowToDte(row as Record<string, unknown>));
}

export async function getDte(id: string): Promise<Dte | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT d.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit,
                 p.renapa AS productor_renapa,
                 a.nombre AS apiario_nombre,
                 a.ubicacion AS apiario_ubicacion,
                 (SELECT COUNT(*) FROM tambores t WHERE t.dte_id = d.id) AS cantidad_tambores
          FROM dtes d
          LEFT JOIN productores p ON p.id = d.productor_id
          LEFT JOIN apiarios a ON a.id = d.apiario_origen_id
          WHERE d.id = ?`,
    args: [id],
  });
  return result.rows[0] ? rowToDte(result.rows[0] as Record<string, unknown>) : null;
}

export async function createDte(data: {
  productor_id: string;
  numero_dte: string;
  fecha_emision: string;
  apiario_origen_id?: string;
  turno_id?: string;
}): Promise<Dte> {
  const db = await getDb();
  const id = generateId();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO dtes (id, productor_id, turno_id, numero_dte, fecha_emision, apiario_origen_id, estado, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'borrador', ?, ?)`,
    args: [
      id,
      data.productor_id,
      data.turno_id ?? null,
      data.numero_dte,
      data.fecha_emision,
      data.apiario_origen_id ?? null,
      timestamp,
      timestamp,
    ],
  });

  const result = await db.execute({
    sql: `SELECT d.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit,
                 p.renapa AS productor_renapa,
                 a.nombre AS apiario_nombre,
                 a.ubicacion AS apiario_ubicacion,
                 0 AS cantidad_tambores
          FROM dtes d
          LEFT JOIN productores p ON p.id = d.productor_id
          LEFT JOIN apiarios a ON a.id = d.apiario_origen_id
          WHERE d.id = ?`,
    args: [id],
  });

  return rowToDte(result.rows[0] as Record<string, unknown>);
}

export async function updateDteEstado(id: string, estado: Dte['estado']): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'UPDATE dtes SET estado = ?, updated_at = ? WHERE id = ?',
    args: [estado, now(), id],
  });
}

export async function deleteDte(id: string): Promise<void> {
  const db = await getDb();
  // Unlink tambores first
  await db.execute({
    sql: 'UPDATE tambores SET dte_id = NULL WHERE dte_id = ?',
    args: [id],
  });
  await db.execute({
    sql: 'DELETE FROM dtes WHERE id = ?',
    args: [id],
  });
}

export async function vincularTamborADte(qr_code: string, dte_id: string): Promise<void> {
  const db = await getDb();

  // Verify DTE exists
  const dte = await db.execute({
    sql: 'SELECT id, productor_id FROM dtes WHERE id = ?',
    args: [dte_id],
  });
  if (!dte.rows[0]) throw new Error('DTE no encontrado.');

  const productor_id = dte.rows[0].productor_id as string;

  // Check if tambor exists
  const existing = await db.execute({
    sql: 'SELECT id, dte_id FROM tambores WHERE qr_code = ?',
    args: [qr_code],
  });

  if (existing.rows[0]) {
    // Tambor exists — link to DTE
    const currentDte = existing.rows[0].dte_id as string | null;
    if (currentDte && currentDte !== dte_id) {
      throw new Error(`Tambor "${qr_code}" ya está vinculado a otro DTE.`);
    }
    await db.execute({
      sql: 'UPDATE tambores SET dte_id = ?, productor_id = ?, estado = CASE WHEN estado = \'vacio\' THEN \'lleno\' ELSE estado END, updated_at = ? WHERE qr_code = ?',
      args: [dte_id, productor_id, now(), qr_code],
    });
  } else {
    // Create new tambor linked to DTE
    await db.execute({
      sql: `INSERT INTO tambores (id, qr_code, productor_id, dte_id, estado, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'lleno', ?, ?)`,
      args: [generateId(), qr_code, productor_id, dte_id, now(), now()],
    });
  }
}

export async function desvincularTamborDeDte(tambor_id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'UPDATE tambores SET dte_id = NULL, updated_at = ? WHERE id = ?',
    args: [now(), tambor_id],
  });
}

export async function getTamboresPorDte(dte_id: string): Promise<{ id: string; qr_code: string; estado: string; peso_neto: number | null }[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: 'SELECT id, qr_code, estado, peso_neto FROM tambores WHERE dte_id = ? ORDER BY created_at ASC',
    args: [dte_id],
  });
  return result.rows.map((r) => ({
    id: r.id as string,
    qr_code: r.qr_code as string,
    estado: r.estado as string,
    peso_neto: r.peso_neto as number | null,
  }));
}
