'use client';

import { useEffect, useState, useCallback } from 'react';
import type { Apiario, Productor } from '@/types';
import { getApiarios, createApiario, updateApiario, deleteApiario } from '@/app/actions/apiarios';
import { getProductores } from '@/app/actions/productores';

interface ApiarioFormData {
  productor_id: string;
  nombre: string;
  ubicacion: string;
  cantidad_colmenas: string;
}

const emptyForm: ApiarioFormData = {
  productor_id: '',
  nombre: '',
  ubicacion: '',
  cantidad_colmenas: '0',
};

export default function ApiariosPage() {
  const [apiarios, setApiarios] = useState<(Apiario & { productor_nombre?: string })[]>([]);
  const [productores, setProductores] = useState<Productor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtroProductor, setFiltroProductor] = useState('');

  // New form
  const [showNewForm, setShowNewForm] = useState(false);
  const [newForm, setNewForm] = useState<ApiarioFormData>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ApiarioFormData>(emptyForm);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  const fetchApiarios = useCallback(async () => {
    try {
      setError(null);
      const data = await getApiarios(filtroProductor || undefined);
      setApiarios(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar apiarios');
    } finally {
      setLoading(false);
    }
  }, [filtroProductor]);

  useEffect(() => {
    fetchApiarios();
    getProductores().then(setProductores);
  }, [fetchApiarios]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newForm.productor_id || !newForm.nombre.trim()) {
      setFormError('Productor y nombre son obligatorios.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createApiario({
        productor_id: newForm.productor_id,
        nombre: newForm.nombre.trim(),
        ubicacion: newForm.ubicacion.trim() || undefined,
        cantidad_colmenas: parseInt(newForm.cantidad_colmenas, 10) || 0,
      });
      setNewForm(emptyForm);
      setShowNewForm(false);
      await fetchApiarios();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Error al crear apiario');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(a: Apiario) {
    setEditingId(a.id);
    setEditForm({
      productor_id: a.productor_id,
      nombre: a.nombre,
      ubicacion: a.ubicacion ?? '',
      cantidad_colmenas: String(a.cantidad_colmenas),
    });
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError(null);
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    if (!editForm.nombre.trim()) {
      setEditError('El nombre es obligatorio.');
      return;
    }
    setEditSubmitting(true);
    setEditError(null);
    try {
      await updateApiario(editingId, {
        nombre: editForm.nombre.trim(),
        ubicacion: editForm.ubicacion.trim(),
        cantidad_colmenas: parseInt(editForm.cantidad_colmenas, 10) || 0,
      });
      setEditingId(null);
      await fetchApiarios();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : 'Error al actualizar');
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleDelete(id: string, nombre: string) {
    if (!confirm(`¿Eliminar apiario "${nombre}"? Esta acción no se puede deshacer.`)) return;
    try {
      await deleteApiario(id);
      await fetchApiarios();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al eliminar apiario');
    }
  }

  const totalColmenas = apiarios.reduce((s, a) => s + a.cantidad_colmenas, 0);

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-cream">Apiarios</h1>
            <p className="text-xs text-bark-300 font-mono mt-0.5">Gestión de apiarios y colmenas</p>
          </div>
          <div className="flex items-center gap-3">
            {!loading && apiarios.length > 0 && (
              <div className="stat-block border-bark-600 bg-bark-700 text-center shadow-none">
                <p className="font-mono text-base font-bold text-honey-400">{totalColmenas}</p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-bark-400">colmenas</p>
              </div>
            )}
            <button
              onClick={() => { setShowNewForm(!showNewForm); setFormError(null); setNewForm(emptyForm); }}
              className="btn-primary"
            >
              {showNewForm ? '— Cancelar' : '+ Nuevo Apiario'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6 space-y-6">

        {/* New Apiario Form */}
        {showNewForm && (
          <div className="panel">
            <div className="panel-header">
              <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
                Nuevo Apiario
              </span>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {formError && (
                <p className="border border-clay-500 bg-clay-500/10 px-3 py-2 text-sm text-clay-600 font-mono">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Productor <span className="text-clay-500">*</span>
                  </label>
                  <select
                    className="input-field w-full"
                    value={newForm.productor_id}
                    onChange={(e) => setNewForm({ ...newForm, productor_id: e.target.value })}
                    required
                  >
                    <option value="">— Seleccionar —</option>
                    {productores.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Nombre <span className="text-clay-500">*</span>
                  </label>
                  <input
                    className="input-field w-full"
                    value={newForm.nombre}
                    onChange={(e) => setNewForm({ ...newForm, nombre: e.target.value })}
                    placeholder="Apiario Los Aromos"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Ubicación
                  </label>
                  <input
                    className="input-field w-full"
                    value={newForm.ubicacion}
                    onChange={(e) => setNewForm({ ...newForm, ubicacion: e.target.value })}
                    placeholder="Coordenadas o dirección"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Cantidad de Colmenas
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="input-field w-full"
                    value={newForm.cantidad_colmenas}
                    onChange={(e) => setNewForm({ ...newForm, cantidad_colmenas: e.target.value })}
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">
                  {submitting ? 'Guardando...' : 'Guardar Apiario'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowNewForm(false); setFormError(null); setNewForm(emptyForm); }}
                  className="btn-secondary"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filter */}
        <div className="flex flex-wrap items-center gap-3">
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
          <button onClick={fetchApiarios} className="btn-secondary ml-auto">
            Actualizar
          </button>
        </div>

        {/* Table */}
        <div className="panel">
          <div className="panel-header flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
              Apiarios registrados
            </span>
            {!loading && (
              <span className="font-mono text-xs text-bark-500">
                {apiarios.length} apiario{apiarios.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {error && (
            <div className="px-5 py-3 border-b border-bark-200">
              <p className="text-sm text-clay-600 font-mono">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-mono text-bark-500">Cargando...</p>
            </div>
          ) : apiarios.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-bark-600 font-medium mb-1">No hay apiarios registrados</p>
              <p className="text-sm text-bark-400 font-mono">
                Hacé clic en "Nuevo Apiario" para agregar el primero.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-bark-200">
                    <th className="px-5 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Nombre</th>
                    <th className="px-5 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden sm:table-cell">Ubicación</th>
                    <th className="px-5 py-3 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Colmenas</th>
                    <th className="px-5 py-3 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bark-100">
                  {apiarios.map((a) =>
                    editingId === a.id ? (
                      <tr key={a.id} className="bg-parchment">
                        <td colSpan={5} className="px-5 py-4">
                          <form onSubmit={handleUpdate} className="space-y-3">
                            {editError && (
                              <p className="border border-clay-500 bg-clay-500/10 px-3 py-2 text-sm text-clay-600 font-mono">
                                {editError}
                              </p>
                            )}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">Nombre *</label>
                                <input
                                  className="input-field w-full"
                                  value={editForm.nombre}
                                  onChange={(e) => setEditForm({ ...editForm, nombre: e.target.value })}
                                  required
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">Ubicación</label>
                                <input
                                  className="input-field w-full"
                                  value={editForm.ubicacion}
                                  onChange={(e) => setEditForm({ ...editForm, ubicacion: e.target.value })}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">Colmenas</label>
                                <input
                                  type="number"
                                  min="0"
                                  className="input-field w-full"
                                  value={editForm.cantidad_colmenas}
                                  onChange={(e) => setEditForm({ ...editForm, cantidad_colmenas: e.target.value })}
                                />
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button type="submit" disabled={editSubmitting} className="btn-primary disabled:opacity-50">
                                {editSubmitting ? 'Guardando...' : 'Guardar'}
                              </button>
                              <button type="button" onClick={cancelEdit} className="btn-secondary">
                                Cancelar
                              </button>
                            </div>
                          </form>
                        </td>
                      </tr>
                    ) : (
                      <tr key={a.id} className="hover:bg-parchment/50 transition-colors">
                        <td className="px-5 py-3 text-sm font-medium text-bark-800">{a.nombre}</td>
                        <td className="px-5 py-3 text-sm text-bark-600">{a.productor_nombre ?? a.productor_id}</td>
                        <td className="px-5 py-3 text-sm text-bark-500 hidden sm:table-cell">{a.ubicacion ?? '—'}</td>
                        <td className="px-5 py-3 font-mono text-sm text-right text-bark-700">{a.cantidad_colmenas}</td>
                        <td className="px-5 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => startEdit(a)}
                              className="btn-secondary"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => handleDelete(a.id, a.nombre)}
                              className="btn-secondary border-clay-400 text-clay-600 hover:bg-clay-500/10"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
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
