'use client';

import { useState, useEffect } from 'react';
import { getPrecios, createPrecio, deletePrecio } from '@/app/actions/precios';
import { getProductores } from '@/app/actions/productores';
import type { PrecioMiel, Productor } from '@/types';

const SALA_ID = process.env.NEXT_PUBLIC_SALA_ID!;
const TIPOS_MIEL = ['multifloral', 'eucalipto', 'citrus', 'pradera', 'monte', 'otro'];

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(value);
}

export default function PreciosPage() {
  const [precios, setPrecios] = useState<PrecioMiel[]>([]);
  const [productores, setProductores] = useState<Productor[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    tipo_miel: '',
    productor_id: '',
    precio_por_kilo: '',
    vigente_desde: new Date().toISOString().split('T')[0],
    vigente_hasta: '',
  });

  const fetchData = async () => {
    const [p, pr] = await Promise.all([getPrecios(SALA_ID), getProductores()]);
    setPrecios(p);
    setProductores(pr);
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createPrecio({
      sala_id: SALA_ID,
      tipo_miel: form.tipo_miel || undefined,
      productor_id: form.productor_id || undefined,
      precio_por_kilo: parseFloat(form.precio_por_kilo),
      vigente_desde: form.vigente_desde,
      vigente_hasta: form.vigente_hasta || undefined,
    });
    setShowForm(false);
    setForm({ tipo_miel: '', productor_id: '', precio_por_kilo: '', vigente_desde: new Date().toISOString().split('T')[0], vigente_hasta: '' });
    fetchData();
  };

  const handleDelete = async (id: string) => {
    await deletePrecio(id);
    fetchData();
  };

  // Group by tipo_miel for display
  const grouped = precios.reduce<Record<string, PrecioMiel[]>>((acc, p) => {
    const key = p.tipo_miel ?? 'General (todos los tipos)';
    (acc[key] ??= []).push(p);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-5xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold tracking-tight text-cream">Precios de Miel</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400">
              Por tipo, productor y período de vigencia
            </p>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary">
            {showForm ? 'Cancelar' : '+ Nuevo precio'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6">
        {showForm && (
          <div className="panel mb-5">
            <div className="panel-header">
              <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">Nuevo precio</h2>
            </div>
            <form onSubmit={handleCreate} className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Tipo de miel</label>
                <select value={form.tipo_miel} onChange={(e) => setForm({ ...form, tipo_miel: e.target.value })} className="input-field w-full">
                  <option value="">— Todos los tipos —</option>
                  {TIPOS_MIEL.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Productor</label>
                <select value={form.productor_id} onChange={(e) => setForm({ ...form, productor_id: e.target.value })} className="input-field w-full">
                  <option value="">— Todos los productores —</option>
                  {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">$/kg</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.precio_por_kilo}
                  onChange={(e) => setForm({ ...form, precio_por_kilo: e.target.value })}
                  className="input-field w-full"
                  required
                  min="0"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Vigente desde</label>
                <input type="date" value={form.vigente_desde} onChange={(e) => setForm({ ...form, vigente_desde: e.target.value })} className="input-field w-full" required />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Vigente hasta</label>
                <input type="date" value={form.vigente_hasta} onChange={(e) => setForm({ ...form, vigente_hasta: e.target.value })} className="input-field w-full" placeholder="Sin límite" />
              </div>
              <div className="flex items-end">
                <button type="submit" className="btn-primary">Crear precio</button>
              </div>
            </form>
          </div>
        )}

        <p className="font-mono text-[10px] text-bark-400 mb-4">
          Prioridad: Productor + Tipo → Productor → Tipo → General. El sistema busca el precio más específico.
        </p>

        {Object.entries(grouped).map(([tipo, items]) => (
          <div key={tipo} className="panel mb-4">
            <div className="panel-header">
              <h2 className="text-sm font-bold uppercase tracking-widest text-bark-700">{tipo}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b-2 border-bark-300 bg-bark-100/50">
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">$/kg</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Desde</th>
                    <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Hasta</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((p, i) => (
                    <tr key={p.id} className={`hover:bg-bark-100/50 ${i < items.length - 1 ? 'border-b border-bark-200' : ''}`}>
                      <td className="whitespace-nowrap px-5 py-2.5 text-sm text-bark-700">
                        {p.productor?.nombre ?? 'Todos'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right font-mono text-sm font-bold text-bark-800">
                        {formatCurrency(p.precio_por_kilo)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-bark-500">
                        {new Date(p.vigente_desde).toLocaleDateString('es-AR')}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-bark-500">
                        {p.vigente_hasta ? new Date(p.vigente_hasta).toLocaleDateString('es-AR') : '—'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right">
                        <button onClick={() => handleDelete(p.id)} className="btn-secondary text-xs">Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        {precios.length === 0 && (
          <div className="panel p-8 text-center text-sm italic text-bark-400">
            Sin precios configurados. Se usará el precio base de la sala.
          </div>
        )}
      </main>
    </div>
  );
}
