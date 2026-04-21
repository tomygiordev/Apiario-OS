PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS productores (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  cuit TEXT NOT NULL UNIQUE,
  renapa TEXT,
  email TEXT,
  telefono TEXT,
  direccion TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS salas_extraccion (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  cuit TEXT NOT NULL UNIQUE,
  direccion TEXT,
  capacidad_diaria_tambores INTEGER NOT NULL DEFAULT 100,
  precio_por_kilo REAL NOT NULL DEFAULT 0,
  comision_porcentaje REAL NOT NULL DEFAULT 10.0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS apiarios (
  id TEXT PRIMARY KEY,
  productor_id TEXT NOT NULL REFERENCES productores(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  ubicacion TEXT,
  cantidad_colmenas INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS turnos (
  id TEXT PRIMARY KEY,
  productor_id TEXT NOT NULL REFERENCES productores(id) ON DELETE RESTRICT,
  sala_id TEXT NOT NULL REFERENCES salas_extraccion(id) ON DELETE RESTRICT,
  fecha_inicio TEXT NOT NULL,
  fecha_fin TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'en_curso', 'completado', 'cancelado')),
  observaciones TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS dtes (
  id TEXT PRIMARY KEY,
  productor_id TEXT NOT NULL REFERENCES productores(id) ON DELETE RESTRICT,
  turno_id TEXT REFERENCES turnos(id) ON DELETE SET NULL,
  numero_dte TEXT NOT NULL UNIQUE,
  fecha_emision TEXT NOT NULL,
  apiario_origen_id TEXT REFERENCES apiarios(id) ON DELETE SET NULL,
  estado TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'sincronizado', 'procesado')),
  payload_offline TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS tambores (
  id TEXT PRIMARY KEY,
  qr_code TEXT NOT NULL UNIQUE,
  productor_id TEXT NOT NULL REFERENCES productores(id) ON DELETE RESTRICT,
  dte_id TEXT REFERENCES dtes(id) ON DELETE SET NULL,
  turno_id TEXT REFERENCES turnos(id) ON DELETE SET NULL,
  peso_bruto REAL,
  tara REAL,
  peso_neto REAL GENERATED ALWAYS AS (
    CASE WHEN peso_bruto IS NOT NULL AND tara IS NOT NULL THEN peso_bruto - tara ELSE NULL END
  ) STORED,
  estado TEXT NOT NULL DEFAULT 'vacio' CHECK (estado IN ('vacio', 'lleno', 'en_sala', 'procesado')),
  fecha_ingreso_sala TEXT,
  fecha_procesado TEXT,
  -- Análisis de calidad (se completa al procesar)
  humedad REAL,
  color_pfund REAL,
  hmf REAL,
  diastasa REAL,
  tipo_miel TEXT,
  observaciones_calidad TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS liquidaciones (
  id TEXT PRIMARY KEY,
  productor_id TEXT NOT NULL REFERENCES productores(id) ON DELETE RESTRICT,
  sala_id TEXT NOT NULL REFERENCES salas_extraccion(id) ON DELETE RESTRICT,
  fecha_desde TEXT NOT NULL,
  fecha_hasta TEXT NOT NULL,
  total_kilos REAL NOT NULL DEFAULT 0,
  precio_por_kilo REAL NOT NULL,
  subtotal REAL NOT NULL DEFAULT 0,
  comision_porcentaje REAL NOT NULL,
  monto_comision REAL NOT NULL DEFAULT 0,
  total_a_pagar REAL NOT NULL DEFAULT 0,
  -- Retenciones impositivas
  retencion_iva_porcentaje REAL NOT NULL DEFAULT 0,
  retencion_iva REAL NOT NULL DEFAULT 0,
  retencion_iibb_porcentaje REAL NOT NULL DEFAULT 0,
  retencion_iibb REAL NOT NULL DEFAULT 0,
  retencion_ganancias_porcentaje REAL NOT NULL DEFAULT 0,
  retencion_ganancias REAL NOT NULL DEFAULT 0,
  total_retenciones REAL NOT NULL DEFAULT 0,
  neto_final REAL NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'pagada')),
  tambores_ids TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_apiarios_productor_id ON apiarios(productor_id);
CREATE INDEX IF NOT EXISTS idx_turnos_productor_id ON turnos(productor_id);
CREATE INDEX IF NOT EXISTS idx_turnos_sala_id ON turnos(sala_id);
CREATE INDEX IF NOT EXISTS idx_turnos_fecha_inicio ON turnos(fecha_inicio);
CREATE INDEX IF NOT EXISTS idx_dtes_productor_id ON dtes(productor_id);
CREATE INDEX IF NOT EXISTS idx_tambores_productor_id ON tambores(productor_id);
CREATE INDEX IF NOT EXISTS idx_tambores_estado ON tambores(estado);
CREATE INDEX IF NOT EXISTS idx_tambores_qr_code ON tambores(qr_code);
CREATE INDEX IF NOT EXISTS idx_liquidaciones_productor_id ON liquidaciones(productor_id);
CREATE INDEX IF NOT EXISTS idx_liquidaciones_estado ON liquidaciones(estado);

CREATE TRIGGER IF NOT EXISTS trg_productores_updated_at
  AFTER UPDATE ON productores
  BEGIN UPDATE productores SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_salas_updated_at
  AFTER UPDATE ON salas_extraccion
  BEGIN UPDATE salas_extraccion SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_apiarios_updated_at
  AFTER UPDATE ON apiarios
  BEGIN UPDATE apiarios SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_turnos_updated_at
  AFTER UPDATE ON turnos
  BEGIN UPDATE turnos SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_dtes_updated_at
  AFTER UPDATE ON dtes
  BEGIN UPDATE dtes SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_tambores_updated_at
  AFTER UPDATE ON tambores
  BEGIN UPDATE tambores SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_liquidaciones_updated_at
  AFTER UPDATE ON liquidaciones
  BEGIN UPDATE liquidaciones SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

-- ═══════════════════════════════════════════════════
-- P2: Autenticación
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'operador' CHECK (rol IN ('admin', 'operador', 'productor')),
  productor_id TEXT REFERENCES productores(id) ON DELETE SET NULL,
  activo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON usuarios(rol);

CREATE TRIGGER IF NOT EXISTS trg_usuarios_updated_at
  AFTER UPDATE ON usuarios
  BEGIN UPDATE usuarios SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TABLE IF NOT EXISTS sesiones (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario_id ON sesiones(usuario_id);

-- ═══════════════════════════════════════════════════
-- P2: Lotes de procesamiento
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS lotes (
  id TEXT PRIMARY KEY,
  sala_id TEXT NOT NULL REFERENCES salas_extraccion(id) ON DELETE RESTRICT,
  usuario_id TEXT REFERENCES usuarios(id) ON DELETE SET NULL,
  codigo TEXT NOT NULL UNIQUE,
  fecha TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto', 'cerrado', 'cancelado')),
  observaciones TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_lotes_sala_id ON lotes(sala_id);
CREATE INDEX IF NOT EXISTS idx_lotes_estado ON lotes(estado);
CREATE INDEX IF NOT EXISTS idx_lotes_fecha ON lotes(fecha);

CREATE TRIGGER IF NOT EXISTS trg_lotes_updated_at
  AFTER UPDATE ON lotes
  BEGIN UPDATE lotes SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

CREATE TABLE IF NOT EXISTS lote_tambores (
  id TEXT PRIMARY KEY,
  lote_id TEXT NOT NULL REFERENCES lotes(id) ON DELETE CASCADE,
  tambor_id TEXT NOT NULL REFERENCES tambores(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(lote_id, tambor_id)
);

CREATE INDEX IF NOT EXISTS idx_lote_tambores_lote_id ON lote_tambores(lote_id);
CREATE INDEX IF NOT EXISTS idx_lote_tambores_tambor_id ON lote_tambores(tambor_id);

-- ═══════════════════════════════════════════════════
-- P3: Precio diferenciado
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS precios_miel (
  id TEXT PRIMARY KEY,
  sala_id TEXT NOT NULL REFERENCES salas_extraccion(id) ON DELETE CASCADE,
  tipo_miel TEXT,
  productor_id TEXT REFERENCES productores(id) ON DELETE CASCADE,
  precio_por_kilo REAL NOT NULL,
  vigente_desde TEXT NOT NULL,
  vigente_hasta TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_precios_miel_sala_id ON precios_miel(sala_id);
CREATE INDEX IF NOT EXISTS idx_precios_miel_tipo ON precios_miel(tipo_miel);

CREATE TRIGGER IF NOT EXISTS trg_precios_miel_updated_at
  AFTER UPDATE ON precios_miel
  BEGIN UPDATE precios_miel SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id; END;

-- ═══════════════════════════════════════════════════
-- P3: Auditoría
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  usuario_id TEXT REFERENCES usuarios(id) ON DELETE SET NULL,
  usuario_nombre TEXT,
  accion TEXT NOT NULL,
  entidad TEXT NOT NULL,
  entidad_id TEXT,
  datos_anteriores TEXT,
  datos_nuevos TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_log_entidad ON audit_log(entidad, entidad_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_usuario ON audit_log(usuario_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at);
