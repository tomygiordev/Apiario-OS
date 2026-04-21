'use client';

import { useState, useEffect } from 'react';
import { getStockResumen, getStockDetalle } from '@/app/actions/stock';
import { getProductores } from '@/app/actions/productores';
import type { Productor } from '@/types';

type StockResumen = Awaited<ReturnType<typeof getStockResumen>>;
type StockItem = Awaited<ReturnType<typeof getStockDetalle>>[number];

const ESTADO_COLORS: Record<string, string> = {
  vacio: 'bg-bark-200',
  lleno: 'bg-honey-400',
  en_sala: 'bg-bark-700',
  procesado: 'bg-field-500',
};

const ESTADO_BADGE: Record<string, { className: string; label: string }> = {
  vacio: { className: 'border-bark-300 bg-bark-100 text-bark-500', label: 'VACÍO' },
  lleno: { className: 'border-honey-500 bg-honey-400/10 text-honey-600', label: 'LLENO' },
  en_sala: { className: 'border-bark-600 bg-bark-700 text-cream', label: 'EN SALA' },
  procesado: { className: 'border-field-500 bg-field-500/10 text-field-600', label: 'PROC' },
};

function formatKilos(kg: number) {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kg);
}

export default function StockPage() {
  const [resumen, setResumen] = useState<StockResumen | null>(null);
  const [detalle, setDetalle] = useState<StockItem[]>([]);
  const [productores, setProductores] = useState<Productor[]>([]);
  const [filtros, setFiltros] = useState({ estado: 'todos', productor_id: '' });
  const [showDetalle, setShowDetalle] = useState(false);

  useEffect(() => {
    Promise.all([getStockResumen(), getProductores()]).then(([r, p]) => {
      setResumen(r);
      setProductores(p);
    });
  }, []);

  const fetchDetalle = async () => {
    const data = await getStockDetalle({
      estado: filtros.estado !== 'todos' ? filtros.estado : undefined,
      productor_id: filtros.productor_id || undefined,
    });
    setDetalle(data);
    setShowDetalle(true);
  };

  if (!resumen) return <div className="min-h-screen bg-cream flex items-center justify-center text-bark-400">Cargando...</div>;

  const totalCount = resumen.tambores_por_estado.reduce((s, e) => s + e.cantidad, 0) || 1;

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4">
          <h1 className="text-base font-bold tracking-tight text-cream">Stock e Inventario</h1>
          <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400">
            Estado actual de la sala
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
          <div className="stat-block text-center">
            <p className="font-mono text-xl font-bold text-bark-800">{resumen.total_tambores}</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Total tambores</p>
          </div>
          <div className="stat-block text-center">
            <p className="font-mono text-xl font-bold text-honey-600">{formatKilos(resumen.total_kg_en_sala)}</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Kg en sala</p>
          </div>
          <div className="stat-block text-center">
            <p className="font-mono text-xl font-bold text-field-600">{resumen.procesados_hoy}</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Procesados hoy</p>
          </div>
          <div className="stat-block text-center">
            <p className="font-mono text-xl font-bold text-bark-800">{resumen.ingresados_hoy}</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Ingresados hoy</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
          {/* Estado de tambores */}
          <div className="panel lg:col-span-2">
            <div className="panel-header">
              <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Tambores por estado</h2>
            </div>
            <div className="p-5">
              {/* Bar chart */}
              <div className="flex h-8 w-full overflow-hidden border border-bark-300 mb-4">
                {resumen.tambores_por_estado.map((e) => (
                  <div
                    key={e.estado}
                    className={`${ESTADO_COLORS[e.estado] ?? 'bg-bark-300'} transition-all`}
                    style={{ width: `${(e.cantidad / totalCount) * 100}%` }}
                    title={`${e.estado}: ${e.cantidad}`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {resumen.tambores_por_estado.map((e) => {
                  const badge = ESTADO_BADGE[e.estado];
                  return (
                    <div key={e.estado} className="text-center">
                      <span className={`badge mb-1 ${badge?.className ?? ''}`}>{badge?.label ?? e.estado}</span>
                      <p className="font-mono text-lg font-bold text-bark-800">{e.cantidad}</p>
                      <p className="font-mono text-[10px] text-bark-400">{formatKilos(e.kg_total)} kg</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Periodo comparison */}
            <div className="border-t-2 border-bark-300 p-5">
              <table className="min-w-full">
                <thead>
                  <tr>
                    <th className="text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 pb-2">Período</th>
                    <th className="text-right font-mono text-[10px] uppercase tracking-widest text-bark-500 pb-2">Ingresados</th>
                    <th className="text-right font-mono text-[10px] uppercase tracking-widest text-bark-500 pb-2">Procesados</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-bark-200">
                    <td className="py-2 text-sm text-bark-700">Hoy</td>
                    <td className="py-2 text-right font-mono text-sm text-bark-800">{resumen.ingresados_hoy}</td>
                    <td className="py-2 text-right font-mono text-sm text-bark-800">{resumen.procesados_hoy}</td>
                  </tr>
                  <tr className="border-t border-bark-200">
                    <td className="py-2 text-sm text-bark-700">Última semana</td>
                    <td className="py-2 text-right font-mono text-sm text-bark-800">{resumen.ingresados_semana}</td>
                    <td className="py-2 text-right font-mono text-sm text-bark-800">{resumen.procesados_semana}</td>
                  </tr>
                  <tr className="border-t border-bark-200">
                    <td className="py-2 text-sm text-bark-700">Este mes</td>
                    <td className="py-2 text-right font-mono text-sm text-bark-800">{resumen.ingresados_mes}</td>
                    <td className="py-2 text-right font-mono text-sm text-bark-800">{resumen.procesados_mes}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Sidebar panels */}
          <div className="space-y-5">
            {/* Top productores */}
            <div className="panel">
              <div className="panel-header">
                <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Top productores (mes)</h2>
              </div>
              <ul>
                {resumen.top_productores.length === 0 ? (
                  <li className="px-5 py-4 text-sm italic text-bark-400 text-center">Sin datos</li>
                ) : (
                  resumen.top_productores.map((p, i) => (
                    <li key={p.nombre} className={`flex items-center justify-between px-5 py-2.5 ${i < resumen.top_productores.length - 1 ? 'border-b border-bark-200' : ''}`}>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-bark-800 truncate">{p.nombre}</p>
                        <p className="font-mono text-[10px] text-bark-400">{p.cantidad} tambores</p>
                      </div>
                      <span className="font-mono text-sm font-bold text-bark-800 shrink-0 ml-2">
                        {formatKilos(p.kg_total)} kg
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            {/* Alertas */}
            {resumen.tambores_antiguos_en_sala.length > 0 && (
              <div className="panel">
                <div className="panel-header" style={{ background: 'linear-gradient(180deg, #f8e8e0 0%, #f0d8cc 100%)' }}>
                  <h2 className="text-sm font-bold uppercase tracking-widest text-clay-600">Alertas</h2>
                  <p className="font-mono text-[10px] text-clay-500">Tambores mucho tiempo en sala</p>
                </div>
                <ul>
                  {resumen.tambores_antiguos_en_sala.filter((t) => t.dias_en_sala >= 3).map((t, i) => (
                    <li key={t.qr_code} className={`flex items-center justify-between px-5 py-2 ${i > 0 ? 'border-t border-bark-200' : ''}`}>
                      <div>
                        <p className="font-mono text-xs font-medium text-bark-800">{t.qr_code}</p>
                        <p className="font-mono text-[10px] text-bark-400">{t.productor_nombre}</p>
                      </div>
                      <span className="badge border-clay-500 bg-clay-500/10 text-clay-600">
                        {t.dias_en_sala}d
                      </span>
                    </li>
                  ))}
                  {resumen.tambores_antiguos_en_sala.filter((t) => t.dias_en_sala >= 3).length === 0 && (
                    <li className="px-5 py-4 text-sm italic text-bark-400 text-center">Sin alertas</li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Detalle filtrable */}
        <div className="panel">
          <div className="panel-header flex items-center justify-between flex-wrap gap-3">
            <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Detalle</h2>
            <div className="flex items-center gap-2">
              <select value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })} className="input-field text-xs py-1">
                <option value="todos">Todos los estados</option>
                <option value="vacio">Vacío</option>
                <option value="lleno">Lleno</option>
                <option value="en_sala">En sala</option>
                <option value="procesado">Procesado</option>
              </select>
              <select value={filtros.productor_id} onChange={(e) => setFiltros({ ...filtros, productor_id: e.target.value })} className="input-field text-xs py-1">
                <option value="">Todos los productores</option>
                {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              <button onClick={fetchDetalle} className="btn-secondary">Buscar</button>
            </div>
          </div>

          {showDetalle && (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b-2 border-bark-300 bg-bark-100/50">
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">QR</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Estado</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Peso neto</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Tipo</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Ingreso</th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-sm italic text-bark-400">Sin resultados</td>
                    </tr>
                  ) : (
                    detalle.map((t, i) => {
                      const badge = ESTADO_BADGE[t.estado];
                      return (
                        <tr key={t.id} className={`hover:bg-bark-100/50 ${i < detalle.length - 1 ? 'border-b border-bark-200' : ''}`}>
                          <td className="whitespace-nowrap px-5 py-2.5 font-mono text-sm font-medium text-bark-800">{t.qr_code}</td>
                          <td className="whitespace-nowrap px-5 py-2.5 text-sm text-bark-700">{t.productor_nombre}</td>
                          <td className="whitespace-nowrap px-5 py-2.5">
                            <span className={`badge ${badge?.className ?? ''}`}>{badge?.label ?? t.estado}</span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-2.5 text-right font-mono text-sm text-bark-700">
                            {t.peso_neto != null ? `${t.peso_neto.toFixed(1)} kg` : '—'}
                          </td>
                          <td className="whitespace-nowrap px-5 py-2.5 text-sm text-bark-500">{t.tipo_miel ?? '—'}</td>
                          <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-bark-500">
                            {t.fecha_ingreso_sala ? new Date(t.fecha_ingreso_sala).toLocaleDateString('es-AR') : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
