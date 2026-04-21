'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  getLotes,
  createLote,
  cerrarLote,
  cancelarLote,
} from '@/app/actions/lotes';
import type { Lote, LoteEstado } from '@/types';

const SALA_ID = process.env.NEXT_PUBLIC_SALA_ID!;

const LOTE_BADGE: Record<LoteEstado, { className: string; label: string }> = {
  abierto: { className: 'border-honey-500 bg-honey-400/10 text-honey-600', label: 'ABIERTO' },
  cerrado: { className: 'border-field-500 bg-field-500/10 text-field-600', label: 'CERRADO' },
  cancelado: { className: 'border-bark-300 bg-bark-100 text-bark-400', label: 'CANCELADO' },
};

export default function LotesPage() {
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [showForm, setShowForm] = useState(false);
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchLotes = async () => {
    const data = await getLotes({ sala_id: SALA_ID, estado: filtroEstado });
    setLotes(data);
  };

  useEffect(() => { fetchLotes(); }, [filtroEstado]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createLote({ sala_id: SALA_ID, fecha, observaciones: observaciones || undefined });
      setShowForm(false);
      setObservaciones('');
      fetchLotes();
    } finally {
      setLoading(false);
    }
  };

  const handleCerrar = async (id: string) => {
    await cerrarLote(id);
    fetchLotes();
  };

  const handleCancelar = async (id: string) => {
    await cancelarLote(id);
    fetchLotes();
  };

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-5xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold tracking-tight text-cream">Lotes de Procesamiento</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400">
              Agrupación de tambores para trazabilidad
            </p>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary">
            {showForm ? 'Cancelar' : '+ Nuevo lote'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6">
        {showForm && (
          <div className="panel mb-5">
            <div className="panel-header">
              <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Nuevo lote</h2>
            </div>
            <form onSubmit={handleCreate} className="p-5 flex flex-wrap items-end gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Fecha</label>
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="input-field" required />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Observaciones</label>
                <input type="text" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className="input-field w-full" placeholder="Opcional..." />
              </div>
              <button type="submit" disabled={loading} className="btn-primary disabled:opacity-40">
                {loading ? '...' : 'Crear'}
              </button>
            </form>
          </div>
        )}

        <div className="flex items-center gap-2 mb-4">
          <span className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Estado:</span>
          {['todos', 'abierto', 'cerrado', 'cancelado'].map((e) => (
            <button
              key={e}
              onClick={() => setFiltroEstado(e)}
              className={`badge cursor-pointer ${filtroEstado === e ? 'border-bark-600 bg-bark-700 text-cream' : 'border-bark-300 bg-bark-100 text-bark-500 hover:bg-bark-200'}`}
            >
              {e.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="panel">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b-2 border-bark-300 bg-bark-100/50">
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Código</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Fecha</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Operario</th>
                  <th className="px-5 py-2.5 text-center font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Tambores</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Estado</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {lotes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm italic text-bark-400">
                      Sin lotes registrados
                    </td>
                  </tr>
                ) : (
                  lotes.map((lote, i) => (
                    <tr key={lote.id} className={`transition-colors hover:bg-bark-100/50 ${i < lotes.length - 1 ? 'border-b border-bark-200' : ''}`}>
                      <td className="whitespace-nowrap px-5 py-3">
                        <Link href={`/lotes/${lote.id}`} className="font-mono text-sm font-medium text-bark-800 hover:text-honey-600">
                          {lote.codigo}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-bark-500">
                        {new Date(lote.fecha).toLocaleDateString('es-AR')}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-sm text-bark-700">
                        {lote.usuario?.nombre ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-center font-mono text-sm text-bark-700">
                        {lote.cantidad_tambores ?? 0}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <span className={`badge ${LOTE_BADGE[lote.estado].className}`}>
                          {LOTE_BADGE[lote.estado].label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right space-x-2">
                        <Link href={`/lotes/${lote.id}`} className="btn-secondary inline-block">
                          Ver
                        </Link>
                        {lote.estado === 'abierto' && (
                          <>
                            <button onClick={() => handleCerrar(lote.id)} className="btn-secondary">Cerrar</button>
                            <button onClick={() => handleCancelar(lote.id)} className="btn-secondary">Cancelar</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
