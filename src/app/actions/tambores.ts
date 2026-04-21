'use server';

import { getDb, generateId, now } from '@/db';
import type { Tambor, Productor } from '@/types';

function rowToTambor(row: Record<string, unknown>): Tambor {
  const tambor: Tambor = {
    id: row.id as string,
    qr_code: row.qr_code as string,
    productor_id: row.productor_id as string,
    dte_id: (row.dte_id as string | null) ?? undefined,
    turno_id: (row.turno_id as string | null) ?? undefined,
    peso_bruto: (row.peso_bruto as number | null) ?? undefined,
    tara: (row.tara as number | null) ?? undefined,
    peso_neto: (row.peso_neto as number | null) ?? undefined,
    estado: row.estado as Tambor['estado'],
    fecha_ingreso_sala: (row.fecha_ingreso_sala as string | null) ?? undefined,
    fecha_procesado: (row.fecha_procesado as string | null) ?? undefined,
    humedad: (row.humedad as number | null) ?? undefined,
    color_pfund: (row.color_pfund as number | null) ?? undefined,
    hmf: (row.hmf as number | null) ?? undefined,
    diastasa: (row.diastasa as number | null) ?? undefined,
    tipo_miel: (row.tipo_miel as string | null) ?? undefined,
    observaciones_calidad: (row.observaciones_calidad as string | null) ?? undefined,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };

  if (row.productor_nombre) {
    tambor.productor = {
      id: row.productor_id as string,
      nombre: row.productor_nombre as string,
      cuit: (row.productor_cuit as string) ?? '',
      created_at: '',
      updated_at: '',
    } as Productor;
  }

  return tambor;
}

export async function getTamborPorQr(qr_code: string): Promise<Tambor | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: 'SELECT * FROM tambores WHERE qr_code = ?',
    args: [qr_code],
  });
  return result.rows[0] ? rowToTambor(result.rows[0] as Record<string, unknown>) : null;
}

export async function getTamborPorQrConProductor(qr: string): Promise<Tambor | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT t.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit
          FROM tambores t
          LEFT JOIN productores p ON p.id = t.productor_id
          WHERE t.qr_code = ?`,
    args: [qr],
  });
  return result.rows[0] ? rowToTambor(result.rows[0] as Record<string, unknown>) : null;
}

export async function getTamboresEnSala(): Promise<Tambor[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT t.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit
          FROM tambores t
          LEFT JOIN productores p ON p.id = t.productor_id
          WHERE t.estado = 'en_sala'
          ORDER BY t.fecha_ingreso_sala ASC`,
    args: [],
  });
  return result.rows.map((row) => rowToTambor(row as Record<string, unknown>));
}

export async function ingresarTamborEnSala(qr_code: string): Promise<Tambor> {
  const db = await getDb();

  const existing = await db.execute({
    sql: 'SELECT * FROM tambores WHERE qr_code = ?',
    args: [qr_code],
  });

  if (!existing.rows[0]) {
    throw new Error(`Tambor con QR "${qr_code}" no encontrado.`);
  }

  const estado = existing.rows[0].estado as string;
  if (estado === 'en_sala') {
    throw new Error(`Tambor "${qr_code}" ya está en sala.`);
  }
  if (estado === 'procesado') {
    throw new Error(`Tambor "${qr_code}" ya fue procesado.`);
  }

  const id = existing.rows[0].id as string;
  const timestamp = now();

  await db.execute({
    sql: 'UPDATE tambores SET estado = ?, fecha_ingreso_sala = ? WHERE id = ?',
    args: ['en_sala', timestamp, id],
  });

  const updated = await db.execute({
    sql: 'SELECT * FROM tambores WHERE id = ?',
    args: [id],
  });

  return rowToTambor(updated.rows[0] as Record<string, unknown>);
}

export async function contarTamboresIngresadosHoy(): Promise<number> {
  const db = await getDb();
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();

  const result = await db.execute({
    sql: 'SELECT COUNT(*) AS count FROM tambores WHERE fecha_ingreso_sala >= ?',
    args: [inicio],
  });

  return Number(result.rows[0]?.count ?? 0);
}

export async function upsertTambores(
  tambores: {
    qr_code: string;
    productor_id: string;
    dte_id?: string;
    turno_id?: string;
    estado?: Tambor['estado'];
  }[]
): Promise<void> {
  if (tambores.length === 0) return;
  const db = await getDb();
  const timestamp = now();

  await db.batch(
    tambores.map((t) => ({
      sql: `INSERT INTO tambores (id, qr_code, productor_id, dte_id, turno_id, estado, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(qr_code) DO UPDATE SET
              dte_id     = excluded.dte_id,
              turno_id   = excluded.turno_id,
              estado     = excluded.estado,
              updated_at = excluded.updated_at
            WHERE tambores.estado NOT IN ('en_sala', 'procesado')`,
      args: [
        generateId(),
        t.qr_code,
        t.productor_id,
        t.dte_id ?? null,
        t.turno_id ?? null,
        t.estado ?? 'lleno',
        timestamp,
        timestamp,
      ],
    })),
    'write'
  );
}

export async function marcarTamborProcesado(
  id: string,
  peso_bruto: number,
  tara: number,
  calidad?: {
    humedad?: number;
    color_pfund?: number;
    hmf?: number;
    diastasa?: number;
    tipo_miel?: string;
    observaciones_calidad?: string;
  }
): Promise<Tambor> {
  const db = await getDb();
  await db.execute({
    sql: `UPDATE tambores SET
            estado = ?, peso_bruto = ?, tara = ?, fecha_procesado = ?,
            humedad = ?, color_pfund = ?, hmf = ?, diastasa = ?,
            tipo_miel = ?, observaciones_calidad = ?
          WHERE id = ?`,
    args: [
      'procesado', peso_bruto, tara, now(),
      calidad?.humedad ?? null,
      calidad?.color_pfund ?? null,
      calidad?.hmf ?? null,
      calidad?.diastasa ?? null,
      calidad?.tipo_miel ?? null,
      calidad?.observaciones_calidad ?? null,
      id,
    ],
  });

  const result = await db.execute({
    sql: 'SELECT * FROM tambores WHERE id = ?',
    args: [id],
  });

  return rowToTambor(result.rows[0] as Record<string, unknown>);
}
