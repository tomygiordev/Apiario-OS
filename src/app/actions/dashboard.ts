'use server';

import { getDb } from '@/db';

export interface DashboardMetrics {
  // Hoy
  kg_procesados_hoy: number;
  tambores_ingresados_hoy: number;
  tambores_procesados_hoy: number;
  turnos_hoy: number;
  // Semana
  kg_procesados_semana: number;
  tambores_ingresados_semana: number;
  tambores_procesados_semana: number;
  // Mes
  kg_procesados_mes: number;
  tambores_ingresados_mes: number;
  tambores_procesados_mes: number;
  // Estado actual
  tambores_en_sala: number;
  liquidaciones_pendientes: number;
  lotes_abiertos: number;
  // Top productores del mes
  top_productores: { nombre: string; kg_total: number; cantidad: number }[];
  // Tambores por estado
  por_estado: { estado: string; cantidad: number }[];
  // Alertas
  alertas: { tipo: string; mensaje: string; nivel: 'info' | 'warning' | 'danger' }[];
}

export async function getDashboardMetrics(sala_id: string): Promise<DashboardMetrics> {
  const db = await getDb();
  const ahora = new Date();
  const hoyInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).toISOString();
  const semanaInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 7).toISOString();
  const mesInicio = new Date(ahora.getFullYear(), ahora.getMonth(), 1).toISOString();

  const [
    kgHoy, kgSemana, kgMes,
    ingHoy, ingSemana, ingMes,
    procHoy, procSemana, procMes,
    turnosHoy,
    enSala, liqPend, lotesAbiertos,
    topProd,
    porEstado,
    antiguos,
  ] = await Promise.all([
    db.execute({ sql: "SELECT COALESCE(SUM(peso_neto), 0) AS v FROM tambores WHERE estado = 'procesado' AND fecha_procesado >= ?", args: [hoyInicio] }),
    db.execute({ sql: "SELECT COALESCE(SUM(peso_neto), 0) AS v FROM tambores WHERE estado = 'procesado' AND fecha_procesado >= ?", args: [semanaInicio] }),
    db.execute({ sql: "SELECT COALESCE(SUM(peso_neto), 0) AS v FROM tambores WHERE estado = 'procesado' AND fecha_procesado >= ?", args: [mesInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS v FROM tambores WHERE fecha_ingreso_sala >= ?', args: [hoyInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS v FROM tambores WHERE fecha_ingreso_sala >= ?', args: [semanaInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS v FROM tambores WHERE fecha_ingreso_sala >= ?', args: [mesInicio] }),
    db.execute({ sql: "SELECT COUNT(*) AS v FROM tambores WHERE estado = 'procesado' AND fecha_procesado >= ?", args: [hoyInicio] }),
    db.execute({ sql: "SELECT COUNT(*) AS v FROM tambores WHERE estado = 'procesado' AND fecha_procesado >= ?", args: [semanaInicio] }),
    db.execute({ sql: "SELECT COUNT(*) AS v FROM tambores WHERE estado = 'procesado' AND fecha_procesado >= ?", args: [mesInicio] }),
    db.execute({ sql: 'SELECT COUNT(*) AS v FROM turnos WHERE sala_id = ? AND fecha_inicio >= ?', args: [sala_id, hoyInicio] }),
    db.execute({ sql: "SELECT COUNT(*) AS v FROM tambores WHERE estado = 'en_sala'", args: [] }),
    db.execute({ sql: "SELECT COUNT(*) AS v FROM liquidaciones WHERE estado = 'pendiente'", args: [] }),
    db.execute({ sql: "SELECT COUNT(*) AS v FROM lotes WHERE estado = 'abierto'", args: [] }),
    db.execute({
      sql: `SELECT p.nombre, COUNT(*) AS cantidad, COALESCE(SUM(t.peso_neto), 0) AS kg_total
            FROM tambores t INNER JOIN productores p ON p.id = t.productor_id
            WHERE t.estado = 'procesado' AND t.fecha_procesado >= ?
            GROUP BY p.id ORDER BY kg_total DESC LIMIT 5`,
      args: [mesInicio],
    }),
    db.execute({ sql: 'SELECT estado, COUNT(*) AS cantidad FROM tambores GROUP BY estado', args: [] }),
    db.execute({
      sql: `SELECT COUNT(*) AS v FROM tambores
            WHERE estado = 'en_sala' AND fecha_ingreso_sala IS NOT NULL
              AND julianday('now') - julianday(fecha_ingreso_sala) >= 3`,
      args: [],
    }),
  ]);

  const val = (r: typeof kgHoy) => Number(r.rows[0]?.v ?? 0);

  // Build alerts
  const alertas: DashboardMetrics['alertas'] = [];
  const antiguosCount = val(antiguos);
  if (antiguosCount > 0) {
    alertas.push({ tipo: 'tambores_antiguos', mensaje: `${antiguosCount} tambor(es) llevan 3+ días en sala sin procesar`, nivel: 'warning' });
  }
  const pendCount = val(liqPend);
  if (pendCount > 5) {
    alertas.push({ tipo: 'liquidaciones', mensaje: `${pendCount} liquidaciones pendientes de aprobación`, nivel: 'info' });
  }

  return {
    kg_procesados_hoy: val(kgHoy),
    tambores_ingresados_hoy: val(ingHoy),
    tambores_procesados_hoy: val(procHoy),
    turnos_hoy: val(turnosHoy),
    kg_procesados_semana: val(kgSemana),
    tambores_ingresados_semana: val(ingSemana),
    tambores_procesados_semana: val(procSemana),
    kg_procesados_mes: val(kgMes),
    tambores_ingresados_mes: val(ingMes),
    tambores_procesados_mes: val(procMes),
    tambores_en_sala: val(enSala),
    liquidaciones_pendientes: val(liqPend),
    lotes_abiertos: val(lotesAbiertos),
    top_productores: topProd.rows.map((r) => ({
      nombre: r.nombre as string,
      kg_total: Number(r.kg_total),
      cantidad: Number(r.cantidad),
    })),
    por_estado: porEstado.rows.map((r) => ({ estado: r.estado as string, cantidad: Number(r.cantidad) })),
    alertas,
  };
}
