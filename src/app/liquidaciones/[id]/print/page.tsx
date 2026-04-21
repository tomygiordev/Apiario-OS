import { getLiquidacion, getTamboresDeLiquidacion } from '@/app/actions/liquidaciones';
import { getSala } from '@/app/actions/salas';
import { notFound } from 'next/navigation';

const SALA_ID = process.env.NEXT_PUBLIC_SALA_ID!;

function fmt(v: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 }).format(v);
}

function fmtKg(v: number) {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default async function PrintLiquidacion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [liq, sala] = await Promise.all([getLiquidacion(id), getSala(SALA_ID)]);

  if (!liq) notFound();

  const tambores = await getTamboresDeLiquidacion(id);

  return (
    <html lang="es">
      <head>
        <title>Liquidación — {liq.productor?.nombre ?? liq.productor_id}</title>
        <style>{`
          @media print {
            @page { margin: 1.5cm; size: A4; }
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .no-print { display: none !important; }
          }
          body {
            font-family: 'Barlow', system-ui, sans-serif;
            color: #2E2518;
            background: #fff;
            margin: 0;
            padding: 2rem;
            font-size: 13px;
            line-height: 1.5;
          }
          .mono { font-family: 'JetBrains Mono', Consolas, monospace; }
          h1 { font-size: 1.4rem; margin: 0; }
          h2 { font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.15em; color: #6B5740; margin: 1.5rem 0 0.5rem; border-bottom: 2px solid #C4B49C; padding-bottom: 0.25rem; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #8B7355; padding: 6px 8px; border-bottom: 2px solid #C4B49C; }
          td { padding: 5px 8px; border-bottom: 1px solid #EDE6D8; }
          .text-right { text-align: right; }
          .bold { font-weight: 700; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1.5rem; border-bottom: 3px solid #2E2518; padding-bottom: 1rem; }
          .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem 2rem; }
          .info-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #8B7355; }
          .totals { margin-top: 1rem; border-top: 2px solid #2E2518; padding-top: 0.75rem; }
          .total-row { display: flex; justify-content: space-between; padding: 3px 0; }
          .total-final { font-size: 1.1rem; font-weight: 700; border-top: 2px solid #2E2518; padding-top: 0.5rem; margin-top: 0.5rem; }
          .signatures { display: flex; justify-content: space-between; margin-top: 4rem; }
          .sig-line { width: 200px; border-top: 1px solid #2E2518; padding-top: 0.25rem; font-size: 11px; color: #6B5740; text-align: center; }
          .btn-print { position: fixed; top: 1rem; right: 1rem; background: #2E2518; color: #F5F0E8; border: none; padding: 0.5rem 1.25rem; cursor: pointer; font-family: inherit; font-size: 13px; }
          .btn-print:hover { background: #4A3C2C; }
        `}</style>
      </head>
      <body>
        <button id="print-button" className="btn-print no-print" type="button">Imprimir</button>
        <script
          dangerouslySetInnerHTML={{
            __html: "document.getElementById('print-button')?.addEventListener('click', function () { window.print(); });",
          }}
        />

        <div className="header">
          <div>
            <h1>Liquidación de Miel</h1>
            <p className="mono" style={{ fontSize: '11px', color: '#8B7355', marginTop: '4px' }}>
              ID: {liq.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            {sala && <p className="bold">{sala.nombre}</p>}
            {sala && <p className="mono" style={{ fontSize: '11px' }}>CUIT: {sala.cuit}</p>}
            <p style={{ fontSize: '11px', color: '#8B7355' }}>
              Generada: {fmtDate(liq.created_at)}
            </p>
          </div>
        </div>

        <h2>Datos del Productor</h2>
        <div className="info-grid">
          <div>
            <p className="info-label">Nombre / Razón Social</p>
            <p className="bold">{liq.productor?.nombre}</p>
          </div>
          <div>
            <p className="info-label">CUIT</p>
            <p className="mono">{liq.productor?.cuit}</p>
          </div>
          {liq.productor?.renapa && (
            <div>
              <p className="info-label">RENAPA</p>
              <p className="mono">{liq.productor.renapa}</p>
            </div>
          )}
          <div>
            <p className="info-label">Período</p>
            <p className="mono">{fmtDate(liq.fecha_desde)} — {fmtDate(liq.fecha_hasta)}</p>
          </div>
        </div>

        <h2>Detalle de Tambores ({tambores.length})</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>QR Code</th>
              <th className="text-right">Peso Neto (kg)</th>
              <th className="text-right">Humedad %</th>
              <th>Color</th>
              <th>Tipo</th>
            </tr>
          </thead>
          <tbody>
            {tambores.map((t, i) => (
              <tr key={t.id}>
                <td className="mono">{i + 1}</td>
                <td className="mono bold">{t.qr_code}</td>
                <td className="text-right mono">{t.peso_neto !== null ? fmtKg(t.peso_neto) : '—'}</td>
                <td className="text-right mono">{t.humedad !== null ? `${t.humedad}%` : '—'}</td>
                <td className="mono">{t.color_pfund !== null ? `${t.color_pfund} mm` : '—'}</td>
                <td>{t.tipo_miel ?? '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: '2px solid #C4B49C' }}>
              <td colSpan={2} className="bold">Total</td>
              <td className="text-right mono bold">{fmtKg(liq.total_kilos)} kg</td>
              <td colSpan={3}></td>
            </tr>
          </tfoot>
        </table>

        <h2>Liquidación</h2>
        <div className="totals">
          <div className="total-row">
            <span>{fmtKg(liq.total_kilos)} kg × {fmt(liq.precio_por_kilo)}/kg</span>
            <span className="mono bold">{fmt(liq.subtotal)}</span>
          </div>
          <div className="total-row">
            <span>Comisión sala ({liq.comision_porcentaje}%)</span>
            <span className="mono" style={{ color: '#A84D33' }}>-{fmt(liq.monto_comision)}</span>
          </div>
          <div className="total-row bold" style={{ borderTop: '1px solid #C4B49C', paddingTop: '4px', marginTop: '4px' }}>
            <span>Subtotal a pagar</span>
            <span className="mono">{fmt(liq.total_a_pagar)}</span>
          </div>

          {liq.total_retenciones > 0 && (
            <>
              {liq.retencion_iva > 0 && (
                <div className="total-row" style={{ fontSize: '12px' }}>
                  <span>Retención IVA ({liq.retencion_iva_porcentaje}%)</span>
                  <span className="mono" style={{ color: '#A84D33' }}>-{fmt(liq.retencion_iva)}</span>
                </div>
              )}
              {liq.retencion_iibb > 0 && (
                <div className="total-row" style={{ fontSize: '12px' }}>
                  <span>Retención IIBB ({liq.retencion_iibb_porcentaje}%)</span>
                  <span className="mono" style={{ color: '#A84D33' }}>-{fmt(liq.retencion_iibb)}</span>
                </div>
              )}
              {liq.retencion_ganancias > 0 && (
                <div className="total-row" style={{ fontSize: '12px' }}>
                  <span>Retención Ganancias ({liq.retencion_ganancias_porcentaje}%)</span>
                  <span className="mono" style={{ color: '#A84D33' }}>-{fmt(liq.retencion_ganancias)}</span>
                </div>
              )}
            </>
          )}

          <div className="total-row total-final">
            <span>NETO FINAL A PAGAR</span>
            <span className="mono">{fmt(liq.neto_final || liq.total_a_pagar)}</span>
          </div>
        </div>

        <div className="signatures">
          <div className="sig-line">Firma Sala</div>
          <div className="sig-line">Firma Productor</div>
        </div>
      </body>
    </html>
  );
}
