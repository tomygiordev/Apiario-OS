'use server';

import { getDb, generateId, now } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { registrarAudit } from './audit';
import type { Lote } from '@/types';

function rowToLote(row: Record<string, unknown>): Lote {
  return {
    id: row.id as string,
    sala_id: row.sala_id as string,
    usuario_id: (row.usuario_id as string | null) ?? undefined,
    codigo: row.codigo as string,
    fecha: row.fecha as string,
    estado: row.estado as Lote['estado'],
    observaciones: (row.observaciones as string | null) ?? undefined,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    usuario: row.usuario_nombre
      ? { id: row.usuario_id as string, nombre: row.usuario_nombre as string }
      : undefined,
    cantidad_tambores: row.cantidad_tambores !== undefined ? Number(row.cantidad_tambores) : undefined,
  };
}

export async function getLotes(filtros?: {
  sala_id?: string;
  estado?: string;
}): Promise<Lote[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const args: (string | number)[] = [];

  if (filtros?.sala_id) { conditions.push('l.sala_id = ?'); args.push(filtros.sala_id); }
  if (filtros?.estado && filtros.estado !== 'todos') { conditions.push('l.estado = ?'); args.push(filtros.estado); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await db.execute({
    sql: `SELECT l.*, u.nombre AS usuario_nombre,
                 (SELECT COUNT(*) FROM lote_tambores lt WHERE lt.lote_id = l.id) AS cantidad_tambores
          FROM lotes l
          LEFT JOIN usuarios u ON u.id = l.usuario_id
          ${where}
          ORDER BY l.fecha DESC, l.created_at DESC`,
    args,
  });

  return result.rows.map((row) => rowToLote(row as Record<string, unknown>));
}

export async function getLote(id: string): Promise<Lote | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT l.*, u.nombre AS usuario_nombre,
                 (SELECT COUNT(*) FROM lote_tambores lt WHERE lt.lote_id = l.id) AS cantidad_tambores
          FROM lotes l
          LEFT JOIN usuarios u ON u.id = l.usuario_id
          WHERE l.id = ?`,
    args: [id],
  });
  return result.rows[0] ? rowToLote(result.rows[0] as Record<string, unknown>) : null;
}

export async function createLote(data: {
  sala_id: string;
  fecha: string;
  observaciones?: string;
}): Promise<Lote> {
  const db = await getDb();
  const user = await getCurrentUser();
  const id = generateId();
  const timestamp = now();

  // Generate a unique lot code: LOT-YYYYMMDD-XXX
  const dateStr = data.fecha.replace(/-/g, '').slice(0, 8);
  const countResult = await db.execute({
    sql: "SELECT COUNT(*) AS c FROM lotes WHERE codigo LIKE ?",
    args: [`LOT-${dateStr}-%`],
  });
  const seq = String(Number(countResult.rows[0]?.c ?? 0) + 1).padStart(3, '0');
  const codigo = `LOT-${dateStr}-${seq}`;

  await db.execute({
    sql: `INSERT INTO lotes (id, sala_id, usuario_id, codigo, fecha, estado, observaciones, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 'abierto', ?, ?, ?)`,
    args: [id, data.sala_id, user?.id ?? null, codigo, data.fecha, data.observaciones ?? null, timestamp, timestamp],
  });

  await registrarAudit({ accion: 'crear', entidad: 'lote', entidad_id: id, datos_nuevos: { codigo, fecha: data.fecha } });

  const lote = await getLote(id);
  return lote!;
}

export async function agregarTamborALote(lote_id: string, tambor_id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'INSERT OR IGNORE INTO lote_tambores (id, lote_id, tambor_id) VALUES (?, ?, ?)',
    args: [generateId(), lote_id, tambor_id],
  });
}

export async function quitarTamborDeLote(lote_id: string, tambor_id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: 'DELETE FROM lote_tambores WHERE lote_id = ? AND tambor_id = ?',
    args: [lote_id, tambor_id],
  });
}

export async function getTamboresDeLote(lote_id: string): Promise<{
  id: string;
  qr_code: string;
  peso_neto: number | null;
  estado: string;
  productor_nombre: string;
  humedad: number | null;
  color_pfund: number | null;
  tipo_miel: string | null;
}[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT t.id, t.qr_code, t.peso_neto, t.estado, t.humedad, t.color_pfund, t.tipo_miel,
                 p.nombre AS productor_nombre
          FROM lote_tambores lt
          INNER JOIN tambores t ON t.id = lt.tambor_id
          LEFT JOIN productores p ON p.id = t.productor_id
          WHERE lt.lote_id = ?
          ORDER BY t.qr_code ASC`,
    args: [lote_id],
  });

  return result.rows.map((r) => ({
    id: r.id as string,
    qr_code: r.qr_code as string,
    peso_neto: r.peso_neto as number | null,
    estado: r.estado as string,
    productor_nombre: r.productor_nombre as string,
    humedad: r.humedad as number | null,
    color_pfund: r.color_pfund as number | null,
    tipo_miel: r.tipo_miel as string | null,
  }));
}

export async function cerrarLote(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: "UPDATE lotes SET estado = 'cerrado' WHERE id = ? AND estado = 'abierto'",
    args: [id],
  });
  await registrarAudit({ accion: 'cerrar', entidad: 'lote', entidad_id: id });
}

export async function cancelarLote(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: "UPDATE lotes SET estado = 'cancelado' WHERE id = ? AND estado = 'abierto'",
    args: [id],
  });
  await registrarAudit({ accion: 'cancelar', entidad: 'lote', entidad_id: id });
}

export async function getTamboresDisponiblesParaLote(sala_id: string): Promise<{
  id: string;
  qr_code: string;
  productor_nombre: string;
  peso_neto: number | null;
  estado: string;
}[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT t.id, t.qr_code, t.peso_neto, t.estado,
                 p.nombre AS productor_nombre
          FROM tambores t
          LEFT JOIN productores p ON p.id = t.productor_id
          WHERE t.estado = 'en_sala'
            AND t.id NOT IN (
              SELECT lt.tambor_id FROM lote_tambores lt
              INNER JOIN lotes l ON l.id = lt.lote_id
              WHERE l.estado = 'abierto'
            )
          ORDER BY t.fecha_ingreso_sala ASC`,
    args: [],
  });

  return result.rows.map((r) => ({
    id: r.id as string,
    qr_code: r.qr_code as string,
    productor_nombre: r.productor_nombre as string,
    peso_neto: r.peso_neto as number | null,
    estado: r.estado as string,
  }));
}
