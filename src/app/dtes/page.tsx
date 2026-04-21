'use client';

import { useEffect, useState, useCallback } from 'react';
import type { Dte, Productor, Apiario } from '@/types';
import {
  getDtes,
  createDte,
  updateDteEstado,
  deleteDte,
  vincularTamborADte,
  desvincularTamborDeDte,
  getTamboresPorDte,
} from '@/app/actions/dtes';
import { getProductores } from '@/app/actions/productores';
import { getApiarios } from '@/app/actions/apiarios';

const ESTADO_BADGE: Record<Dte['estado'], string> = {
  borrador: 'border-honey-500 bg-honey-400/10 text-honey-600',
  sincronizado: 'border-field-500 bg-field-500/10 text-field-600',
  procesado: 'border-bark-600 bg-bark-700 text-cream',
};

interface DteTambor {
  id: string;
  qr_code: string;
  estado: string;
  peso_neto: number | null;
}

export default function DtesPage() {
  const [dtes, setDtes] = useState<Dte[]>([]);
  const [productores, setProductores] = useState<Productor[]>([]);
  const [apiarios, setApiarios] = useState<(Apiario & { productor_nombre?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroProductor, setFiltroProductor] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<Dte['estado'] | 'todos'>('todos');

  // Create form
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ productor_id: '', numero_dte: '', fecha_emision: '', apiario_origen_id: '' });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Detail view
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailTambores, setDetailTambores] = useState<DteTambor[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Add tambor to DTE
  const [addQr, setAddQr] = useState('');
  const [addingQr, setAddingQr] = useState(false);
  const [addQrError, setAddQrError] = useState('');

  const fetchDtes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDtes({
        productor_id: filtroProductor || undefined,
        estado: filtroEstado === 'todos' ? undefined : filtroEstado,
      });
      setDtes(data);
    } finally {
      setLoading(false);
    }
  }, [filtroProductor, filtroEstado]);

  useEffect(() => {
    fetchDtes();
    getProductores().then(setProductores);
    getApiarios().then(setApiarios);
  }, [fetchDtes]);

  // Filter apiarios by selected productor
  const filteredApiarios = form.productor_id
    ? apiarios.filter((a) => a.productor_id === form.productor_id)
    : [];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.productor_id || !form.numero_dte.trim() || !form.fecha_emision) {
      setFormError('Productor, Nº DTE y fecha de emisión son obligatorios.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createDte({
        productor_id: form.productor_id,
        numero_dte: form.numero_dte.trim(),
        fecha_emision: new Date(form.fecha_emision).toISOString(),
        apiario_origen_id: form.apiario_origen_id || undefined,
      });
      setForm({ productor_id: '', numero_dte: '', fecha_emision: '', apiario_origen_id: '' });
      setShowForm(false);
      await fetchDtes();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Error al crear DTE');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este DTE? Los tambores vinculados se desenlazarán.')) return;
    await deleteDte(id);
    if (expandedId === id) setExpandedId(null);
    await fetchDtes();
  }

  async function handleEstadoChange(id: string, estado: Dte['estado']) {
    await updateDteEstado(id, estado);
    await fetchDtes();
  }

  async function expandDte(id: string) {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    setLoadingDetail(true);
    setAddQrError('');
    setAddQr('');
    const tambores = await getTamboresPorDte(id);
    setDetailTambores(tambores);
    setLoadingDetail(false);
  }

  async function handleAddTambor(e: React.FormEvent) {
    e.preventDefault();
    if (!expandedId || !addQr.trim()) return;
    setAddingQr(true);
    setAddQrError('');
    try {
      await vincularTamborADte(addQr.trim(), expandedId);
      setAddQr('');
      const tambores = await getTamboresPorDte(expandedId);
      setDetailTambores(tambores);
      await fetchDtes();
    } catch (e) {
      setAddQrError(e instanceof Error ? e.message : 'Error al vincular');
    } finally {
      setAddingQr(false);
    }
  }

  async function handleRemoveTambor(tamborId: string) {
    if (!expandedId) return;
    await desvincularTamborDeDte(tamborId);
    const tambores = await getTamboresPorDte(expandedId);
    setDetailTambores(tambores);
    await fetchDtes();
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-cream">DTEs</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400 mt-0.5">
              Documentos de Tránsito Electrónico
            </p>
          </div>
          <button
            onClick={() => { setShowForm(!showForm); setFormError(null); }}
            className="btn-primary"
          >
            {showForm ? '— Cancelar' : '+ Nuevo DTE'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6 space-y-5">

        {/* Create form */}
        {showForm && (
          <div className="panel">
            <div className="panel-header">
              <span className="text-sm font-bold uppercase tracking-widest text-bark-700">Nuevo DTE</span>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {formError && (
                <p className="border border-clay-500 bg-clay-500/10 px-3 py-2 text-sm text-clay-600 font-mono">{formError}</p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Productor <span className="text-clay-500">*</span>
                  </label>
                  <select
                    className="input-field w-full"
                    value={form.productor_id}
                    onChange={(e) => setForm({ ...form, productor_id: e.target.value, apiario_origen_id: '' })}
                    required
                  >
                    <option value="">— Seleccionar —</option>
                    {productores.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre} ({p.cuit})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Nº DTE <span className="text-clay-500">*</span>
                  </label>
                  <input
                    className="input-field w-full"
                    value={form.numero_dte}
                    onChange={(e) => setForm({ ...form, numero_dte: e.target.value })}
                    placeholder="DTE-2026-00001"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Fecha emisión <span className="text-clay-500">*</span>
                  </label>
                  <input
                    type="date"
                    className="input-field w-full"
                    value={form.fecha_emision}
                    onChange={(e) => setForm({ ...form, fecha_emision: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Apiario de origen
                  </label>
                  <select
                    className="input-field w-full"
                    value={form.apiario_origen_id}
                    onChange={(e) => setForm({ ...form, apiario_origen_id: e.target.value })}
                    disabled={!form.productor_id}
                  >
                    <option value="">— Sin especificar —</option>
                    {filteredApiarios.map((a) => (
                      <option key={a.id} value={a.id}>{a.nombre}{a.ubicacion ? ` (${a.ubicacion})` : ''}</option>
                    ))}
                  </select>
                  {form.productor_id && filteredApiarios.length === 0 && (
                    <p className="mt-1 text-[10px] font-mono text-bark-400">Este productor no tiene apiarios registrados.</p>
                  )}
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">
                  {submitting ? 'Guardando...' : 'Crear DTE'}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
              </div>
            </form>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Productor</label>
            <select className="input-field" value={filtroProductor} onChange={(e) => setFiltroProductor(e.target.value)}>
              <option value="">Todos</option>
              {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Estado</label>
            <select className="input-field" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as typeof filtroEstado)}>
              <option value="todos">Todos</option>
              <option value="borrador">Borrador</option>
              <option value="sincronizado">Sincronizado</option>
              <option value="procesado">Procesado</option>
            </select>
          </div>
          <button onClick={fetchDtes} className="btn-secondary ml-auto">Actualizar</button>
        </div>

        {/* Table */}
        <div className="panel">
          <div className="panel-header flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest text-bark-700">Documentos</span>
            {!loading && (
              <span className="font-mono text-xs text-bark-500">{dtes.length} DTE{dtes.length !== 1 ? 's' : ''}</span>
            )}
          </div>

          {loading ? (
            <div className="px-5 py-10 text-center font-mono text-sm text-bark-400">Cargando...</div>
          ) : dtes.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-bark-600 font-medium mb-1">Sin DTEs registrados</p>
              <p className="text-sm text-bark-400 font-mono">Creá un DTE para vincular tambores con trazabilidad SENASA.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-bark-200 bg-parchment/50">
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Nº DTE</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden sm:table-cell">Apiario</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden md:table-cell">Fecha</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Tambores</th>
                    <th className="px-5 py-2.5 text-center font-mono text-[10px] uppercase tracking-widest text-bark-500">Estado</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {dtes.map((dte, i) => (
                    <>
                      <tr
                        key={dte.id}
                        className={`hover:bg-parchment/50 transition-colors cursor-pointer ${i < dtes.length - 1 ? 'border-b border-bark-100' : ''}`}
                        onClick={() => expandDte(dte.id)}
                      >
                        <td className="px-5 py-3 font-mono text-sm font-bold text-bark-800">{dte.numero_dte}</td>
                        <td className="px-5 py-3 text-sm text-bark-700">{dte.productor?.nombre ?? dte.productor_id}</td>
                        <td className="px-5 py-3 text-sm text-bark-500 hidden sm:table-cell">{dte.apiario?.nombre ?? '—'}</td>
                        <td className="px-5 py-3 font-mono text-xs text-bark-500 hidden md:table-cell">
                          {new Date(dte.fecha_emision).toLocaleDateString('es-AR')}
                        </td>
                        <td className="px-5 py-3 font-mono text-sm text-right text-bark-700">{dte.cantidad_tambores ?? 0}</td>
                        <td className="px-5 py-3 text-center">
                          <span className={`badge ${ESTADO_BADGE[dte.estado]}`}>{dte.estado}</span>
                        </td>
                        <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2">
                            {dte.estado === 'borrador' && (
                              <button
                                onClick={() => handleEstadoChange(dte.id, 'sincronizado')}
                                className="btn-secondary border-field-500 text-field-600 hover:bg-field-500/10 text-xs"
                              >
                                Sincronizar
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(dte.id)}
                              className="btn-secondary border-clay-400 text-clay-600 hover:bg-clay-500/10 text-xs"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded detail */}
                      {expandedId === dte.id && (
                        <tr key={`${dte.id}-detail`} className="border-b border-bark-200 bg-parchment/60">
                          <td colSpan={7} className="px-5 py-4">
                            <div className="space-y-4">
                              {/* DTE Info */}
                              <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs font-mono sm:grid-cols-4">
                                <div>
                                  <span className="text-bark-400 uppercase tracking-wider block">Productor</span>
                                  <span className="text-bark-700">{dte.productor?.nombre}</span>
                                </div>
                                <div>
                                  <span className="text-bark-400 uppercase tracking-wider block">CUIT</span>
                                  <span className="text-bark-700">{dte.productor?.cuit}</span>
                                </div>
                                <div>
                                  <span className="text-bark-400 uppercase tracking-wider block">RENAPA</span>
                                  <span className="text-bark-700">{dte.productor?.renapa ?? '—'}</span>
                                </div>
                                <div>
                                  <span className="text-bark-400 uppercase tracking-wider block">Apiario</span>
                                  <span className="text-bark-700">{dte.apiario?.nombre ?? '—'}{dte.apiario?.ubicacion ? ` (${dte.apiario.ubicacion})` : ''}</span>
                                </div>
                              </div>

                              {/* Add tambor */}
                              <div>
                                <p className="text-xs font-bold uppercase tracking-widest text-bark-600 mb-2">Tambores vinculados</p>
                                <form onSubmit={handleAddTambor} className="flex gap-2 mb-3">
                                  <input
                                    type="text"
                                    value={addQr}
                                    onChange={(e) => setAddQr(e.target.value)}
                                    placeholder="Escanear o ingresar QR del tambor..."
                                    className="input-field flex-1"
                                    autoComplete="off"
                                  />
                                  <button
                                    type="submit"
                                    disabled={addingQr || !addQr.trim()}
                                    className="btn-primary disabled:opacity-50 text-xs"
                                  >
                                    {addingQr ? '...' : '+ Vincular'}
                                  </button>
                                </form>
                                {addQrError && (
                                  <p className="mb-2 border border-clay-500 bg-clay-500/10 px-3 py-1.5 text-xs text-clay-600 font-mono">{addQrError}</p>
                                )}

                                {loadingDetail ? (
                                  <p className="font-mono text-xs text-bark-400">Cargando tambores...</p>
                                ) : detailTambores.length === 0 ? (
                                  <p className="font-mono text-xs text-bark-400 italic">Sin tambores vinculados. Escaneá un QR para agregar.</p>
                                ) : (
                                  <div className="border border-bark-200 divide-y divide-bark-100">
                                    {detailTambores.map((t) => (
                                      <div key={t.id} className="flex items-center justify-between px-3 py-2">
                                        <div className="flex items-center gap-3">
                                          <span className="font-mono text-sm font-medium text-bark-800">{t.qr_code}</span>
                                          <span className={`badge text-[10px] ${
                                            t.estado === 'procesado' ? 'border-field-500 bg-field-500/10 text-field-600' :
                                            t.estado === 'en_sala' ? 'border-bark-600 bg-bark-700 text-cream' :
                                            'border-honey-500 bg-honey-400/10 text-honey-600'
                                          }`}>{t.estado}</span>
                                          {t.peso_neto !== null && (
                                            <span className="font-mono text-xs text-bark-500">{t.peso_neto.toFixed(2)} kg</span>
                                          )}
                                        </div>
                                        <button
                                          onClick={() => handleRemoveTambor(t.id)}
                                          className="font-mono text-xs text-clay-500 hover:text-clay-700"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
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
