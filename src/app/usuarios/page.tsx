'use client';

import { useState, useEffect } from 'react';
import { getUsuarios, createUsuario, updateUsuario, resetPassword, deleteUsuario } from '@/app/actions/auth';
import { getProductores } from '@/app/actions/productores';
import type { Usuario, Productor, UsuarioRol } from '@/types';

const ROLES: { value: UsuarioRol; label: string }[] = [
  { value: 'admin', label: 'Administrador' },
  { value: 'operador', label: 'Operador' },
  { value: 'productor', label: 'Productor' },
];

const ROL_BADGE: Record<UsuarioRol, string> = {
  admin: 'border-clay-500 bg-clay-500/10 text-clay-600',
  operador: 'border-bark-600 bg-bark-700 text-cream',
  productor: 'border-field-500 bg-field-500/10 text-field-600',
};

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [productores, setProductores] = useState<Productor[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ nombre: '', email: '', password: '', rol: 'operador' as UsuarioRol, productor_id: '' });
  const [error, setError] = useState<string | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);
  const [newPass, setNewPass] = useState('');

  const fetchData = async () => {
    const [u, p] = await Promise.all([getUsuarios(), getProductores()]);
    setUsuarios(u);
    setProductores(p);
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await createUsuario({
        nombre: form.nombre,
        email: form.email,
        password: form.password,
        rol: form.rol,
        productor_id: form.productor_id || undefined,
      });
      setShowForm(false);
      setForm({ nombre: '', email: '', password: '', rol: 'operador', productor_id: '' });
      fetchData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al crear usuario');
    }
  };

  const handleToggleActive = async (u: Usuario) => {
    if (u.activo) {
      await deleteUsuario(u.id);
    } else {
      await updateUsuario(u.id, { activo: true });
    }
    fetchData();
  };

  const handleResetPassword = async (id: string) => {
    if (!newPass.trim()) return;
    await resetPassword(id, newPass);
    setResetId(null);
    setNewPass('');
  };

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-5xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold tracking-tight text-cream">Usuarios</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400">
              Gestión de acceso al sistema
            </p>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary">
            {showForm ? 'Cancelar' : '+ Nuevo'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6">
        {showForm && (
          <div className="panel mb-5">
            <div className="panel-header">
              <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Nuevo usuario</h2>
            </div>
            <form onSubmit={handleCreate} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Nombre</label>
                <input type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="input-field w-full" required />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Email</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field w-full" required />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Contraseña</label>
                <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-field w-full" required minLength={6} />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Rol</label>
                <select value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value as UsuarioRol })} className="input-field w-full">
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              {form.rol === 'productor' && (
                <div className="md:col-span-2">
                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Productor vinculado</label>
                  <select value={form.productor_id} onChange={(e) => setForm({ ...form, productor_id: e.target.value })} className="input-field w-full">
                    <option value="">— Sin vincular —</option>
                    {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.cuit})</option>)}
                  </select>
                </div>
              )}
              {error && <p className="md:col-span-2 border-l-2 border-clay-500 pl-2 text-xs text-clay-600">{error}</p>}
              <div className="md:col-span-2">
                <button type="submit" className="btn-primary">Crear usuario</button>
              </div>
            </form>
          </div>
        )}

        <div className="panel">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b-2 border-bark-300 bg-bark-100/50">
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Nombre</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Email</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Rol</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Estado</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u, i) => (
                  <tr key={u.id} className={`transition-colors hover:bg-bark-100/50 ${i < usuarios.length - 1 ? 'border-b border-bark-200' : ''}`}>
                    <td className="whitespace-nowrap px-5 py-3 text-sm font-medium text-bark-800">{u.nombre}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-bark-500">{u.email}</td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span className={`badge ${ROL_BADGE[u.rol]}`}>{u.rol.toUpperCase()}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span className={`badge ${u.activo ? 'border-field-500 bg-field-500/10 text-field-600' : 'border-bark-300 bg-bark-100 text-bark-400'}`}>
                        {u.activo ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right space-x-2">
                      {resetId === u.id ? (
                        <span className="inline-flex items-center gap-1">
                          <input
                            type="password"
                            value={newPass}
                            onChange={(e) => setNewPass(e.target.value)}
                            placeholder="Nueva contraseña"
                            className="input-field text-xs w-32"
                            autoFocus
                          />
                          <button onClick={() => handleResetPassword(u.id)} className="btn-primary text-xs px-2 py-1">OK</button>
                          <button onClick={() => { setResetId(null); setNewPass(''); }} className="btn-secondary text-xs">✕</button>
                        </span>
                      ) : (
                        <>
                          <button onClick={() => setResetId(u.id)} className="btn-secondary text-xs">Contraseña</button>
                          <button onClick={() => handleToggleActive(u)} className="btn-secondary text-xs">
                            {u.activo ? 'Desactivar' : 'Activar'}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
