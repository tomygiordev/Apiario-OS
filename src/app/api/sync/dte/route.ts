import { NextRequest, NextResponse } from 'next/server';
import { getDb, generateId, now } from '@/db';
import type { DteOfflinePayload } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const payload: DteOfflinePayload = await request.json();

    if (!payload.dte_id || !payload.numero_dte || !payload.productor_id) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios: dte_id, numero_dte, productor_id' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const timestamp = now();

    // Upsert DTE
    await db.execute({
      sql: `INSERT INTO dtes (id, productor_id, turno_id, numero_dte, fecha_emision, apiario_origen_id, estado, payload_offline, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'sincronizado', ?, ?, ?)
            ON CONFLICT(numero_dte) DO UPDATE SET
              estado = 'sincronizado',
              payload_offline = excluded.payload_offline,
              updated_at = excluded.updated_at`,
      args: [
        payload.dte_id,
        payload.productor_id,
        payload.turno_id ?? null,
        payload.numero_dte,
        payload.fecha_emision,
        payload.apiario_origen_id ?? null,
        JSON.stringify(payload),
        timestamp,
        timestamp,
      ],
    });

    // Upsert tambores from QR codes
    if (payload.qr_codes.length > 0) {
      await db.batch(
        payload.qr_codes.map((qr) => ({
          sql: `INSERT INTO tambores (id, qr_code, productor_id, dte_id, turno_id, estado, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, 'lleno', ?, ?)
                ON CONFLICT(qr_code) DO UPDATE SET
                  dte_id     = excluded.dte_id,
                  turno_id   = excluded.turno_id,
                  estado     = CASE WHEN tambores.estado IN ('en_sala', 'procesado') THEN tambores.estado ELSE excluded.estado END,
                  updated_at = excluded.updated_at`,
          args: [
            generateId(),
            qr,
            payload.productor_id,
            payload.dte_id,
            payload.turno_id ?? null,
            timestamp,
            timestamp,
          ],
        })),
        'write'
      );
    }

    return NextResponse.json({ ok: true, dte_id: payload.dte_id });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error interno';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
