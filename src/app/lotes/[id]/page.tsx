'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  getLote,
  getTamboresDeLote,
  getTamboresDisponiblesParaLote,
  agregarTamborALote,
  quitarTamborDeLote,
  cerrarLote,
} from '@/app/actions/lotes';
import type { Lote } from '@/types';

const SALA_ID = process.env.NEXT_PUBLIC_SALA_ID!;

const LOTE_BADGE: Record<string, { className: string; label: string }> = {
  abierto: { className: 'border-honey-500 bg-honey-400/10 text-honey-600', label: 'ABIERTO' },
  cerrado: { className: 'border-field-500 bg-field-500/10 text-field-600', label: 'CERRADO' },
  cancelado: { className: 'border-bark-300 bg-bark-100 text-bark-400', label: 'CANCELADO' },
};

type TamborLote = Awaited<ReturnType<typeof getTamboresDeLote>>[number];
type TamborDisponible = Awaited<ReturnType<typeof getTamboresDisponiblesParaLote>>[number];

export default function LoteDetallePage() {
  const { id } = useParams<{ id: string }>();
  const [lote, setLote] = useState<Lote | null>(null);
  const [tambores, setTambores] = useState<TamborLote[]>([]);
  const [disponibles, setDisponibles] = useState<TamborDisponible[]>([]);
  const [showDisponibles, setShowDisponibles] = useState(false);

  const fetchData = async () => {
    const [l, t, d] = await Promise.all([
      getLote(id),
      getTamboresDeLote(id),
      getTamboresDisponiblesParaLote(SALA_ID),
    ]);
    setLote(l);
    setTambores(t);
    setDisponibles(d);
  };

  useEffect(() => { fetchData(); }, [id]);

  const handleAgregar = async (tambor_id: string) => {
    await agregarTamborALote(id, tambor_id);
    fetchData();
  };

  const handleQuitar = async (tambor_id: string) => {
    await quitarTamborDeLote(id, tambor_id);
    fetchData();
  };

  const handleCerrar = async () => {
    await cerrarLote(id);
    fetchData();
  };

  if (!lote) return <div className="min-h-screen bg-cream flex items-center justify-center text-bark-400">Cargando...</div>;

  const kgTotal = tambores.reduce((s, t) => s + (t.peso_neto ?? 0), 0);
  const badge = LOTE_BADGE[lote.estado] ?? LOTE_BADGE.abierto;

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-5xl px-6 py-4">
          <div className="flex items-center gap-3 mb-1">
            <Link href="/lotes" className="font-mono text-xs text-bark-400 hover:text-cream">← Lotes</Link>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-bold tracking-tight text-cream">{lote.codigo}</h1>
              <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400">
                {new Date(lote.fecha).toLocaleDateString('es-AR')} · {lote.usuario?.nombre ?? 'Sin operario'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`badge ${badge.className}`}>{badge.label}</span>
              {lote.estado === 'abierto' && (
                <button onClick={handleCerrar} className="btn-primary">Cerrar lote</button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-5">
          <div className="stat-block text-center">
            <p className="font-mono text-xl font-bold text-bark-800">{tambores.length}</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Tambores</p>
          </div>
          <div className="stat-block text-center">
            <p className="font-mono text-xl font-bold text-bark-800">{kgTotal.toFixed(1)}</p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Kg totales</p>
          </div>
          <div className="stat-block text-center">
            <p className="font-mono text-xl font-bold text-bark-800">
              {tambores.length > 0 ? (kgTotal / tambores.length).toFixed(1) : '0'}
            </p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500">Kg promedio</p>
          </div>
        </div>

        {/* Tambores en lote */}
        <div className="panel mb-5">
          <div className="panel-header flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Tambores del lote</h2>
            {lote.estado === 'abierto' && (
              <button onClick={() => setShowDisponibles(!showDisponibles)} className="btn-secondary">
                {showDisponibles ? 'Ocultar' : '+ Agregar'}
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b-2 border-bark-300 bg-bark-100/50">
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">QR</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Productor</th>
                  <th className="px-5 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Peso neto</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Tipo</th>
                  <th className="px-5 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Humedad</th>
                  {lote.estado === 'abierto' && <th className="px-5 py-2.5" />}
                </tr>
              </thead>
              <tbody>
                {tambores.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm italic text-bark-400">
                      Sin tambores en este lote
                    </td>
                  </tr>
                ) : (
                  tambores.map((t, i) => (
                    <tr key={t.id} className={`hover:bg-bark-100/50 ${i < tambores.length - 1 ? 'border-b border-bark-200' : ''}`}>
                      <td className="whitespace-nowrap px-5 py-2.5 font-mono text-sm font-medium text-bark-800">{t.qr_code}</td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-sm text-bark-700">{t.productor_nombre}</td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right font-mono text-sm text-bark-700">
                        {t.peso_neto != null ? `${t.peso_neto.toFixed(1)} kg` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-sm text-bark-500">{t.tipo_miel ?? '—'}</td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right font-mono text-sm text-bark-500">
                        {t.humedad != null ? `${t.humedad}%` : '—'}
                      </td>
                      {lote.estado === 'abierto' && (
                        <td className="whitespace-nowrap px-5 py-2.5 text-right">
                          <button onClick={() => handleQuitar(t.id)} className="btn-secondary text-xs">Quitar</button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tambores disponibles */}
        {showDisponibles && lote.estado === 'abierto' && (
          <div className="panel">
            <div className="panel-header">
              <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Tambores disponibles en sala</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b-2 border-bark-300 bg-bark-100/50">
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">QR</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {disponibles.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-8 text-center text-sm italic text-bark-400">
                        No hay tambores disponibles
                      </td>
                    </tr>
                  ) : (
                    disponibles.map((d, i) => (
                      <tr key={d.id} className={`hover:bg-bark-100/50 ${i < disponibles.length - 1 ? 'border-b border-bark-200' : ''}`}>
                        <td className="whitespace-nowrap px-5 py-2.5 font-mono text-sm text-bark-800">{d.qr_code}</td>
                        <td className="whitespace-nowrap px-5 py-2.5 text-sm text-bark-700">{d.productor_nombre}</td>
                        <td className="whitespace-nowrap px-5 py-2.5 text-right">
                          <button onClick={() => handleAgregar(d.id)} className="btn-primary text-xs px-2 py-1">Agregar</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {lote.observaciones && (
          <div className="mt-5 panel p-5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Observaciones</p>
            <p className="text-sm text-bark-700">{lote.observaciones}</p>
          </div>
        )}
      </main>
    </div>
  );
}
