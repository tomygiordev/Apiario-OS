export type UsuarioRol = 'admin' | 'operador' | 'productor';
export type TamborEstado = 'vacio' | 'lleno' | 'en_sala' | 'procesado';
export type DteEstado = 'borrador' | 'sincronizado' | 'procesado';
export type TurnoEstado = 'pendiente' | 'en_curso' | 'completado' | 'cancelado';
export type LiquidacionEstado = 'pendiente' | 'aprobada' | 'pagada';
export type LoteEstado = 'abierto' | 'cerrado' | 'cancelado';

export interface Productor {
  id: string;
  nombre: string;
  cuit: string;
  renapa?: string;
  email?: string;
  telefono?: string;
  direccion?: string;
  created_at: string;
  updated_at: string;
}

export interface SalaExtraccion {
  id: string;
  nombre: string;
  cuit: string;
  direccion?: string;
  capacidad_diaria_tambores: number;
  precio_por_kilo: number;
  comision_porcentaje: number;
  created_at: string;
  updated_at: string;
}

export interface Apiario {
  id: string;
  productor_id: string;
  nombre: string;
  ubicacion?: string;
  cantidad_colmenas: number;
  created_at: string;
  updated_at: string;
}

export interface Turno {
  id: string;
  productor_id: string;
  sala_id: string;
  fecha_inicio: string;
  fecha_fin?: string;
  estado: TurnoEstado;
  observaciones?: string;
  created_at: string;
  updated_at: string;
  productor?: Productor;
  sala?: SalaExtraccion;
}

export interface Dte {
  id: string;
  productor_id: string;
  turno_id?: string;
  numero_dte: string;
  fecha_emision: string;
  apiario_origen_id?: string;
  estado: DteEstado;
  payload_offline?: DteOfflinePayload;
  created_at: string;
  updated_at: string;
  // Joins
  productor?: Productor;
  apiario?: Apiario;
  cantidad_tambores?: number;
}

export interface Tambor {
  id: string;
  qr_code: string;
  productor_id: string;
  dte_id?: string;
  turno_id?: string;
  peso_bruto?: number;
  tara?: number;
  peso_neto?: number;
  estado: TamborEstado;
  fecha_ingreso_sala?: string;
  fecha_procesado?: string;
  // Análisis de calidad
  humedad?: number;
  color_pfund?: number;
  hmf?: number;
  diastasa?: number;
  tipo_miel?: string;
  observaciones_calidad?: string;
  created_at: string;
  updated_at: string;
  // Joins
  productor?: Productor;
}

export interface Liquidacion {
  id: string;
  productor_id: string;
  sala_id: string;
  fecha_desde: string;
  fecha_hasta: string;
  total_kilos: number;
  precio_por_kilo: number;
  subtotal: number;
  comision_porcentaje: number;
  monto_comision: number;
  total_a_pagar: number;
  // Retenciones impositivas
  retencion_iva_porcentaje: number;
  retencion_iva: number;
  retencion_iibb_porcentaje: number;
  retencion_iibb: number;
  retencion_ganancias_porcentaje: number;
  retencion_ganancias: number;
  total_retenciones: number;
  neto_final: number;
  estado: LiquidacionEstado;
  tambores_ids: string[];
  created_at: string;
  updated_at: string;
  productor?: Productor;
  sala?: SalaExtraccion;
}

export interface DteOfflinePayload {
  dte_id: string;
  numero_dte: string;
  productor_id: string;
  turno_id?: string;
  apiario_origen_id?: string;
  fecha_emision: string;
  qr_codes: string[];
  synced: boolean;
  created_at: string;
}

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: UsuarioRol;
  productor_id?: string;
  activo: boolean;
  created_at: string;
  updated_at: string;
  productor?: Productor;
}

export interface Lote {
  id: string;
  sala_id: string;
  usuario_id?: string;
  codigo: string;
  fecha: string;
  estado: LoteEstado;
  observaciones?: string;
  created_at: string;
  updated_at: string;
  usuario?: { id: string; nombre: string };
  cantidad_tambores?: number;
}

export interface PrecioMiel {
  id: string;
  sala_id: string;
  tipo_miel?: string;
  productor_id?: string;
  precio_por_kilo: number;
  vigente_desde: string;
  vigente_hasta?: string;
  created_at: string;
  updated_at: string;
  productor?: Productor;
}

export interface AuditLogEntry {
  id: string;
  usuario_id?: string;
  usuario_nombre?: string;
  accion: string;
  entidad: string;
  entidad_id?: string;
  datos_anteriores?: string;
  datos_nuevos?: string;
  created_at: string;
}

export interface LiquidacionResumen {
  liquidacion_id: string;
  productor_id: string;
  total_kilos: number;
  precio_por_kilo: number;
  subtotal: number;
  comision_porcentaje: number;
  monto_comision: number;
  total_a_pagar: number;
  retencion_iva: number;
  retencion_iibb: number;
  retencion_ganancias: number;
  total_retenciones: number;
  neto_final: number;
  cantidad_tambores: number;
  tambores_ids: string[];
}
