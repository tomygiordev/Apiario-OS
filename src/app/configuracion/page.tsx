'use client';

import { useState, useEffect } from 'react';
import type { SalaExtraccion } from '@/types';
import { getSala, upsertSala } from '@/app/actions/salas';

const SALA_ID = process.env.NEXT_PUBLIC_SALA_ID!;

interface SalaForm {
  nombre: string;
  cuit: string;
  direccion: string;
  capacidad_diaria_tambores: string;
  precio_por_kilo: string;
  comision_porcentaje: string;
}

const emptyForm = (sala?: SalaExtraccion | null): SalaForm => ({
  nombre: sala?.nombre ?? '',
  cuit: sala?.cuit ?? '',
  direccion: sala?.direccion ?? '',
  capacidad_diaria_tambores: String(sala?.capacidad_diaria_tambores ?? 100),
  precio_por_kilo: String(sala?.precio_por_kilo ?? 0),
  comision_porcentaje: String(sala?.comision_porcentaje ?? 10),
});

function InfoRow({ label, value }: { label: string; value: string | number | undefined }) {
  return (
    <div className="flex items-baseline justify-between border-b border-bark-100 py-2.5 last:border-0">
      <span className="font-mono text-[10px] uppercase tracking-widest text-bark-500">{label}</span>
      <span className="font-mono text-sm text-bark-800">{value ?? '—'}</span>
    </div>
  );
}

export default function ConfiguracionPage() {
  const [sala, setSala] = useState<SalaExtraccion | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<SalaForm>(emptyForm());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function fetchSala() {
    setLoading(true);
    const data = await getSala(SALA_ID);
    setSala(data);
    setLoading(false);
    if (!data) setEditing(true);
  }

  useEffect(() => {
    fetchSala();
  }, []);

  function startEdit() {
    setForm(emptyForm(sala));
    setError(null);
    setSuccess(false);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nombre.trim() || !form.cuit.trim()) {
      setError('Nombre y CUIT son obligatorios.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(false);
    try {
      const updated = await upsertSala({
        id: SALA_ID,
        nombre: form.nombre.trim(),
        cuit: form.cuit.trim(),
        direccion: form.direccion.trim() || undefined,
        capacidad_diaria_tambores: parseInt(form.capacidad_diaria_tambores, 10) || 100,
        precio_por_kilo: parseFloat(form.precio_por_kilo) || 0,
        comision_porcentaje: parseFloat(form.comision_porcentaje) || 10,
      });
      setSala(updated);
      setEditing(false);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSubmitting(false);
    }
  }

  function field(key: keyof SalaForm, label: string, extra?: { type?: string; placeholder?: string }) {
    return (
      <div>
        <label className="block text-[10px] font-mono uppercase tracking-widest text-bark-600 mb-1">
          {label}
        </label>
        <input
          type={extra?.type ?? 'text'}
          step={extra?.type === 'number' ? '0.01' : undefined}
          className="input-field w-full"
          value={form[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          placeholder={extra?.placeholder}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-4xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-cream">Configuración</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400 mt-0.5">
              Datos de la sala de extracción
            </p>
          </div>
          {sala && !editing && (
            <button onClick={startEdit} className="btn-primary">
              Editar
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-6 space-y-5">

        {loading ? (
          <div className="panel px-5 py-10 text-center font-mono text-sm text-bark-400">
            Cargando...
          </div>
        ) : !sala && !editing ? (
          <div className="panel px-5 py-10 text-center">
            <p className="font-medium text-bark-700 mb-2">No hay sala configurada</p>
            <p className="font-mono text-xs text-bark-400 mb-4">
              ID esperado: <span className="text-bark-600">{SALA_ID}</span>
            </p>
            <button onClick={() => setEditing(true)} className="btn-primary">
              Configurar Sala
            </button>
          </div>
        ) : editing ? (
          <div className="panel">
            <div className="panel-header">
              <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
                {sala ? 'Editar Sala' : 'Configuración Inicial'}
              </span>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {!sala && (
                <div className="border border-honey-500 bg-honey-400/10 px-4 py-3">
                  <p className="text-sm text-honey-600 font-mono">
                    Primera configuración — completá los datos de la sala para comenzar.
                  </p>
                </div>
              )}
              {error && (
                <p className="border border-clay-500 bg-clay-500/10 px-3 py-2 text-sm text-clay-600 font-mono">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {field('nombre', 'Nombre de la sala *', { placeholder: 'Sala Central Los Aromos' })}
                {field('cuit', 'CUIT *', { placeholder: '30-12345678-9' })}
                <div className="sm:col-span-2">
                  {field('direccion', 'Dirección', { placeholder: 'Calle, número, localidad' })}
                </div>
                {field('capacidad_diaria_tambores', 'Cap. diaria (tambores)', { type: 'number', placeholder: '100' })}
                {field('precio_por_kilo', 'Precio por kilo ($)', { type: 'number', placeholder: '0.00' })}
                {field('comision_porcentaje', 'Comisión (%)', { type: 'number', placeholder: '10' })}
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">
                  {submitting ? 'Guardando...' : 'Guardar'}
                </button>
                {sala && (
                  <button type="button" onClick={cancelEdit} className="btn-secondary">
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </div>
        ) : sala ? (
          <>
            {success && (
              <div className="border-2 border-field-500 bg-field-500/10 px-5 py-3">
                <p className="text-sm text-field-600 font-mono">✓ Configuración guardada correctamente.</p>
              </div>
            )}
            <div className="panel">
              <div className="panel-header">
                <span className="text-sm font-bold uppercase tracking-widest text-bark-700">
                  Datos de la Sala
                </span>
              </div>
              <div className="px-5 py-4">
                <InfoRow label="Nombre" value={sala.nombre} />
                <InfoRow label="CUIT" value={sala.cuit} />
                <InfoRow label="Dirección" value={sala.direccion} />
                <InfoRow label="Cap. diaria (tambores)" value={sala.capacidad_diaria_tambores} />
                <InfoRow label="Precio por kilo" value={`$${sala.precio_por_kilo.toFixed(2)}`} />
                <InfoRow label="Comisión" value={`${sala.comision_porcentaje}%`} />
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <span className="text-sm font-bold uppercase tracking-widest text-bark-700">Sistema</span>
              </div>
              <div className="px-5 py-4">
                <InfoRow label="Sala ID" value={SALA_ID} />
                <InfoRow label="Última actualización" value={new Date(sala.updated_at).toLocaleString('es-AR')} />
              </div>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
