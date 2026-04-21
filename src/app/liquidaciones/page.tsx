'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Liquidacion, Productor } from '@/types';
import { getLiquidaciones, aprobarLiquidacion, pagarLiquidacion } from '@/app/actions/liquidaciones';
import { getProductores } from '@/app/actions/productores';

type FiltroEstado = 'todos' | Liquidacion['estado'];

const ESTADO_BADGE: Record<Liquidacion['estado'], string> = {
  pendiente: 'border-honey-500 bg-honey-400/10 text-honey-600',
  aprobada: 'border-field-500 bg-field-500/10 text-field-600',
  pagada: 'border-bark-600 bg-bark-700 text-cream',
};

function formatKilos(k: number) {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(k);
}

function formatCurrency(v: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0 }).format(v);
}

function formatFecha(iso: string) {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export default function LiquidacionesPage() {
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[]>([]);
  const [productores, setProductores] = useState<Productor[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [filtroProductor, setFiltroProductor] = useState('');
  const [procesando, setProcesando] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchLiquidaciones = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getLiquidaciones({
        estado: filtroEstado === 'todos' ? undefined : filtroEstado,
        productor_id: filtroProductor || undefined,
      });
      setLiquidaciones(data);
    } finally {
      setLoading(false);
    }
  }, [filtroEstado, filtroProductor]);

  useEffect(() => {
    fetchLiquidaciones();
    getProductores().then(setProductores);
  }, [fetchLiquidaciones]);

  async function handleAprobar(id: string) {
    setProcesando(id);
    try {
      await aprobarLiquidacion(id);
      await fetchLiquidaciones();
    } finally {
      setProcesando(null);
    }
  }

  async function handlePagar(id: string) {
    setProcesando(id);
    try {
      await pagarLiquidacion(id);
      await fetchLiquidaciones();
    } finally {
      setProcesando(null);
    }
  }

  const totalKilos = liquidaciones.reduce((s, l) => s + l.total_kilos, 0);
  const totalPagar = liquidaciones.reduce((s, l) => s + (l.neto_final || l.total_a_pagar), 0);

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-cream">Liquidaciones</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400 mt-0.5">
              Historial completo
            </p>
          </div>
          {!loading && liquidaciones.length > 0 && (
            <div className="flex gap-4 text-right">
              <div className="stat-block text-center">
                <p className="font-mono text-base font-bold text-honey-400">{formatKilos(totalKilos)}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-bark-400">kg total</p>
              </div>
              <div className="stat-block text-center">
                <p className="font-mono text-base font-bold text-cream">{formatCurrency(totalPagar)}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-bark-400">a pagar</p>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6 space-y-5">

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Estado</label>
            <select
              className="input-field"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}
            >
              <option value="todos">Todos</option>
              <option value="pendiente">Pendiente</option>
              <option value="aprobada">Aprobada</option>
              <option value="pagada">Pagada</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Productor</label>
            <select
              className="input-field"
              value={filtroProductor}
              onChange={(e) => setFiltroProductor(e.target.value)}
            >
              <option value="">Todos</option>
              {productores.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>
          <button onClick={fetchLiquidaciones} className="btn-secondary ml-auto">
            Actualizar
          </button>
        </div>

        {/* Table */}
        <div className="panel">
          <div className="panel-header flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest text-bark-700">Registros</span>
            {!loading && (
              <span className="font-mono text-xs text-bark-500">
                {liquidaciones.length} liquidación{liquidaciones.length !== 1 ? 'es' : ''}
              </span>
            )}
          </div>

          {loading ? (
            <div className="px-5 py-10 text-center font-mono text-sm text-bark-400">Cargando...</div>
          ) : liquidaciones.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-bark-600 font-medium mb-1">Sin liquidaciones</p>
              <p className="text-sm text-bark-400 font-mono">Cambiá los filtros o generá una desde el dashboard.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-bark-200 bg-parchment/50">
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Período</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Kilos</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden sm:table-cell">$/kg</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden md:table-cell">Comisión</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Neto Final</th>
                    <th className="px-5 py-2.5 text-center font-mono text-[10px] uppercase tracking-widest text-bark-500">Estado</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {liquidaciones.map((liq, i) => (
                    <>
                      <tr
                        key={liq.id}
                        className={`hover:bg-parchment/50 transition-colors cursor-pointer ${i < liquidaciones.length - 1 ? 'border-b border-bark-100' : ''}`}
                        onClick={() => setExpandedId(expandedId === liq.id ? null : liq.id)}
                      >
                        <td className="px-5 py-3 text-sm font-medium text-bark-800">
                          {liq.productor?.nombre ?? liq.productor_id}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-bark-500 whitespace-nowrap">
                          {formatFecha(liq.fecha_desde)} — {formatFecha(liq.fecha_hasta)}
                        </td>
                        <td className="px-5 py-3 font-mono text-sm text-right text-bark-700">
                          {formatKilos(liq.total_kilos)}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-right text-bark-500 hidden sm:table-cell">
                          {formatCurrency(liq.precio_por_kilo)}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-right text-bark-500 hidden md:table-cell">
                          {liq.comision_porcentaje}% / {formatCurrency(liq.monto_comision)}
                        </td>
                        <td className="px-5 py-3 font-mono text-sm font-bold text-right text-bark-900">
                          {formatCurrency(liq.neto_final || liq.total_a_pagar)}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span className={`badge ${ESTADO_BADGE[liq.estado]}`}>
                            {liq.estado}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          {liq.estado === 'pendiente' && (
                            <button
                              onClick={() => handleAprobar(liq.id)}
                              disabled={procesando === liq.id}
                              className="btn-secondary border-field-500 text-field-600 hover:bg-field-500/10 disabled:opacity-50 text-xs"
                            >
                              {procesando === liq.id ? '...' : 'Aprobar'}
                            </button>
                          )}
                          {liq.estado === 'aprobada' && (
                            <button
                              onClick={() => handlePagar(liq.id)}
                              disabled={procesando === liq.id}
                              className="btn-primary disabled:opacity-50 text-xs"
                            >
                              {procesando === liq.id ? '...' : 'Marcar Pagada'}
                            </button>
                          )}
                          {liq.estado === 'pagada' && (
                            <span className="font-mono text-[10px] text-bark-400 uppercase tracking-wider">Cerrada</span>
                          )}
                        </td>
                      </tr>
                      {expandedId === liq.id && (
                        <tr key={`${liq.id}-detail`} className="border-b border-bark-200 bg-parchment/60">
                          <td colSpan={8} className="px-5 py-3">
                            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-xs font-mono sm:grid-cols-4">
                              <div>
                                <span className="text-bark-400 uppercase tracking-wider block">Subtotal</span>
                                <span className="text-bark-700">{formatCurrency(liq.subtotal)}</span>
                              </div>
                              <div>
                                <span className="text-bark-400 uppercase tracking-wider block">Comisión ({liq.comision_porcentaje}%)</span>
                                <span className="text-bark-700">-{formatCurrency(liq.monto_comision)}</span>
                              </div>
                              <div>
                                <span className="text-bark-400 uppercase tracking-wider block">Bruto a pagar</span>
                                <span className="text-bark-700">{formatCurrency(liq.total_a_pagar)}</span>
                              </div>
                              <div>
                                <span className="text-bark-400 uppercase tracking-wider block">Tambores</span>
                                <span className="text-bark-700">{liq.tambores_ids.length}</span>
                              </div>
                              {liq.total_retenciones > 0 && (
                                <>
                                  {liq.retencion_iva > 0 && (
                                    <div>
                                      <span className="text-bark-400 uppercase tracking-wider block">Ret. IVA ({liq.retencion_iva_porcentaje}%)</span>
                                      <span className="text-clay-600">-{formatCurrency(liq.retencion_iva)}</span>
                                    </div>
                                  )}
                                  {liq.retencion_iibb > 0 && (
                                    <div>
                                      <span className="text-bark-400 uppercase tracking-wider block">Ret. IIBB ({liq.retencion_iibb_porcentaje}%)</span>
                                      <span className="text-clay-600">-{formatCurrency(liq.retencion_iibb)}</span>
                                    </div>
                                  )}
                                  {liq.retencion_ganancias > 0 && (
                                    <div>
                                      <span className="text-bark-400 uppercase tracking-wider block">Ret. Ganancias ({liq.retencion_ganancias_porcentaje}%)</span>
                                      <span className="text-clay-600">-{formatCurrency(liq.retencion_ganancias)}</span>
                                    </div>
                                  )}
                                  <div>
                                    <span className="text-bark-400 uppercase tracking-wider block">Neto final</span>
                                    <span className="text-bark-900 font-bold">{formatCurrency(liq.neto_final)}</span>
                                  </div>
                                </>
                              )}
                              <div>
                                <span className="text-bark-400 uppercase tracking-wider block">Generada</span>
                                <span className="text-bark-700">
                                  {new Date(liq.created_at).toLocaleDateString('es-AR')}
                                </span>
                              </div>
                            </div>
                            <div className="mt-3">
                              <a
                                href={`/liquidaciones/${liq.id}/print`}
                                target="_blank"
                                className="btn-secondary text-xs"
                              >
                                Imprimir / PDF
                              </a>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
