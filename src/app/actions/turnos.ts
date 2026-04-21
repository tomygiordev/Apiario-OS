'use server';

import { getDb, generateId, now } from '@/db';
import type { Turno } from '@/types';

export async function getTurnosDelDia(sala_id: string): Promise<Turno[]> {
  const db = await getDb();
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();
  const fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 23, 59, 59).toISOString();

  const result = await db.execute({
    sql: `SELECT
            t.*,
            p.nombre AS productor_nombre,
            p.cuit   AS productor_cuit,
            s.nombre AS sala_nombre
          FROM turnos t
          LEFT JOIN productores p ON p.id = t.productor_id
          LEFT JOIN salas_extraccion s ON s.id = t.sala_id
          WHERE t.sala_id = ? AND t.fecha_inicio >= ? AND t.fecha_inicio <= ?
          ORDER BY t.fecha_inicio ASC`,
    args: [sala_id, inicio, fin],
  });

  return result.rows.map((row) => ({
    id: row.id as string,
    productor_id: row.productor_id as string,
    sala_id: row.sala_id as string,
    fecha_inicio: row.fecha_inicio as string,
    fecha_fin: (row.fecha_fin as string | null) ?? undefined,
    estado: row.estado as Turno['estado'],
    observaciones: (row.observaciones as string | null) ?? undefined,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    productor: row.productor_nombre
      ? {
          id: row.productor_id as string,
          nombre: row.productor_nombre as string,
          cuit: row.productor_cuit as string,
          created_at: '',
          updated_at: '',
        }
      : undefined,
    sala: row.sala_nombre
      ? ({
          id: row.sala_id as string,
          nombre: row.sala_nombre as string,
        } as Turno['sala'])
      : undefined,
  }));
}

export async function actualizarEstadoTurno(
  id: string,
  estado: Turno['estado']
): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: 'UPDATE turnos SET estado = ? WHERE id = ?', args: [estado, id] });
}

// ─── New functions ────────────────────────────────────────────────────────────

function rowToTurno(row: Record<string, unknown>): Turno {
  return {
    id: row.id as string,
    productor_id: row.productor_id as string,
    sala_id: row.sala_id as string,
    fecha_inicio: row.fecha_inicio as string,
    fecha_fin: (row.fecha_fin as string | null) ?? undefined,
    estado: row.estado as Turno['estado'],
    observaciones: (row.observaciones as string | null) ?? undefined,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    productor: row.productor_nombre
      ? {
          id: row.productor_id as string,
          nombre: row.productor_nombre as string,
          cuit: (row.productor_cuit as string) ?? '',
          created_at: '',
          updated_at: '',
        }
      : undefined,
  };
}

export async function getTurnos(filtros?: {
  fecha?: string;
  estado?: Turno['estado'];
}): Promise<Turno[]> {
  const db = await getDb();

  const conditions: string[] = [];
  const args: unknown[] = [];

  if (filtros?.fecha) {
    // Match exact date — fecha_inicio is ISO string, extract date portion
    conditions.push("date(t.fecha_inicio) = date(?)");
    args.push(filtros.fecha);
  }

  if (filtros?.estado) {
    conditions.push('t.estado = ?');
    args.push(filtros.estado);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await db.execute({
    sql: `SELECT
            t.*,
            p.nombre AS productor_nombre,
            p.cuit   AS productor_cuit
          FROM turnos t
          LEFT JOIN productores p ON p.id = t.productor_id
          ${where}
          ORDER BY t.fecha_inicio ASC`,
    args: args as import('@libsql/client').InValue[],
  });

  return result.rows.map((row) => rowToTurno(row as Record<string, unknown>));
}

export async function createTurno(data: {
  productor_id: string;
  sala_id: string;
  fecha_inicio: string;
  fecha_fin?: string;
  observaciones?: string;
}): Promise<Turno> {
  const db = await getDb();
  const id = generateId();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO turnos (id, productor_id, sala_id, fecha_inicio, fecha_fin, estado, observaciones, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 'pendiente', ?, ?, ?)`,
    args: [
      id,
      data.productor_id,
      data.sala_id,
      data.fecha_inicio,
      data.fecha_fin ?? null,
      data.observaciones ?? null,
      timestamp,
      timestamp,
    ],
  });

  const result = await db.execute({
    sql: `SELECT t.*, p.nombre AS productor_nombre, p.cuit AS productor_cuit
          FROM turnos t
          LEFT JOIN productores p ON p.id = t.productor_id
          WHERE t.id = ?`,
    args: [id],
  });

  return rowToTurno(result.rows[0] as Record<string, unknown>);
}

export async function updateTurnoEstado(
  id: string,
  estado: Turno['estado']
): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'UPDATE turnos SET estado = ?, updated_at = ? WHERE id = ?',
    args: [estado, now(), id],
  });
}

export async function deleteTurno(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'DELETE FROM turnos WHERE id = ?',
    args: [id],
  });
}
