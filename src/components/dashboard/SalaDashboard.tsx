'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { QrScanner } from '@/components/QrScanner';
import { getTurnosDelDia } from '@/app/actions/turnos';
import { ingresarTamborEnSala } from '@/app/actions/tambores';
import { getLiquidacionesPendientes } from '@/app/actions/liquidaciones';
import { getDashboardMetrics, type DashboardMetrics } from '@/app/actions/dashboard';
import type { Turno, Tambor, Liquidacion } from '@/types';

const SALA_ID = process.env.NEXT_PUBLIC_SALA_ID!;

function formatKilos(kilos: number) {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kilos);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
}

const TURNO_BADGE: Record<Turno['estado'], { className: string; label: string }> = {
  pendiente: { className: 'border-honey-500 bg-honey-400/10 text-honey-600', label: 'PEND' },
  en_curso: { className: 'border-bark-600 bg-bark-700 text-cream', label: 'ACTIVO' },
  completado: { className: 'border-field-500 bg-field-500/10 text-field-600', label: 'OK' },
  cancelado: { className: 'border-clay-500 bg-clay-500/10 text-clay-600', label: 'CANC' },
};

const TAMBOR_BADGE: Record<Tambor['estado'], { className: string; label: string }> = {
  vacio: { className: 'border-bark-300 bg-bark-100 text-bark-500', label: 'VACÍO' },
  lleno: { className: 'border-honey-500 bg-honey-400/10 text-honey-600', label: 'LLENO' },
  en_sala: { className: 'border-bark-600 bg-bark-700 text-cream', label: 'EN SALA' },
  procesado: { className: 'border-field-500 bg-field-500/10 text-field-600', label: 'PROC' },
};

const ESTADO_COLORS: Record<string, string> = {
  vacio: 'bg-bark-200',
  lleno: 'bg-honey-400',
  en_sala: 'bg-bark-700',
  procesado: 'bg-field-500',
};

function StatusBadge({ className, label }: { className: string; label: string }) {
  return <span className={`badge ${className}`}>{label}</span>;
}

function PanelRecepcion({ onTamborIngresado }: { onTamborIngresado: (tambor: Tambor) => void }) {
  const [qrInput, setQrInput] = useState('');
  const [tamboresHoy, setTamboresHoy] = useState<Tambor[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleScan = useCallback(async (qr: string) => {
    const code = qr.trim();
    if (!code) return;
    setLoading(true);
    setError(null);
    try {
      const tambor = await ingresarTamborEnSala(code);
      setTamboresHoy((prev) => [tambor, ...prev]);
      onTamborIngresado(tambor);
      setQrInput('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al ingresar tambor.');
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }, [onTamborIngresado]);

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Recepción de Tambores</h2>
        <p className="mt-0.5 text-xs text-bark-400">Escaneá el QR para registrar ingreso</p>
      </div>
      <div className="p-5">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleScan(qrInput)}
            placeholder="Código QR..."
            className="input-field flex-1"
            disabled={loading}
            autoFocus
          />
          <button onClick={() => setShowCamera(true)} className="btn-secondary px-3 py-2" title="Escanear con cámara">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <button onClick={() => handleScan(qrInput)} disabled={loading || !qrInput.trim()} className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none">
            {loading ? '...' : 'Ingresar'}
          </button>
        </div>
        {showCamera && <QrScanner onScan={(code) => { setShowCamera(false); handleScan(code); }} onClose={() => setShowCamera(false)} />}
        {error && <p className="mt-2 border-l-2 border-clay-500 pl-2 text-xs text-clay-600">{error}</p>}
      </div>
      {tamboresHoy.length > 0 && (
        <div className="border-t-2 border-bark-300">
          <ul className="max-h-56 overflow-y-auto">
            {tamboresHoy.map((t, i) => (
              <li key={t.id} className={`flex items-center justify-between px-5 py-2.5 ${i < tamboresHoy.length - 1 ? 'border-b border-bark-200' : ''}`}>
                <div>
                  <p className="font-mono text-sm font-medium text-bark-800">{t.qr_code}</p>
                  <p className="font-mono text-[10px] text-bark-400">{t.fecha_ingreso_sala ? new Date(t.fecha_ingreso_sala).toLocaleTimeString('es-AR') : '—'}</p>
                </div>
                <StatusBadge {...TAMBOR_BADGE[t.estado]} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function SalaDashboard() {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const [t, l, m] = await Promise.all([
        getTurnosDelDia(SALA_ID),
        getLiquidacionesPendientes(SALA_ID),
        getDashboardMetrics(SALA_ID),
      ]);
      setTurnos(t);
      setLiquidaciones(l);
      setMetrics(m);
    } catch (err) {
      console.error('Error fetching data:', err);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleTamborIngresado = useCallback(() => { fetchAll(); }, [fetchAll]);

  const totalEstado = metrics?.por_estado.reduce((s, e) => s + e.cantidad, 0) || 1;

  return (
    <div className="relative min-h-screen bg-cream">
      {/* Header */}
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-bold tracking-tight text-cream">Dashboard</h1>
              <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400">
                {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
            </div>
            <div className="flex gap-3">
              <div className="stat-block border-bark-600 bg-bark-700 text-center shadow-none">
                <p className="font-mono text-xl font-bold text-honey-400">{metrics?.kg_procesados_hoy.toFixed(0) ?? '—'}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-bark-400">Kg hoy</p>
              </div>
              <div className="stat-block border-bark-600 bg-bark-700 text-center shadow-none">
                <p className="font-mono text-xl font-bold text-cream">{metrics?.tambores_en_sala ?? '—'}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-bark-400">En sala</p>
              </div>
              <div className="stat-block border-bark-600 bg-bark-700 text-center shadow-none">
                <p className="font-mono text-xl font-bold text-honey-400">{metrics?.lotes_abiertos ?? '—'}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-bark-400">Lotes</p>
              </div>
              <div className="stat-block border-bark-600 bg-bark-700 text-center shadow-none">
                <p className="font-mono text-xl font-bold text-cream">{liquidaciones.length}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-bark-400">Liq. pend.</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">
        {/* Alertas */}
        {metrics?.alertas && metrics.alertas.length > 0 && (
          <div className="mb-5 space-y-2">
            {metrics.alertas.map((a, i) => (
              <div
                key={i}
                className={`border-l-4 px-4 py-2.5 text-sm ${
                  a.nivel === 'danger' ? 'border-clay-500 bg-clay-500/5 text-clay-600' :
                  a.nivel === 'warning' ? 'border-honey-500 bg-honey-400/5 text-honey-600' :
                  'border-bark-400 bg-bark-100/50 text-bark-600'
                }`}
              >
                {a.mensaje}
              </div>
            ))}
          </div>
        )}

        {/* Row 1: KPIs + Recepcion */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* KPIs panel */}
          <div className="lg:col-span-2 space-y-5">
            {/* Turnos del día */}
            <div className="panel">
              <div className="panel-header flex items-baseline justify-between">
                <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Turnos</h2>
                <span className="font-mono text-xs text-bark-500">{turnos.length} hoy</span>
              </div>
              {turnos.length === 0 ? (
                <div className="px-5 py-6 text-center text-sm italic text-bark-400">Sin turnos hoy</div>
              ) : (
                <ul>
                  {turnos.map((turno, i) => (
                    <li key={turno.id} className={`flex items-center justify-between px-5 py-3 ${i < turnos.length - 1 ? 'border-b border-bark-200' : ''}`}>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-bark-800">{turno.productor?.nombre ?? '—'}</p>
                        <p className="font-mono text-xs text-bark-400">
                          {new Date(turno.fecha_inicio).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                          {turno.fecha_fin && ` — ${new Date(turno.fecha_fin).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`}
                        </p>
                      </div>
                      <StatusBadge {...TURNO_BADGE[turno.estado]} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Producción por período */}
            {metrics && (
              <div className="panel">
                <div className="panel-header">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Producción</h2>
                </div>
                <div className="p-5">
                  <table className="min-w-full">
                    <thead>
                      <tr>
                        <th className="text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 pb-2">Período</th>
                        <th className="text-right font-mono text-[10px] uppercase tracking-widest text-bark-500 pb-2">Kg</th>
                        <th className="text-right font-mono text-[10px] uppercase tracking-widest text-bark-500 pb-2">Ingr.</th>
                        <th className="text-right font-mono text-[10px] uppercase tracking-widest text-bark-500 pb-2">Proc.</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t border-bark-200">
                        <td className="py-2 text-sm text-bark-700">Hoy</td>
                        <td className="py-2 text-right font-mono text-sm font-bold text-bark-800">{formatKilos(metrics.kg_procesados_hoy)}</td>
                        <td className="py-2 text-right font-mono text-sm text-bark-600">{metrics.tambores_ingresados_hoy}</td>
                        <td className="py-2 text-right font-mono text-sm text-bark-600">{metrics.tambores_procesados_hoy}</td>
                      </tr>
                      <tr className="border-t border-bark-200">
                        <td className="py-2 text-sm text-bark-700">Semana</td>
                        <td className="py-2 text-right font-mono text-sm font-bold text-bark-800">{formatKilos(metrics.kg_procesados_semana)}</td>
                        <td className="py-2 text-right font-mono text-sm text-bark-600">{metrics.tambores_ingresados_semana}</td>
                        <td className="py-2 text-right font-mono text-sm text-bark-600">{metrics.tambores_procesados_semana}</td>
                      </tr>
                      <tr className="border-t border-bark-200">
                        <td className="py-2 text-sm text-bark-700">Mes</td>
                        <td className="py-2 text-right font-mono text-sm font-bold text-bark-800">{formatKilos(metrics.kg_procesados_mes)}</td>
                        <td className="py-2 text-right font-mono text-sm text-bark-600">{metrics.tambores_ingresados_mes}</td>
                        <td className="py-2 text-right font-mono text-sm text-bark-600">{metrics.tambores_procesados_mes}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Recepción */}
          <div className="lg:col-span-3">
            <PanelRecepcion onTamborIngresado={handleTamborIngresado} />
          </div>
        </div>

        {/* Row 2: Estado + Top productores */}
        {metrics && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-5">
            {/* Tambores por estado */}
            <div className="panel lg:col-span-2">
              <div className="panel-header">
                <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Tambores por estado</h2>
              </div>
              <div className="p-5">
                <div className="flex h-6 w-full overflow-hidden border border-bark-300 mb-3">
                  {metrics.por_estado.map((e) => (
                    <div
                      key={e.estado}
                      className={`${ESTADO_COLORS[e.estado] ?? 'bg-bark-300'} transition-all`}
                      style={{ width: `${(e.cantidad / totalEstado) * 100}%` }}
                      title={`${e.estado}: ${e.cantidad}`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-4">
                  {metrics.por_estado.map((e) => {
                    const badge = TAMBOR_BADGE[e.estado as Tambor['estado']];
                    return (
                      <div key={e.estado} className="text-center">
                        <StatusBadge className={badge?.className ?? ''} label={badge?.label ?? e.estado} />
                        <p className="font-mono text-lg font-bold text-bark-800 mt-1">{e.cantidad}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Top productores */}
            <div className="panel">
              <div className="panel-header">
                <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Top productores (mes)</h2>
              </div>
              <ul>
                {metrics.top_productores.length === 0 ? (
                  <li className="px-5 py-6 text-center text-sm italic text-bark-400">Sin datos</li>
                ) : (
                  metrics.top_productores.map((p, i) => (
                    <li key={p.nombre} className={`flex items-center justify-between px-5 py-2.5 ${i < metrics.top_productores.length - 1 ? 'border-b border-bark-200' : ''}`}>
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
          </div>
        )}

        {/* Row 3: Liquidaciones */}
        <div className="mt-5">
          <div className="panel">
            <div className="panel-header flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Liquidaciones pendientes</h2>
                <p className="font-mono text-xs text-bark-400">{liquidaciones.length} pendiente{liquidaciones.length !== 1 ? 's' : ''}</p>
              </div>
              <div className="flex gap-2">
                <Link href="/liquidaciones" className="btn-secondary">Ver todas</Link>
                <button onClick={fetchAll} className="btn-secondary">Actualizar</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b-2 border-bark-300 bg-bark-100/50">
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Período</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Kilos</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Neto final</th>
                  </tr>
                </thead>
                <tbody>
                  {liquidaciones.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-sm italic text-bark-400">Sin liquidaciones pendientes</td>
                    </tr>
                  ) : (
                    liquidaciones.slice(0, 5).map((liq, i) => (
                      <tr key={liq.id} className={`transition-colors hover:bg-bark-100/50 ${i < Math.min(liquidaciones.length, 5) - 1 ? 'border-b border-bark-200' : ''}`}>
                        <td className="whitespace-nowrap px-5 py-3 text-sm font-medium text-bark-800">{liq.productor?.nombre ?? liq.productor_id}</td>
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-bark-500">
                          {new Date(liq.fecha_desde).toLocaleDateString('es-AR')} — {new Date(liq.fecha_hasta).toLocaleDateString('es-AR')}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-sm text-bark-700">{formatKilos(liq.total_kilos)}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-sm font-bold text-bark-900">{formatCurrency(liq.neto_final)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Quick links */}
        <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
          <Link href="/lotes" className="stat-block text-center hover:bg-bark-200/50 transition-colors">
            <p className="font-mono text-sm font-bold text-bark-800">Lotes</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Procesamiento</p>
          </Link>
          <Link href="/stock" className="stat-block text-center hover:bg-bark-200/50 transition-colors">
            <p className="font-mono text-sm font-bold text-bark-800">Stock</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Inventario</p>
          </Link>
          <Link href="/precios" className="stat-block text-center hover:bg-bark-200/50 transition-colors">
            <p className="font-mono text-sm font-bold text-bark-800">Precios</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Configuración</p>
          </Link>
          <Link href="/tambores" className="stat-block text-center hover:bg-bark-200/50 transition-colors">
            <p className="font-mono text-sm font-bold text-bark-800">Tambores</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Gestión</p>
          </Link>
        </div>
      </main>
    </div>
  );
}
