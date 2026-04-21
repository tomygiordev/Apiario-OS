'use client';

import { useEffect, useState } from 'react';
import type { Productor } from '@/types';
import {
  getProductores,
  createProductor,
  updateProductor,
  deleteProductor,
} from '@/app/actions/productores';

interface ProductorFormData {
  nombre: string;
  cuit: string;
  renapa: string;
  email: string;
  telefono: string;
  direccion: string;
}

const emptyForm: ProductorFormData = {
  nombre: '',
  cuit: '',
  renapa: '',
  email: '',
  telefono: '',
  direccion: '',
};

export default function ProductoresPage() {
  const [productores, setProductores] = useState<Productor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New productor form
  const [showNewForm, setShowNewForm] = useState(false);
  const [newForm, setNewForm] = useState<ProductorFormData>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ProductorFormData>(emptyForm);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  async function loadProductores() {
    try {
      setError(null);
      const data = await getProductores();
      setProductores(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar productores');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProductores();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newForm.nombre.trim() || !newForm.cuit.trim()) {
      setFormError('Nombre y CUIT son obligatorios.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createProductor({
        nombre: newForm.nombre.trim(),
        cuit: newForm.cuit.trim(),
        renapa: newForm.renapa.trim() || undefined,
        email: newForm.email.trim() || undefined,
        telefono: newForm.telefono.trim() || undefined,
        direccion: newForm.direccion.trim() || undefined,
      });
      setNewForm(emptyForm);
      setShowNewForm(false);
      await loadProductores();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Error al crear productor');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(p: Productor) {
    setEditingId(p.id);
    setEditForm({
      nombre: p.nombre,
      cuit: p.cuit,
      renapa: p.renapa ?? '',
      email: p.email ?? '',
      telefono: p.telefono ?? '',
      direccion: p.direccion ?? '',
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
    if (!editForm.nombre.trim() || !editForm.cuit.trim()) {
      setEditError('Nombre y CUIT son obligatorios.');
      return;
    }
    setEditSubmitting(true);
    setEditError(null);
    try {
      await updateProductor(editingId, {
        nombre: editForm.nombre.trim(),
        cuit: editForm.cuit.trim(),
        renapa: editForm.renapa.trim(),
        email: editForm.email.trim(),
        telefono: editForm.telefono.trim(),
        direccion: editForm.direccion.trim(),
      });
      setEditingId(null);
      await loadProductores();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : 'Error al actualizar');
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleDelete(id: string, nombre: string) {
    if (!confirm(`¿Eliminar a "${nombre}"? Esta acción no se puede deshacer.`)) return;
    try {
      await deleteProductor(id);
      await loadProductores();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al eliminar productor');
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-cream" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>
              Productores
            </h1>
            <p className="text-xs text-bark-300 font-mono mt-0.5">Gestión de productores apícolas</p>
          </div>
          <button
            onClick={() => { setShowNewForm(!showNewForm); setFormError(null); setNewForm(emptyForm); }}
            className="btn-primary"
          >
            {showNewForm ? '— Cancelar' : '+ Nuevo Productor'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6 space-y-6">

        {/* New Productor Form */}
        {showNewForm && (
          <div className="panel">
            <div className="panel-header">
              <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
                Nuevo Productor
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
                    Nombre <span className="text-clay-500">*</span>
                  </label>
                  <input
                    className="input-field w-full"
                    value={newForm.nombre}
                    onChange={(e) => setNewForm({ ...newForm, nombre: e.target.value })}
                    placeholder="Razón social o nombre"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    CUIT <span className="text-clay-500">*</span>
                  </label>
                  <input
                    className="input-field w-full"
                    value={newForm.cuit}
                    onChange={(e) => setNewForm({ ...newForm, cuit: e.target.value })}
                    placeholder="20-12345678-9"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    RENAPA
                  </label>
                  <input
                    className="input-field w-full"
                    value={newForm.renapa}
                    onChange={(e) => setNewForm({ ...newForm, renapa: e.target.value })}
                    placeholder="Nº registro SENASA"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    className="input-field w-full"
                    value={newForm.email}
                    onChange={(e) => setNewForm({ ...newForm, email: e.target.value })}
                    placeholder="productor@ejemplo.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Teléfono
                  </label>
                  <input
                    className="input-field w-full"
                    value={newForm.telefono}
                    onChange={(e) => setNewForm({ ...newForm, telefono: e.target.value })}
                    placeholder="011 1234-5678"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-mono uppercase tracking-widest text-bark-600 mb-1">
                    Dirección
                  </label>
                  <input
                    className="input-field w-full"
                    value={newForm.direccion}
                    onChange={(e) => setNewForm({ ...newForm, direccion: e.target.value })}
                    placeholder="Calle, número, localidad"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">
                  {submitting ? 'Guardando...' : 'Guardar Productor'}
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

        {/* Table */}
        <div className="panel">
          <div className="panel-header flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
              Productores registrados
            </span>
            {!loading && (
              <span className="font-mono text-xs text-bark-500">{productores.length} registro{productores.length !== 1 ? 's' : ''}</span>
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
          ) : productores.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-bark-600 font-medium mb-1">No hay productores registrados</p>
              <p className="text-sm text-bark-400 font-mono">
                Hacé clic en "Nuevo Productor" para agregar el primero.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-bark-200">
                    <th className="px-5 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Nombre</th>
                    <th className="px-5 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">CUIT</th>
                    <th className="px-5 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden sm:table-cell">RENAPA</th>
                    <th className="px-5 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500 hidden md:table-cell">Email</th>
                    <th className="px-5 py-3 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bark-100">
                  {productores.map((p) =>
                    editingId === p.id ? (
                      <tr key={p.id} className="bg-parchment">
                        <td colSpan={5} className="px-5 py-4">
                          <form onSubmit={handleUpdate} className="space-y-3">
                            {editError && (
                              <p className="border border-clay-500 bg-clay-500/10 px-3 py-2 text-sm text-clay-600 font-mono">
                                {editError}
                              </p>
                            )}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">CUIT *</label>
                                <input
                                  className="input-field w-full"
                                  value={editForm.cuit}
                                  onChange={(e) => setEditForm({ ...editForm, cuit: e.target.value })}
                                  required
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">RENAPA</label>
                                <input
                                  className="input-field w-full"
                                  value={editForm.renapa}
                                  onChange={(e) => setEditForm({ ...editForm, renapa: e.target.value })}
                                  placeholder="Nº registro SENASA"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">Email</label>
                                <input
                                  type="email"
                                  className="input-field w-full"
                                  value={editForm.email}
                                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">Teléfono</label>
                                <input
                                  className="input-field w-full"
                                  value={editForm.telefono}
                                  onChange={(e) => setEditForm({ ...editForm, telefono: e.target.value })}
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-500 mb-1">Dirección</label>
                                <input
                                  className="input-field w-full"
                                  value={editForm.direccion}
                                  onChange={(e) => setEditForm({ ...editForm, direccion: e.target.value })}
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
                      <tr key={p.id} className="hover:bg-parchment/50 transition-colors">
                        <td className="px-5 py-3 text-sm font-medium text-bark-800">{p.nombre}</td>
                        <td className="px-5 py-3 font-mono text-sm text-bark-600">{p.cuit}</td>
                        <td className="px-5 py-3 font-mono text-sm text-bark-500 hidden sm:table-cell">{p.renapa ?? '—'}</td>
                        <td className="px-5 py-3 text-sm text-bark-500 hidden md:table-cell">{p.email ?? '—'}</td>
                        <td className="px-5 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => startEdit(p)}
                              className="btn-secondary"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => handleDelete(p.id, p.nombre)}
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
