'use server';

import { getDb, generateId, now } from '@/db';
import { registrarAudit } from './audit';
import type { Liquidacion, LiquidacionResumen } from '@/types';

function rowToLiquidacion(row: Record<string, unknown>): Liquidacion {
  return {
    id: row.id as string,
    productor_id: row.productor_id as string,
    sala_id: row.sala_id as string,
    fecha_desde: row.fecha_desde as string,
    fecha_hasta: row.fecha_hasta as string,
    total_kilos: Number(row.total_kilos),
    precio_por_kilo: Number(row.precio_por_kilo),
    subtotal: Number(row.subtotal),
    comision_porcentaje: Number(row.comision_porcentaje),
    monto_comision: Number(row.monto_comision),
    total_a_pagar: Number(row.total_a_pagar),
    retencion_iva_porcentaje: Number(row.retencion_iva_porcentaje ?? 0),
    retencion_iva: Number(row.retencion_iva ?? 0),
    retencion_iibb_porcentaje: Number(row.retencion_iibb_porcentaje ?? 0),
    retencion_iibb: Number(row.retencion_iibb ?? 0),
    retencion_ganancias_porcentaje: Number(row.retencion_ganancias_porcentaje ?? 0),
    retencion_ganancias: Number(row.retencion_ganancias ?? 0),
    total_retenciones: Number(row.total_retenciones ?? 0),
    neto_final: Number(row.neto_final ?? 0),
    estado: row.estado as Liquidacion['estado'],
    tambores_ids: JSON.parse(row.tambores_ids as string),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    productor: row.productor_nombre
      ? {
          id: row.productor_id as string,
          nombre: row.productor_nombre as string,
          cuit: row.productor_cuit as string,
          renapa: (row.productor_renapa as string | null) ?? undefined,
          created_at: '',
          updated_at: '',
        }
      : undefined,
    sala: row.sala_nombre
      ? ({ id: row.sala_id as string, nombre: row.sala_nombre as string } as Liquidacion['sala'])
      : undefined,
  };
}

export async function generarLiquidacion(params: {
  productor_id: string;
  sala_id: string;
  fecha_desde: Date;
  fecha_hasta: Date;
  retencion_iva_porcentaje?: number;
  retencion_iibb_porcentaje?: number;
  retencion_ganancias_porcentaje?: number;
}): Promise<LiquidacionResumen> {
  const db = await getDb();
  const { productor_id, sala_id, fecha_desde, fecha_hasta } = params;

  const salaResult = await db.execute({
    sql: 'SELECT precio_por_kilo, comision_porcentaje FROM salas_extraccion WHERE id = ?',
    args: [sala_id],
  });

  if (!salaResult.rows[0]) throw new Error('Sala no encontrada.');

  const sala = salaResult.rows[0];

  // Get IDs of tambores already included in existing liquidaciones
  const existingLiqResult = await db.execute({
    sql: `SELECT tambores_ids FROM liquidaciones
          WHERE productor_id = ? AND estado IN ('pendiente', 'aprobada', 'pagada')`,
    args: [productor_id],
  });

  const yaLiquidados = new Set<string>();
  for (const row of existingLiqResult.rows) {
    const ids: string[] = JSON.parse(row.tambores_ids as string);
    for (const id of ids) yaLiquidados.add(id);
  }

  const tamboResult = await db.execute({
    sql: `SELECT id, peso_neto FROM tambores
          WHERE productor_id = ?
            AND estado = 'procesado'
            AND fecha_procesado >= ?
            AND fecha_procesado <= ?
            AND peso_neto IS NOT NULL`,
    args: [productor_id, fecha_desde.toISOString(), fecha_hasta.toISOString()],
  });

  // Filter out tambores already in another liquidación
  const tamboresNuevos = tamboResult.rows.filter(
    (r) => !yaLiquidados.has(r.id as string)
  );

  if (tamboresNuevos.length === 0) {
    throw new Error(
      tamboResult.rows.length > 0
        ? 'Todos los tambores de este período ya están incluidos en otra liquidación.'
        : 'No hay tambores procesados en el período indicado.'
    );
  }

  const total_kilos = tamboresNuevos.reduce((sum, r) => sum + Number(r.peso_neto), 0);
  const precio_por_kilo = Number(sala.precio_por_kilo);
  const comision_porcentaje = Number(sala.comision_porcentaje);
  const subtotal = parseFloat((total_kilos * precio_por_kilo).toFixed(2));
  const monto_comision = parseFloat(((subtotal * comision_porcentaje) / 100).toFixed(2));
  const total_a_pagar = parseFloat((subtotal - monto_comision).toFixed(2));

  // Retenciones impositivas
  const ret_iva_pct = params.retencion_iva_porcentaje ?? 0;
  const ret_iibb_pct = params.retencion_iibb_porcentaje ?? 0;
  const ret_gan_pct = params.retencion_ganancias_porcentaje ?? 0;
  const retencion_iva = parseFloat(((total_a_pagar * ret_iva_pct) / 100).toFixed(2));
  const retencion_iibb = parseFloat(((total_a_pagar * ret_iibb_pct) / 100).toFixed(2));
  const retencion_ganancias = parseFloat(((total_a_pagar * ret_gan_pct) / 100).toFixed(2));
  const total_retenciones = parseFloat((retencion_iva + retencion_iibb + retencion_ganancias).toFixed(2));
  const neto_final = parseFloat((total_a_pagar - total_retenciones).toFixed(2));

  const tambores_ids = tamboresNuevos.map((r) => r.id as string);
  const id = generateId();
  const timestamp = now();

  await db.execute({
    sql: `INSERT INTO liquidaciones
            (id, productor_id, sala_id, fecha_desde, fecha_hasta, total_kilos, precio_por_kilo,
             subtotal, comision_porcentaje, monto_comision, total_a_pagar,
             retencion_iva_porcentaje, retencion_iva,
             retencion_iibb_porcentaje, retencion_iibb,
             retencion_ganancias_porcentaje, retencion_ganancias,
             total_retenciones, neto_final,
             estado, tambores_ids, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?, ?)`,
    args: [
      id, productor_id, sala_id,
      fecha_desde.toISOString(), fecha_hasta.toISOString(),
      total_kilos, precio_por_kilo, subtotal,
      comision_porcentaje, monto_comision, total_a_pagar,
      ret_iva_pct, retencion_iva,
      ret_iibb_pct, retencion_iibb,
      ret_gan_pct, retencion_ganancias,
      total_retenciones, neto_final,
      JSON.stringify(tambores_ids), timestamp, timestamp,
    ],
  });

  await registrarAudit({ accion: 'crear', entidad: 'liquidacion', entidad_id: id, datos_nuevos: { total_kilos, precio_por_kilo, neto_final, cantidad_tambores: tamboresNuevos.length } });

  return {
    liquidacion_id: id,
    productor_id,
    total_kilos,
    precio_por_kilo,
    subtotal,
    comision_porcentaje,
    monto_comision,
    total_a_pagar,
    retencion_iva,
    retencion_iibb,
    retencion_ganancias,
    total_retenciones,
    neto_final,
    cantidad_tambores: tamboresNuevos.length,
    tambores_ids,
  };
}

export async function getLiquidacionesPendientes(sala_id?: string): Promise<Liquidacion[]> {
  const db = await getDb();

  const result = await db.execute({
    sql: `SELECT l.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit,
                 p.renapa AS productor_renapa,
                 s.nombre AS sala_nombre
          FROM liquidaciones l
          LEFT JOIN productores p ON p.id = l.productor_id
          LEFT JOIN salas_extraccion s ON s.id = l.sala_id
          WHERE l.estado = 'pendiente'
            ${sala_id ? 'AND l.sala_id = ?' : ''}
          ORDER BY l.created_at DESC`,
    args: sala_id ? [sala_id] : [],
  });

  return result.rows.map((row) => rowToLiquidacion(row as Record<string, unknown>));
}

export async function aprobarLiquidacion(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: "UPDATE liquidaciones SET estado = 'aprobada', updated_at = ? WHERE id = ?",
    args: [now(), id],
  });
  await registrarAudit({ accion: 'aprobar', entidad: 'liquidacion', entidad_id: id });
}

export async function getLiquidaciones(filtros?: {
  estado?: string;
  productor_id?: string;
}): Promise<Liquidacion[]> {
  const db = await getDb();

  const conditions: string[] = [];
  const args: (string | number)[] = [];

  if (filtros?.estado && filtros.estado !== 'todos') {
    conditions.push('l.estado = ?');
    args.push(filtros.estado);
  }
  if (filtros?.productor_id) {
    conditions.push('l.productor_id = ?');
    args.push(filtros.productor_id);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await db.execute({
    sql: `SELECT l.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit,
                 p.renapa AS productor_renapa,
                 s.nombre AS sala_nombre
          FROM liquidaciones l
          LEFT JOIN productores p ON p.id = l.productor_id
          LEFT JOIN salas_extraccion s ON s.id = l.sala_id
          ${where}
          ORDER BY l.created_at DESC`,
    args,
  });

  return result.rows.map((row) => rowToLiquidacion(row as Record<string, unknown>));
}

export async function getLiquidacion(id: string): Promise<Liquidacion | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT l.*,
                 p.nombre AS productor_nombre,
                 p.cuit   AS productor_cuit,
                 p.renapa AS productor_renapa,
                 s.nombre AS sala_nombre
          FROM liquidaciones l
          LEFT JOIN productores p ON p.id = l.productor_id
          LEFT JOIN salas_extraccion s ON s.id = l.sala_id
          WHERE l.id = ?`,
    args: [id],
  });
  return result.rows[0] ? rowToLiquidacion(result.rows[0] as Record<string, unknown>) : null;
}

export async function getTamboresDeLiquidacion(liquidacion_id: string): Promise<{
  id: string;
  qr_code: string;
  peso_neto: number | null;
  humedad: number | null;
  color_pfund: number | null;
  tipo_miel: string | null;
}[]> {
  const db = await getDb();
  const liq = await db.execute({
    sql: 'SELECT tambores_ids FROM liquidaciones WHERE id = ?',
    args: [liquidacion_id],
  });
  if (!liq.rows[0]) return [];

  const ids: string[] = JSON.parse(liq.rows[0].tambores_ids as string);
  if (ids.length === 0) return [];

  const placeholders = ids.map(() => '?').join(',');
  const result = await db.execute({
    sql: `SELECT id, qr_code, peso_neto, humedad, color_pfund, tipo_miel
          FROM tambores WHERE id IN (${placeholders})
          ORDER BY qr_code ASC`,
    args: ids,
  });

  return result.rows.map((r) => ({
    id: r.id as string,
    qr_code: r.qr_code as string,
    peso_neto: r.peso_neto as number | null,
    humedad: r.humedad as number | null,
    color_pfund: r.color_pfund as number | null,
    tipo_miel: r.tipo_miel as string | null,
  }));
}

export async function pagarLiquidacion(id: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: "UPDATE liquidaciones SET estado = 'pagada', updated_at = ? WHERE id = ?",
    args: [now(), id],
  });
  await registrarAudit({ accion: 'pagar', entidad: 'liquidacion', entidad_id: id });
}
