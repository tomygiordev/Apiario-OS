'use server';

import { getDb } from '@/db';

export interface StockResumen {
  tambores_por_estado: { estado: string; cantidad: number; kg_total: number }[];
  total_tambores: number;
  total_kg_en_sala: number;
  ingresados_hoy: number;
  procesados_hoy: number;
  ingresados_semana: number;
  procesados_semana: number;
  ingresados_mes: number;
  procesados_mes: number;
  top_productores: { nombre: string; cantidad: number; kg_total: number }[];
  tambores_antiguos_en_sala: { qr_code: string; productor_nombre: string; dias_en_sala: number; fecha_ingreso: string }[];
}

export async function getStockResumen(): Promise<StockResumen> {
  const db = await getDb();
  const ahora = new Date();
  const hoyInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).toISOString();
  const semanaInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 7).toISOString();
  const mesInicio = new Date(ahora.getFullYear(), ahora.getMonth(), 1).toISOString();

  const [
    porEstado,
    ingresadosHoy, procesadosHoy,
    ingresadosSemana, procesadosSemana,
    ingresadosMes, procesadosMes,
    topProductores,
    antiguos,
  ] = await Promise.all([
    db.execute({
      sql: `SELECT estado, COUNT(*) AS cantidad, COALESCE(SUM(peso_neto), 0) AS kg_total
            FROM tambores GROUP BY estado ORDER BY estado`,
      args: [],
    }),
    db.execute({ sql: 'SELECT COUNT(*) AS c FROM tambores WHERE fecha_ingreso_sala >= ?', args: [hoyInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS c FROM tambores WHERE fecha_procesado >= ?', args: [hoyInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS c FROM tambores WHERE fecha_ingreso_sala >= ?', args: [semanaInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS c FROM tambores WHERE fecha_procesado >= ?', args: [semanaInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS c FROM tambores WHERE fecha_ingreso_sala >= ?', args: [mesInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS c FROM tambores WHERE fecha_procesado >= ?', args: [mesInicio] }),
    db.execute({
      sql: `SELECT p.nombre, COUNT(*) AS cantidad, COALESCE(SUM(t.peso_neto), 0) AS kg_total
            FROM tambores t
            INNER JOIN productores p ON p.id = t.productor_id
            WHERE t.estado = 'procesado' AND t.fecha_procesado >= ?
            GROUP BY p.id ORDER BY kg_total DESC LIMIT 5`,
      args: [mesInicio],
    }),
    db.execute({
      sql: `SELECT t.qr_code, p.nombre AS productor_nombre, t.fecha_ingreso_sala,
                   CAST(julianday('now') - julianday(t.fecha_ingreso_sala) AS INTEGER) AS dias_en_sala
            FROM tambores t
            LEFT JOIN productores p ON p.id = t.productor_id
            WHERE t.estado = 'en_sala' AND t.fecha_ingreso_sala IS NOT NULL
            ORDER BY t.fecha_ingreso_sala ASC
            LIMIT 10`,
      args: [],
    }),
  ]);

  const estados = porEstado.rows.map((r) => ({
    estado: r.estado as string,
    cantidad: Number(r.cantidad),
    kg_total: Number(r.kg_total),
  }));

  const totalTambores = estados.reduce((s, e) => s + e.cantidad, 0);
  const enSala = estados.find((e) => e.estado === 'en_sala');

  return {
    tambores_por_estado: estados,
    total_tambores: totalTambores,
    total_kg_en_sala: enSala?.kg_total ?? 0,
    ingresados_hoy: Number(ingresadosHoy.rows[0]?.c ?? 0),
    procesados_hoy: Number(procesadosHoy.rows[0]?.c ?? 0),
    ingresados_semana: Number(ingresadosSemana.rows[0]?.c ?? 0),
    procesados_semana: Number(procesadosSemana.rows[0]?.c ?? 0),
    ingresados_mes: Number(ingresadosMes.rows[0]?.c ?? 0),
    procesados_mes: Number(procesadosMes.rows[0]?.c ?? 0),
    top_productores: topProductores.rows.map((r) => ({
      nombre: r.nombre as string,
      cantidad: Number(r.cantidad),
      kg_total: Number(r.kg_total),
    })),
    tambores_antiguos_en_sala: antiguos.rows.map((r) => ({
      qr_code: r.qr_code as string,
      productor_nombre: r.productor_nombre as string,
      dias_en_sala: Number(r.dias_en_sala),
      fecha_ingreso: r.fecha_ingreso_sala as string,
    })),
  };
}

export async function getStockDetalle(filtros?: {
  estado?: string;
  productor_id?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
}): Promise<{
  id: string;
  qr_code: string;
  estado: string;
  peso_neto: number | null;
  tipo_miel: string | null;
  productor_nombre: string;
  fecha_ingreso_sala: string | null;
  fecha_procesado: string | null;
}[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const args: (string | number)[] = [];

  if (filtros?.estado && filtros.estado !== 'todos') {
    conditions.push('t.estado = ?');
    args.push(filtros.estado);
  }
  if (filtros?.productor_id) {
    conditions.push('t.productor_id = ?');
    args.push(filtros.productor_id);
  }
  if (filtros?.fecha_desde) {
    conditions.push('(t.fecha_ingreso_sala >= ? OR t.created_at >= ?)');
    args.push(filtros.fecha_desde, filtros.fecha_desde);
  }
  if (filtros?.fecha_hasta) {
    conditions.push('(t.fecha_ingreso_sala <= ? OR t.created_at <= ?)');
    args.push(filtros.fecha_hasta, filtros.fecha_hasta);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await db.execute({
    sql: `SELECT t.id, t.qr_code, t.estado, t.peso_neto, t.tipo_miel,
                 t.fecha_ingreso_sala, t.fecha_procesado,
                 p.nombre AS productor_nombre
          FROM tambores t
          LEFT JOIN productores p ON p.id = t.productor_id
          ${where}
          ORDER BY t.updated_at DESC
          LIMIT 200`,
    args,
  });

  return result.rows.map((r) => ({
    id: r.id as string,
    qr_code: r.qr_code as string,
    estado: r.estado as string,
    peso_neto: r.peso_neto as number | null,
    tipo_miel: r.tipo_miel as string | null,
    productor_nombre: r.productor_nombre as string,
    fecha_ingreso_sala: r.fecha_ingreso_sala as string | null,
    fecha_procesado: r.fecha_procesado as string | null,
  }));
}
