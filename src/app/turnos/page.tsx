'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Turno, Productor } from '@/types';
import { getTurnos, createTurno, updateTurnoEstado, deleteTurno } from '@/app/actions/turnos';
import { getProductores } from '@/app/actions/productores';

const SALA_ID = process.env.NEXT_PUBLIC_SALA_ID!;

const ESTADOS: Turno['estado'][] = ['pendiente', 'en_curso', 'completado', 'cancelado'];

const ESTADO_BADGE: Record<Turno['estado'], string> = {
  pendiente: 'border-honey-500 bg-honey-400/10 text-honey-600',
  en_curso: 'border-bark-600 bg-bark-700 text-cream',
  completado: 'border-field-500 bg-field-500/10 text-field-600',
  cancelado: 'border-clay-500 bg-clay-500/10 text-clay-600',
};

function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatHora(iso: string) {
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
}

export default function TurnosPage() {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [productores, setProductores] = useState<Productor[]>([]);
  const [loading, setLoading] = useState(true);
  const [fecha, setFecha] = useState(hoyISO());
  const [estadoFiltro, setEstadoFiltro] = useState<Turno['estado'] | 'todos'>('todos');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    productor_id: '',
    fecha_inicio: '',
    fecha_fin: '',
    observaciones: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingEstado, setEditingEstado] = useState<string | null>(null);

  const fetchTurnos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getTurnos({
        fecha,
        estado: estadoFiltro === 'todos' ? undefined : estadoFiltro,
      });
      setTurnos(data);
    } finally {
      setLoading(false);
    }
  }, [fecha, estadoFiltro]);

  useEffect(() => {
    fetchTurnos();
    getProductores().then(setProductores);
  }, [fetchTurnos]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.productor_id || !form.fecha_inicio) {
      setFormError('Productor y fecha de inicio son obligatorios.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createTurno({
        productor_id: form.productor_id,
        sala_id: SALA_ID,
        fecha_inicio: new Date(form.fecha_inicio).toISOString(),
        fecha_fin: form.fecha_fin ? new Date(form.fecha_fin).toISOString() : undefined,
        observaciones: form.observaciones.trim() || undefined,
      });
      setForm({ productor_id: '', fecha_inicio: '', fecha_fin: '', observaciones: '' });
      setShowForm(false);
      await fetchTurnos();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Error al crear turno');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEstadoChange(id: string, estado: Turno['estado']) {
    setEditingEstado(id);
    try {
      await updateTurnoEstado(id, estado);
      await fetchTurnos();
    } finally {
      setEditingEstado(null);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este turno?')) return;
    await deleteTurno(id);
    await fetchTurnos();
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-cream">Turnos</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400 mt-0.5">
              Gestión de turnos de extracción
            </p>
          </div>
          <button
            onClick={() => { setShowForm(!showForm); setFormError(null); }}
            className="btn-primary"
          >
            {showForm ? '— Cancelar' : '+ Nuevo Turno'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6 space-y-5">

        {/* New Turno Form */}
        {showForm && (
          <div className="panel">
            <div className="panel-header">
              <span className="text-sm font-bold uppercase tracking-widest text-bark-700">Nuevo Turno</span>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {formError && (
                <p className="border border-clay-500 bg-clay-500/10 px-3 py-2 text-sm text-clay-600 font-mono">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Productor <span className="text-clay-500">*</span>
                  </label>
                  <select
                    className="input-field w-full"
                    value={form.productor_id}
                    onChange={(e) => setForm({ ...form, productor_id: e.target.value })}
                    required
                  >
                    <option value="">— Seleccionar —</option>
                    {productores.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre}</option>
                    ))}
                  </select>
                </div>
                <div />
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Inicio <span className="text-clay-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    className="input-field w-full"
                    value={form.fecha_inicio}
                    onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Fin <span className="text-bark-400">(opcional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    className="input-field w-full"
                    value={form.fecha_fin}
                    onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Observaciones
                  </label>
                  <textarea
                    className="input-field w-full resize-none"
                    rows={2}
                    value={form.observaciones}
                    onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
                    placeholder="Notas adicionales..."
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">
                  {submitting ? 'Guardando...' : 'Crear Turno'}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Fecha</label>
            <input
              type="date"
              className="input-field"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Estado</label>
            <select
              className="input-field"
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value as typeof estadoFiltro)}
            >
              <option value="todos">Todos</option>
              {ESTADOS.map((e) => (
                <option key={e} value={e}>{e.replace('_', ' ')}</option>
              ))}
            </select>
          </div>
          <button onClick={fetchTurnos} className="btn-secondary ml-auto">
            Actualizar
          </button>
        </div>

        {/* Turnos table */}
        <div className="panel">
          <div className="panel-header flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
              Turnos
            </span>
            {!loading && (
              <span className="font-mono text-xs text-bark-500">
                {turnos.length} resultado{turnos.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {loading ? (
            <div className="px-5 py-10 text-center font-mono text-sm text-bark-400">Cargando...</div>
          ) : turnos.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-bark-600 font-medium mb-1">Sin turnos para esta fecha</p>
              <p className="text-sm text-bark-400 font-mono">Cambiá la fecha o creá un nuevo turno.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-bark-200 bg-parchment/50">
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Hora</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Estado</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden md:table-cell">Observaciones</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {turnos.map((turno, i) => (
                    <tr
                      key={turno.id}
                      className={`hover:bg-parchment/50 transition-colors ${i < turnos.length - 1 ? 'border-b border-bark-100' : ''}`}
                    >
                      <td className="px-5 py-3 font-mono text-sm text-bark-700 whitespace-nowrap">
                        {formatHora(turno.fecha_inicio)}
                        {turno.fecha_fin && (
                          <span className="text-bark-400"> → {formatHora(turno.fecha_fin)}</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-sm font-medium text-bark-800">
                        {turno.productor?.nombre ?? turno.productor_id}
                      </td>
                      <td className="px-5 py-3">
                        {editingEstado === turno.id ? (
                          <span className="font-mono text-xs text-bark-400">...</span>
                        ) : (
                          <select
                            value={turno.estado}
                            onChange={(e) => handleEstadoChange(turno.id, e.target.value as Turno['estado'])}
                            className={`badge cursor-pointer ${ESTADO_BADGE[turno.estado]} bg-transparent`}
                          >
                            {ESTADOS.map((e) => (
                              <option key={e} value={e}>{e.replace('_', ' ')}</option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-bark-500 hidden md:table-cell max-w-xs truncate">
                        {turno.observaciones ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => handleDelete(turno.id)}
                          className="btn-secondary border-clay-400 text-clay-600 hover:bg-clay-500/10 text-xs"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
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
