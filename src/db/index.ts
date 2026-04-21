import { createClient, type Client } from '@libsql/client';
import { readFileSync } from 'fs';
import { join } from 'path';

const DB_URL = process.env.SQLITE_DB_PATH
  ? `file:${process.env.SQLITE_DB_PATH}`
  : 'file:apiario.db';

let client: Client | null = null;
let initialized = false;

// Columns added after initial release — ALTER TABLE for existing DBs
const MIGRATIONS: string[] = [
  // P0: RENAPA on productores
  'ALTER TABLE productores ADD COLUMN renapa TEXT',
  // P1: Quality analysis on tambores
  'ALTER TABLE tambores ADD COLUMN humedad REAL',
  'ALTER TABLE tambores ADD COLUMN color_pfund REAL',
  'ALTER TABLE tambores ADD COLUMN hmf REAL',
  'ALTER TABLE tambores ADD COLUMN diastasa REAL',
  'ALTER TABLE tambores ADD COLUMN tipo_miel TEXT',
  'ALTER TABLE tambores ADD COLUMN observaciones_calidad TEXT',
  // P1: Tax retentions on liquidaciones
  'ALTER TABLE liquidaciones ADD COLUMN retencion_iva_porcentaje REAL NOT NULL DEFAULT 0',
  'ALTER TABLE liquidaciones ADD COLUMN retencion_iva REAL NOT NULL DEFAULT 0',
  'ALTER TABLE liquidaciones ADD COLUMN retencion_iibb_porcentaje REAL NOT NULL DEFAULT 0',
  'ALTER TABLE liquidaciones ADD COLUMN retencion_iibb REAL NOT NULL DEFAULT 0',
  'ALTER TABLE liquidaciones ADD COLUMN retencion_ganancias_porcentaje REAL NOT NULL DEFAULT 0',
  'ALTER TABLE liquidaciones ADD COLUMN retencion_ganancias REAL NOT NULL DEFAULT 0',
  'ALTER TABLE liquidaciones ADD COLUMN total_retenciones REAL NOT NULL DEFAULT 0',
  'ALTER TABLE liquidaciones ADD COLUMN neto_final REAL NOT NULL DEFAULT 0',
];

async function runMigrations(db: Client): Promise<void> {
  for (const sql of MIGRATIONS) {
    try {
      await db.execute(sql);
    } catch {
      // Column already exists — safe to ignore
    }
  }
}

export async function getDb(): Promise<Client> {
  if (!client) {
    client = createClient({ url: DB_URL });
  }

  if (!initialized) {
    const schema = readFileSync(join(process.cwd(), 'src/db/schema.sql'), 'utf-8');
    await client.executeMultiple(schema);
    await runMigrations(client);
    initialized = true;
  }

  return client;
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function now(): string {
  return new Date().toISOString();
}
