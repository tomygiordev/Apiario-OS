/**
 * Seed script — datos de prueba para ApiarioOS
 * Ejecutar: npx tsx scripts/seed.ts
 */

import { createClient } from '@libsql/client';
import { readFileSync } from 'fs';
import { join } from 'path';
import { scryptSync, randomBytes } from 'crypto';

const DB_PATH = 'file:apiario.db';
const db = createClient({ url: DB_PATH });

function uuid(): string {
  return crypto.randomUUID();
}

function ts(daysAgo = 0, hour = 8): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function dateStr(daysAgo = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

async function run() {
  // ─── Init schema ────────────────────────────────────────────
  console.log('📦 Iniciando schema...');
  const schema = readFileSync(join(process.cwd(), 'src/db/schema.sql'), 'utf-8');
  await db.executeMultiple(schema);

  // Migrations (ignore if already applied)
  const migrations = [
    'ALTER TABLE productores ADD COLUMN renapa TEXT',
    'ALTER TABLE tambores ADD COLUMN humedad REAL',
    'ALTER TABLE tambores ADD COLUMN color_pfund REAL',
    'ALTER TABLE tambores ADD COLUMN hmf REAL',
    'ALTER TABLE tambores ADD COLUMN diastasa REAL',
    'ALTER TABLE tambores ADD COLUMN tipo_miel TEXT',
    'ALTER TABLE tambores ADD COLUMN observaciones_calidad TEXT',
    'ALTER TABLE liquidaciones ADD COLUMN retencion_iva_porcentaje REAL NOT NULL DEFAULT 0',
    'ALTER TABLE liquidaciones ADD COLUMN retencion_iva REAL NOT NULL DEFAULT 0',
    'ALTER TABLE liquidaciones ADD COLUMN retencion_iibb_porcentaje REAL NOT NULL DEFAULT 0',
    'ALTER TABLE liquidaciones ADD COLUMN retencion_iibb REAL NOT NULL DEFAULT 0',
    'ALTER TABLE liquidaciones ADD COLUMN retencion_ganancias_porcentaje REAL NOT NULL DEFAULT 0',
    'ALTER TABLE liquidaciones ADD COLUMN retencion_ganancias REAL NOT NULL DEFAULT 0',
    'ALTER TABLE liquidaciones ADD COLUMN total_retenciones REAL NOT NULL DEFAULT 0',
    'ALTER TABLE liquidaciones ADD COLUMN neto_final REAL NOT NULL DEFAULT 0',
  ];
  for (const sql of migrations) {
    try { await db.execute(sql); } catch { /* already applied */ }
  }

  // ─── Sala ────────────────────────────────────────────────────
  console.log('🏭 Sala de extracción...');
  const SALA_ID = '00000000-0000-0000-0000-000000000001';
  await db.execute({
    sql: `INSERT OR IGNORE INTO salas_extraccion (id, nombre, cuit, direccion, capacidad_diaria_tambores, precio_por_kilo, comision_porcentaje)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [SALA_ID, 'Sala La Colmena S.R.L.', '30-71234567-9', 'Ruta 7 km 42, General Alvear, Mendoza', 80, 3200, 8.5],
  });

  // ─── Productores ─────────────────────────────────────────────
  console.log('👨‍🌾 Productores...');
  const productores = [
    { id: uuid(), nombre: 'Rodríguez, Carlos Alberto', cuit: '20-12345678-3', renapa: 'REN-001234', email: 'carlos@rodriguezapicola.com', telefono: '261-555-0101', direccion: 'Colonia Las Rosas, San Martín, Mendoza' },
    { id: uuid(), nombre: 'Giménez, María Laura', cuit: '27-23456789-4', renapa: 'REN-005678', email: 'mlaura.apicola@gmail.com', telefono: '261-555-0202', direccion: 'Ruta 40 km 1100, San Rafael, Mendoza' },
    { id: uuid(), nombre: 'Apícola Los Álamos S.A.', cuit: '30-34567890-2', renapa: 'REN-009012', email: 'admin@alosalamos.com.ar', telefono: '2627-555-0303', direccion: 'Paraje El Alamo, General Alvear, Mendoza' },
    { id: uuid(), nombre: 'Fernández, Diego Martín', cuit: '20-45678901-5', renapa: 'REN-003456', email: 'dfernandez.miel@hotmail.com', telefono: '261-555-0404', direccion: 'Colonia Bombal, San Martín, Mendoza' },
  ];

  for (const p of productores) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO productores (id, nombre, cuit, renapa, email, telefono, direccion) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [p.id, p.nombre, p.cuit, p.renapa, p.email, p.telefono, p.direccion],
    });
  }

  // ─── Apiarios ────────────────────────────────────────────────
  console.log('🐝 Apiarios...');
  const apiarios: { id: string; productor_id: string; nombre: string; ubicacion: string; cantidad_colmenas: number }[] = [];
  const apiarioData = [
    [productores[0].id, 'Apiario Norte', 'Colonia Las Rosas Lote 14, San Martín', 45],
    [productores[0].id, 'Apiario Sur', 'Ruta 40 km 890 desvío 3km, San Martín', 32],
    [productores[1].id, 'Apiario El Eucaliptal', 'Cañada del Río Atuel, San Rafael', 60],
    [productores[1].id, 'Apiario La Laguna', 'Paraje La Laguna, San Rafael', 28],
    [productores[2].id, 'Apiario Principal', 'Paraje El Álamo Lote 1, General Alvear', 120],
    [productores[2].id, 'Apiario Secundario', 'Paraje El Álamo Lote 5, General Alvear', 85],
    [productores[3].id, 'Apiario Bombal', 'Colonia Bombal Km 7, San Martín', 50],
  ];
  for (const [pid, nombre, ubicacion, colmenas] of apiarioData) {
    const id = uuid();
    apiarios.push({ id, productor_id: pid as string, nombre: nombre as string, ubicacion: ubicacion as string, cantidad_colmenas: colmenas as number });
    await db.execute({
      sql: `INSERT OR IGNORE INTO apiarios (id, productor_id, nombre, ubicacion, cantidad_colmenas) VALUES (?, ?, ?, ?, ?)`,
      args: [id, pid, nombre, ubicacion, colmenas],
    });
  }

  // ─── Usuarios ────────────────────────────────────────────────
  console.log('👤 Usuarios...');
  const adminId = uuid();
  const operadorId = uuid();
  await db.execute({
    sql: `INSERT OR IGNORE INTO usuarios (id, nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, ?, 'admin', 1)`,
    args: [adminId, 'Administrador', 'admin@apiario.local', hashPassword('admin123')],
  });
  await db.execute({
    sql: `INSERT OR IGNORE INTO usuarios (id, nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, ?, 'operador', 1)`,
    args: [operadorId, 'Juan Operador', 'operador@apiario.local', hashPassword('operador123')],
  });
  for (const p of productores) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO usuarios (id, nombre, email, password_hash, rol, productor_id, activo) VALUES (?, ?, ?, ?, 'productor', ?, 1)`,
      args: [uuid(), p.nombre, p.email, hashPassword('productor123'), p.id],
    });
  }

  // ─── Turnos ──────────────────────────────────────────────────
  console.log('📅 Turnos...');
  const turnos: string[] = [];
  const turnoData = [
    [productores[0].id, 15, 8, 15, 'completado'],
    [productores[1].id, 12, 9, 12, 'completado'],
    [productores[2].id, 10, 7, 10, 'completado'],
    [productores[3].id, 8, 8,  8, 'completado'],
    [productores[0].id, 5, 8,  5, 'completado'],
    [productores[2].id, 3, 7,  3, 'completado'],
    [productores[1].id, 0, 9, -1, 'en_curso'],   // hoy activo
    [productores[3].id, 1, 8,  1, 'completado'],
  ];
  for (const [pid, daysAgoIni, h, daysAgoFin, estado] of turnoData) {
    const id = uuid();
    turnos.push(id);
    const finStr = (daysAgoFin as number) >= 0 ? ts(daysAgoFin as number, 14) : null;
    await db.execute({
      sql: `INSERT OR IGNORE INTO turnos (id, productor_id, sala_id, fecha_inicio, fecha_fin, estado) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [id, pid, SALA_ID, ts(daysAgoIni as number, h as number), finStr, estado],
    });
  }

  // ─── DTEs ────────────────────────────────────────────────────
  console.log('📄 DTEs...');
  const dtes: { id: string; productor_id: string }[] = [];
  const dteData = [
    [productores[0].id, turnos[0], apiarios[0].id, 'DTE-2024-001', 15],
    [productores[0].id, turnos[0], apiarios[1].id, 'DTE-2024-002', 15],
    [productores[1].id, turnos[1], apiarios[2].id, 'DTE-2024-003', 12],
    [productores[2].id, turnos[2], apiarios[4].id, 'DTE-2024-004', 10],
    [productores[2].id, turnos[2], apiarios[5].id, 'DTE-2024-005', 10],
    [productores[3].id, turnos[3], apiarios[6].id, 'DTE-2024-006', 8],
    [productores[0].id, turnos[4], apiarios[0].id, 'DTE-2024-007', 5],
    [productores[2].id, turnos[5], apiarios[4].id, 'DTE-2024-008', 3],
    [productores[1].id, turnos[6], apiarios[2].id, 'DTE-2024-009', 0],
    [productores[3].id, turnos[7], apiarios[6].id, 'DTE-2024-010', 1],
  ];
  for (const [pid, turno_id, apiario_id, numero, days] of dteData) {
    const id = uuid();
    dtes.push({ id, productor_id: pid as string });
    const estado = (days as number) > 2 ? 'procesado' : 'sincronizado';
    await db.execute({
      sql: `INSERT OR IGNORE INTO dtes (id, productor_id, turno_id, numero_dte, fecha_emision, apiario_origen_id, estado) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [id, pid, turno_id, numero, ts(days as number), apiario_id, estado],
    });
  }

  // ─── Tambores ────────────────────────────────────────────────
  console.log('🪣 Tambores...');
  const tamboresProcessed: { id: string; peso_neto: number; productor_id: string; dias: number }[] = [];
  const tamboresEnSala: { id: string; productor_id: string }[] = [];

  // Helper: insert tambor procesado
  async function insertProcesado(dte: { id: string; productor_id: string }, qr: string, bruto: number, tara: number, dias: number, tipo: string, humedad: number, color: number) {
    const id = uuid();
    await db.execute({
      sql: `INSERT OR IGNORE INTO tambores (id, qr_code, productor_id, dte_id, peso_bruto, tara, estado, fecha_ingreso_sala, fecha_procesado, tipo_miel, humedad, color_pfund, hmf, diastasa)
            VALUES (?, ?, ?, ?, ?, ?, 'procesado', ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, qr, dte.productor_id, dte.id, bruto, tara, ts(dias + 1), ts(dias), tipo, humedad, color, +(Math.random() * 15 + 5).toFixed(1), +(Math.random() * 10 + 5).toFixed(1)],
    });
    tamboresProcessed.push({ id, peso_neto: bruto - tara, productor_id: dte.productor_id, dias });
  }

  // Tambores procesados — lote de hace 15 días (productor 0)
  for (let i = 1; i <= 6; i++) {
    await insertProcesado(dtes[0], `QR-ROD-${String(i).padStart(3, '0')}`, 310 + i * 2, 20, 14, 'multifloral', +(17 + Math.random()).toFixed(1), +(60 + i * 5));
  }
  for (let i = 7; i <= 10; i++) {
    await insertProcesado(dtes[1], `QR-ROD-${String(i).padStart(3, '0')}`, 305 + i, 20, 14, 'multifloral', +(17.5 + Math.random() * 0.5).toFixed(1), +(65 + i * 4));
  }

  // Tambores procesados — lote de hace 12 días (productor 1)
  for (let i = 1; i <= 8; i++) {
    await insertProcesado(dtes[2], `QR-GIM-${String(i).padStart(3, '0')}`, 320 + i * 3, 21, 11, 'eucalipto', +(16.5 + Math.random() * 0.8).toFixed(1), +(30 + i * 3));
  }

  // Tambores procesados — lote de hace 10 días (productor 2)
  for (let i = 1; i <= 12; i++) {
    await insertProcesado(dtes[3], `QR-ALA-${String(i).padStart(3, '0')}`, 295 + i * 2, 19, 9, 'multifloral', +(17.8 + Math.random() * 0.4).toFixed(1), +(75 + i * 2));
  }
  for (let i = 13; i <= 18; i++) {
    await insertProcesado(dtes[4], `QR-ALA-${String(i).padStart(3, '0')}`, 300 + i, 19, 9, 'pradera', +(18.0 + Math.random() * 0.3).toFixed(1), +(85 + i));
  }

  // Tambores procesados — lote de hace 8 días (productor 3)
  for (let i = 1; i <= 5; i++) {
    await insertProcesado(dtes[5], `QR-FER-${String(i).padStart(3, '0')}`, 308 + i * 2, 20, 7, 'citrus', +(16.8 + Math.random() * 0.5).toFixed(1), +(20 + i * 4));
  }

  // Tambores procesados — lote de hace 5 días (productor 0)
  for (let i = 11; i <= 16; i++) {
    await insertProcesado(dtes[6], `QR-ROD-${String(i).padStart(3, '0')}`, 315 + i, 20, 4, 'multifloral', +(17.2 + Math.random() * 0.5).toFixed(1), +(55 + i * 3));
  }

  // Tambores procesados recientes — hace 3 días (productor 2)
  for (let i = 19; i <= 22; i++) {
    await insertProcesado(dtes[7], `QR-ALA-${String(i).padStart(3, '0')}`, 290 + i, 19, 2, 'multifloral', +(17.0 + Math.random() * 0.5).toFixed(1), +(80 + i));
  }

  // Tambores EN SALA (sin procesar) — varios productores
  const enSalaData: [{ id: string; productor_id: string }, string, number][] = [
    [dtes[8], 'QR-GIM-009', 0],   // hoy — productor 1
    [dtes[8], 'QR-GIM-010', 0],
    [dtes[8], 'QR-GIM-011', 0],
    [dtes[9], 'QR-FER-006', 1],   // ayer — productor 3
    [dtes[9], 'QR-FER-007', 1],
    [dtes[7], 'QR-ALA-023', 4],   // 4 días — ALERTA!
    [dtes[7], 'QR-ALA-024', 4],   // 4 días — ALERTA!
  ];
  for (const [dte, qr, daysAgo] of enSalaData) {
    const id = uuid();
    const d = dte as typeof dtes[0];
    tamboresEnSala.push({ id, productor_id: d.productor_id });
    await db.execute({
      sql: `INSERT OR IGNORE INTO tambores (id, qr_code, productor_id, dte_id, estado, fecha_ingreso_sala) VALUES (?, ?, ?, ?, 'en_sala', ?)`,
      args: [id, qr, d.productor_id, d.id, ts(daysAgo as number)],
    });
  }

  // Tambores LLENOS (con DTE, no ingresados)
  for (let i = 1; i <= 4; i++) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO tambores (id, qr_code, productor_id, dte_id, estado) VALUES (?, ?, ?, ?, 'lleno')`,
      args: [uuid(), `QR-NUEVO-${String(i).padStart(3, '0')}`, productores[0].id, dtes[8].id],
    });
  }

  // ─── Liquidaciones ───────────────────────────────────────────
  console.log('💰 Liquidaciones...');

  // Agrupar tambores procesados por productor y lote de tiempo
  const mesInicio = new Date(); mesInicio.setDate(1); mesInicio.setHours(0,0,0,0);
  const mesFin = new Date(); mesFin.setDate(new Date(mesFin.getFullYear(), mesFin.getMonth()+1, 0).getDate()); mesFin.setHours(23,59,59,999);

  const liquidables = [
    { productor_id: productores[0].id, dias: [14, 4] },
    { productor_id: productores[1].id, dias: [11] },
    { productor_id: productores[2].id, dias: [9, 2] },
    { productor_id: productores[3].id, dias: [7] },
  ];

  for (const { productor_id, dias } of liquidables) {
    const tambs = tamboresProcessed.filter(t => t.productor_id === productor_id && dias.some(d => Math.abs(t.dias - d) <= 1));
    if (tambs.length === 0) continue;

    const total_kilos = +tambs.reduce((s, t) => s + t.peso_neto, 0).toFixed(3);
    const precio_por_kilo = 3200;
    const comision_porcentaje = 8.5;
    const subtotal = +(total_kilos * precio_por_kilo).toFixed(2);
    const monto_comision = +((subtotal * comision_porcentaje) / 100).toFixed(2);
    const total_a_pagar = +(subtotal - monto_comision).toFixed(2);
    const ret_iva = +((total_a_pagar * 10.5) / 100).toFixed(2);
    const ret_iibb = +((total_a_pagar * 3) / 100).toFixed(2);
    const ret_gan = +((total_a_pagar * 2) / 100).toFixed(2);
    const total_ret = +(ret_iva + ret_iibb + ret_gan).toFixed(2);
    const neto_final = +(total_a_pagar - total_ret).toFixed(2);
    const estado = Math.random() > 0.5 ? 'aprobada' : 'pendiente';
    const ids = tambs.map(t => t.id);

    await db.execute({
      sql: `INSERT OR IGNORE INTO liquidaciones
              (id, productor_id, sala_id, fecha_desde, fecha_hasta, total_kilos, precio_por_kilo,
               subtotal, comision_porcentaje, monto_comision, total_a_pagar,
               retencion_iva_porcentaje, retencion_iva,
               retencion_iibb_porcentaje, retencion_iibb,
               retencion_ganancias_porcentaje, retencion_ganancias,
               total_retenciones, neto_final, estado, tambores_ids)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        uuid(), productor_id, SALA_ID,
        mesInicio.toISOString(), mesFin.toISOString(),
        total_kilos, precio_por_kilo, subtotal,
        comision_porcentaje, monto_comision, total_a_pagar,
        10.5, ret_iva, 3, ret_iibb, 2, ret_gan,
        total_ret, neto_final, estado, JSON.stringify(ids),
      ],
    });
  }

  // ─── Lotes ───────────────────────────────────────────────────
  console.log('📦 Lotes...');
  const lote1Id = uuid();
  const lote2Id = uuid();
  await db.execute({
    sql: `INSERT OR IGNORE INTO lotes (id, sala_id, usuario_id, codigo, fecha, estado, observaciones) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [lote1Id, SALA_ID, operadorId, `LOT-${dateStr(14).replace(/-/g,'')}-001`, dateStr(14), 'cerrado', 'Lote multifloral Rodriguez + Giménez'],
  });
  await db.execute({
    sql: `INSERT OR IGNORE INTO lotes (id, sala_id, usuario_id, codigo, fecha, estado) VALUES (?, ?, ?, ?, ?, ?)`,
    args: [lote2Id, SALA_ID, operadorId, `LOT-${dateStr(0).replace(/-/g,'')}-001`, dateStr(0), 'abierto'],
  });

  // Tambores del lote 2 = los que están en sala hoy
  for (const t of tamboresEnSala.slice(0, 3)) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO lote_tambores (id, lote_id, tambor_id) VALUES (?, ?, ?)`,
      args: [uuid(), lote2Id, t.id],
    });
  }

  // ─── Precios ─────────────────────────────────────────────────
  console.log('💲 Precios diferenciados...');
  const preciosData = [
    { tipo_miel: null, productor_id: null, precio: 3200, desde: dateStr(60) },         // Base
    { tipo_miel: 'eucalipto', productor_id: null, precio: 3800, desde: dateStr(30) },   // Eucalipto vale más
    { tipo_miel: 'citrus', productor_id: null, precio: 3600, desde: dateStr(30) },
    { tipo_miel: 'multifloral', productor_id: productores[2].id, precio: 3100, desde: dateStr(30) }, // Acuerdo especial Los Álamos
    { tipo_miel: null, productor_id: productores[0].id, precio: 3250, desde: dateStr(15) },          // Acuerdo general Rodriguez
  ];
  for (const p of preciosData) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO precios_miel (id, sala_id, tipo_miel, productor_id, precio_por_kilo, vigente_desde) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [uuid(), SALA_ID, p.tipo_miel, p.productor_id ?? null, p.precio, p.desde],
    });
  }

  // ─── Audit log ───────────────────────────────────────────────
  console.log('📋 Audit log...');
  const auditEntries = [
    { accion: 'crear', entidad: 'productor', nombre: 'Administrador', msg: { nombre: productores[0].nombre } },
    { accion: 'crear', entidad: 'turno', nombre: 'Administrador', msg: { productor: 'Rodríguez, Carlos' } },
    { accion: 'crear', entidad: 'liquidacion', nombre: 'Juan Operador', msg: { total_kilos: 1456.2, neto_final: 3842110 } },
    { accion: 'aprobar', entidad: 'liquidacion', nombre: 'Administrador', msg: {} },
    { accion: 'crear', entidad: 'lote', nombre: 'Juan Operador', msg: { codigo: `LOT-${dateStr(14).replace(/-/g,'')}-001` } },
    { accion: 'cerrar', entidad: 'lote', nombre: 'Juan Operador', msg: {} },
  ];
  for (const e of auditEntries) {
    await db.execute({
      sql: `INSERT INTO audit_log (id, usuario_nombre, accion, entidad, datos_nuevos) VALUES (?, ?, ?, ?, ?)`,
      args: [uuid(), e.nombre, e.accion, e.entidad, JSON.stringify(e.msg)],
    });
  }

  // ─── Summary ─────────────────────────────────────────────────
  const [p, a, t, l, liq, lotes, prec, usr, audit] = await Promise.all([
    db.execute('SELECT COUNT(*) AS c FROM productores'),
    db.execute('SELECT COUNT(*) AS c FROM apiarios'),
    db.execute('SELECT COUNT(*) AS c FROM tambores'),
    db.execute('SELECT COUNT(*) AS c FROM liquidaciones'),
    db.execute('SELECT COUNT(*) AS c FROM lotes'),
    db.execute('SELECT COUNT(*) AS c FROM precios_miel'),
    db.execute('SELECT COUNT(*) AS c FROM usuarios'),
    db.execute('SELECT COUNT(*) AS c FROM audit_log'),
    db.execute('SELECT estado, COUNT(*) AS c FROM tambores GROUP BY estado'),
  ]);

  console.log('\n✅ Seed completado:\n');
  console.log(`   👤 Usuarios:      ${prec.rows[0]?.c ?? 0} (admin@apiario.local / admin123)`);
  console.log(`   👨‍🌾 Productores:   ${p.rows[0]?.c}`);
  console.log(`   🐝 Apiarios:      ${a.rows[0]?.c}`);
  console.log(`   🪣 Tambores:      ${t.rows[0]?.c}`);
  console.log(`   📦 Lotes:         ${lotes.rows[0]?.c}`);
  console.log(`   💰 Liquidaciones: ${l.rows[0]?.c}`);
  console.log(`   💲 Precios:       ${liq.rows[0]?.c}`);
  console.log(`   📋 Audit log:     ${audit.rows[0]?.c}`);
  console.log(`\n   Tambores por estado:`);
  for (const row of lotes.rows) {
    console.log(`     ${row.estado}: ${row.c}`);
  }
  console.log('\n   Credenciales de acceso:');
  console.log('     admin@apiario.local       → admin123');
  console.log('     operador@apiario.local    → operador123');
  console.log('     <email del productor>     → productor123\n');
}

run().catch(console.error).finally(() => process.exit(0));
