import { supabase } from '@/lib/supabase';
import type { LiquidacionResumen } from '@/types';

interface LiquidacionParams {
  productor_id: string;
  sala_id: string;
  fecha_desde: Date;
  fecha_hasta: Date;
}

interface TamborRow {
  id: string;
  peso_neto: number;
}

export async function generarLiquidacion(
  params: LiquidacionParams
): Promise<LiquidacionResumen> {
  const { productor_id, sala_id, fecha_desde, fecha_hasta } = params;

  const { data: salaData, error: salaError } = await supabase
    .from('salas_extraccion')
    .select('precio_por_kilo, comision_porcentaje')
    .eq('id', sala_id)
    .single();

  if (salaError || !salaData) {
    throw new Error(`Sala no encontrada: ${salaError?.message}`);
  }

  const { data: tambores, error: tamborError } = await supabase
    .from('tambores')
    .select('id, peso_neto')
    .eq('productor_id', productor_id)
    .eq('estado', 'procesado')
    .gte('fecha_procesado', fecha_desde.toISOString())
    .lte('fecha_procesado', fecha_hasta.toISOString())
    .not('peso_neto', 'is', null);

  if (tamborError) {
    throw new Error(`Error al obtener tambores: ${tamborError.message}`);
  }

  const rows = (tambores ?? []) as TamborRow[];

  if (rows.length === 0) {
    throw new Error('No hay tambores procesados en el período indicado.');
  }

  const total_kilos = rows.reduce((sum, t) => sum + (t.peso_neto ?? 0), 0);
  const precio_por_kilo = Number(salaData.precio_por_kilo);
  const comision_porcentaje = Number(salaData.comision_porcentaje);

  const subtotal = parseFloat((total_kilos * precio_por_kilo).toFixed(2));
  const monto_comision = parseFloat(
    ((subtotal * comision_porcentaje) / 100).toFixed(2)
  );
  const total_a_pagar = parseFloat((subtotal - monto_comision).toFixed(2));
  const retencion_iva = 0;
  const retencion_iibb = 0;
  const retencion_ganancias = 0;
  const total_retenciones = 0;
  const neto_final = total_a_pagar;

  const tambores_ids = rows.map((t) => t.id);

  const { data: liquidacion, error: insertError } = await supabase
    .from('liquidaciones')
    .insert({
      productor_id,
      sala_id,
      fecha_desde: fecha_desde.toISOString(),
      fecha_hasta: fecha_hasta.toISOString(),
      total_kilos,
      precio_por_kilo,
      subtotal,
      comision_porcentaje,
      monto_comision,
      total_a_pagar,
      estado: 'pendiente',
      tambores_ids,
    })
    .select('id')
    .single();

  if (insertError || !liquidacion) {
    throw new Error(`Error al crear liquidación: ${insertError?.message}`);
  }

  return {
    liquidacion_id: liquidacion.id,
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
    cantidad_tambores: rows.length,
    tambores_ids,
  };
}

export async function obtenerLiquidacionesPendientes(sala_id?: string) {
  let query = supabase
    .from('liquidaciones')
    .select(
      `
      *,
      productor:productores(id, nombre, cuit),
      sala:salas_extraccion(id, nombre)
    `
    )
    .eq('estado', 'pendiente')
    .order('created_at', { ascending: false });

  if (sala_id) {
    query = query.eq('sala_id', sala_id);
  }

  const { data, error } = await query;

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function aprobarLiquidacion(liquidacion_id: string) {
  const { data, error } = await supabase
    .from('liquidaciones')
    .update({ estado: 'aprobada' })
    .eq('id', liquidacion_id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}
