'use client';

import { useState, useEffect, useRef, useTransition } from 'react';
import type { Tambor } from '@/types';
import { getTamboresEnSala, getTamborPorQrConProductor, marcarTamborProcesado } from '@/app/actions/tambores';
import { QrScanner } from '@/components/QrScanner';

function formatFecha(iso?: string): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function EstadoBadge({ estado }: { estado: Tambor['estado'] }) {
  const map: Record<Tambor['estado'], string> = {
    vacio: 'border-bark-300 bg-parchment text-bark-600',
    lleno: 'border-honey-500 bg-honey-400/20 text-honey-600',
    en_sala: 'border-field-600 bg-field-500/20 text-field-600',
    procesado: 'border-bark-600 bg-bark-600/10 text-bark-700',
  };
  return (
    <span className={`badge ${map[estado]}`}>
      {estado}
    </span>
  );
}

const TIPOS_MIEL = ['multifloral', 'eucalipto', 'citrus', 'pradera', 'monte', 'otro'] as const;

interface ProcessForm {
  tambor_id: string;
  peso_bruto: string;
  tara: string;
  humedad: string;
  color_pfund: string;
  hmf: string;
  diastasa: string;
  tipo_miel: string;
  observaciones_calidad: string;
}

export default function TamboresPage() {
  const [tamboresEnSala, setTamboresEnSala] = useState<Tambor[]>([]);
  const [loading, setLoading] = useState(true);

  // QR search state
  const [qrInput, setQrInput] = useState('');
  const [qrResult, setQrResult] = useState<Tambor | null>(null);
  const [qrError, setQrError] = useState('');
  const [qrSearching, setQrSearching] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const qrRef = useRef<HTMLInputElement>(null);

  // Process form state
  const [processForm, setProcessForm] = useState<ProcessForm | null>(null);
  const [isPending, startTransition] = useTransition();
  const [processError, setProcessError] = useState('');

  useEffect(() => {
    qrRef.current?.focus();
    fetchTambores();
  }, []);

  async function fetchTambores() {
    setLoading(true);
    const data = await getTamboresEnSala();
    setTamboresEnSala(data);
    setLoading(false);
  }

  async function handleQrSearch(e: React.FormEvent) {
    e.preventDefault();
    const qr = qrInput.trim();
    if (!qr) return;

    setQrSearching(true);
    setQrResult(null);
    setQrError('');

    const tambor = await getTamborPorQrConProductor(qr);
    if (tambor) {
      setQrResult(tambor);
    } else {
      setQrError(`No se encontró ningún tambor con QR "${qr}".`);
    }
    setQrSearching(false);
  }

  function openProcessForm(tambor: Tambor) {
    setProcessForm({
      tambor_id: tambor.id,
      peso_bruto: '',
      tara: '',
      humedad: '',
      color_pfund: '',
      hmf: '',
      diastasa: '',
      tipo_miel: '',
      observaciones_calidad: '',
    });
    setProcessError('');
  }

  function closeProcessForm() {
    setProcessForm(null);
    setProcessError('');
  }

  function pesoNeto(): number {
    if (!processForm) return 0;
    const pb = parseFloat(processForm.peso_bruto);
    const t = parseFloat(processForm.tara);
    if (isNaN(pb) || isNaN(t)) return 0;
    return Math.max(0, pb - t);
  }

  function handleConfirmProcesar() {
    if (!processForm) return;
    const pb = parseFloat(processForm.peso_bruto);
    const t = parseFloat(processForm.tara);

    if (isNaN(pb) || pb <= 0) {
      setProcessError('Ingresá un peso bruto válido.');
      return;
    }
    if (isNaN(t) || t < 0) {
      setProcessError('Ingresá una tara válida.');
      return;
    }
    if (t >= pb) {
      setProcessError('La tara no puede ser mayor o igual al peso bruto.');
      return;
    }

    const calidad = {
      humedad: processForm.humedad ? parseFloat(processForm.humedad) : undefined,
      color_pfund: processForm.color_pfund ? parseFloat(processForm.color_pfund) : undefined,
      hmf: processForm.hmf ? parseFloat(processForm.hmf) : undefined,
      diastasa: processForm.diastasa ? parseFloat(processForm.diastasa) : undefined,
      tipo_miel: processForm.tipo_miel || undefined,
      observaciones_calidad: processForm.observaciones_calidad.trim() || undefined,
    };

    startTransition(async () => {
      try {
        await marcarTamborProcesado(processForm.tambor_id, pb, t, calidad);
        closeProcessForm();
        await fetchTambores();
      } catch (err) {
        setProcessError(err instanceof Error ? err.message : 'Error al procesar.');
      }
    });
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <h1 className="font-display text-xl font-bold text-cream">Pesaje de Tambores</h1>
          <span className="badge border-honey-500 bg-honey-400/20 text-honey-500">
            {tamboresEnSala.length} en sala
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6 space-y-6">

        {/* QR Search */}
        <section className="panel">
          <div className="panel-header">
            <p className="text-sm font-bold uppercase tracking-widest text-bark-700">Buscar por QR</p>
          </div>
          <div className="px-5 py-4 space-y-4">
            <form onSubmit={handleQrSearch} className="flex gap-2">
              <input
                ref={qrRef}
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Escanear o ingresar código QR..."
                className="input-field flex-1"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowCamera(true)}
                className="btn-secondary px-3"
                title="Escanear con cámara"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
              <button
                type="submit"
                disabled={qrSearching || !qrInput.trim()}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {qrSearching ? 'Buscando…' : 'Buscar'}
              </button>
            </form>
            {showCamera && (
              <QrScanner
                onScan={(code) => {
                  setShowCamera(false);
                  setQrInput(code);
                  // auto-search after scan
                  getTamborPorQrConProductor(code).then((tambor) => {
                    if (tambor) setQrResult(tambor);
                    else setQrError(`No se encontró ningún tambor con QR "${code}".`);
                  });
                }}
                onClose={() => setShowCamera(false)}
              />
            )}

            {qrError && (
              <p className="border border-clay-500 bg-clay-500/10 px-4 py-2 font-mono text-sm text-clay-600">
                {qrError}
              </p>
            )}

            {qrResult && (
              <div className="border border-bark-300 bg-white px-4 py-3 space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-mono text-sm font-bold text-bark-800">{qrResult.qr_code}</p>
                    <p className="text-sm text-bark-600">
                      Productor:{' '}
                      <span className="font-medium text-bark-800">
                        {qrResult.productor?.nombre ?? qrResult.productor_id}
                      </span>
                    </p>
                    <div className="flex items-center gap-3 text-xs text-bark-500">
                      <EstadoBadge estado={qrResult.estado} />
                      {qrResult.fecha_ingreso_sala && (
                        <span className="font-mono">Ingreso: {formatFecha(qrResult.fecha_ingreso_sala)}</span>
                      )}
                    </div>
                  </div>
                  {qrResult.estado === 'en_sala' && (
                    <button
                      className="btn-primary shrink-0"
                      onClick={() => openProcessForm(qrResult)}
                    >
                      Procesar
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Tambores en sala */}
        <section className="panel">
          <div className="panel-header flex items-center justify-between">
            <p className="text-sm font-bold uppercase tracking-widest text-bark-700">Tambores en Sala</p>
            <button onClick={fetchTambores} className="btn-secondary text-xs">
              Actualizar
            </button>
          </div>

          {loading ? (
            <div className="px-5 py-8 text-center font-mono text-sm text-bark-400">Cargando…</div>
          ) : tamboresEnSala.length === 0 ? (
            <div className="px-5 py-8 text-center font-mono text-sm text-bark-400">
              No hay tambores en sala en este momento.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-bark-200 bg-parchment">
                    <th className="px-5 py-2 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">QR Code</th>
                    <th className="px-5 py-2 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Productor</th>
                    <th className="px-5 py-2 text-left font-mono text-[10px] uppercase tracking-widest text-bark-500">Ingreso</th>
                    <th className="px-5 py-2 text-right font-mono text-[10px] uppercase tracking-widest text-bark-500">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {tamboresEnSala.map((t) => (
                    <>
                      <tr key={t.id} className="border-b border-bark-100 hover:bg-parchment/50 transition-colors">
                        <td className="px-5 py-3 font-mono text-sm font-bold text-bark-800">{t.qr_code}</td>
                        <td className="px-5 py-3 text-sm text-bark-700">
                          {t.productor?.nombre ?? (
                            <span className="font-mono text-xs text-bark-400">{t.productor_id}</span>
                          )}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-bark-500">{formatFecha(t.fecha_ingreso_sala)}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            className="btn-primary text-xs"
                            onClick={() => openProcessForm(t)}
                          >
                            Procesar
                          </button>
                        </td>
                      </tr>

                      {/* Inline process form */}
                      {processForm?.tambor_id === t.id && (
                        <tr key={`${t.id}-form`} className="border-b border-bark-300 bg-parchment">
                          <td colSpan={4} className="px-5 py-4">
                            <div className="space-y-3">
                              <p className="text-sm font-bold uppercase tracking-widest text-bark-700">
                                Registrar Pesaje — {t.qr_code}
                              </p>
                              {/* Pesaje */}
                              <div className="flex flex-wrap gap-4 items-end">
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">
                                    Peso Bruto (kg) <span className="text-clay-500">*</span>
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={processForm.peso_bruto}
                                    onChange={(e) =>
                                      setProcessForm((f) => f ? { ...f, peso_bruto: e.target.value } : f)
                                    }
                                    className="input-field w-36"
                                    autoFocus
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">
                                    Tara (kg) <span className="text-clay-500">*</span>
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={processForm.tara}
                                    onChange={(e) =>
                                      setProcessForm((f) => f ? { ...f, tara: e.target.value } : f)
                                    }
                                    className="input-field w-36"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">
                                    Peso Neto
                                  </label>
                                  <div className="flex h-[38px] items-center border-2 border-bark-300 bg-bark-50 px-3 font-mono text-sm font-bold text-bark-800 w-36">
                                    {pesoNeto().toFixed(2)} kg
                                  </div>
                                </div>
                              </div>

                              {/* Análisis de calidad */}
                              <p className="text-[10px] font-mono uppercase tracking-widest text-bark-500 mt-3 mb-1">
                                Análisis de calidad <span className="text-bark-400">(opcional)</span>
                              </p>
                              <div className="flex flex-wrap gap-4 items-end">
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">Humedad %</label>
                                  <input type="number" step="0.1" min="0" max="100"
                                    value={processForm.humedad}
                                    onChange={(e) => setProcessForm((f) => f ? { ...f, humedad: e.target.value } : f)}
                                    className="input-field w-28" placeholder="18.5"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">Color (Pfund)</label>
                                  <input type="number" step="1" min="0"
                                    value={processForm.color_pfund}
                                    onChange={(e) => setProcessForm((f) => f ? { ...f, color_pfund: e.target.value } : f)}
                                    className="input-field w-28" placeholder="45"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">HMF (mg/kg)</label>
                                  <input type="number" step="0.1" min="0"
                                    value={processForm.hmf}
                                    onChange={(e) => setProcessForm((f) => f ? { ...f, hmf: e.target.value } : f)}
                                    className="input-field w-28" placeholder="12.0"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">Diastasa</label>
                                  <input type="number" step="0.1" min="0"
                                    value={processForm.diastasa}
                                    onChange={(e) => setProcessForm((f) => f ? { ...f, diastasa: e.target.value } : f)}
                                    className="input-field w-28" placeholder="15.0"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500">Tipo de miel</label>
                                  <select
                                    value={processForm.tipo_miel}
                                    onChange={(e) => setProcessForm((f) => f ? { ...f, tipo_miel: e.target.value } : f)}
                                    className="input-field w-36"
                                  >
                                    <option value="">— Sin especificar —</option>
                                    {TIPOS_MIEL.map((t) => <option key={t} value={t}>{t}</option>)}
                                  </select>
                                </div>
                              </div>
                              <div className="mt-2">
                                <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">Observaciones calidad</label>
                                <input type="text"
                                  value={processForm.observaciones_calidad}
                                  onChange={(e) => setProcessForm((f) => f ? { ...f, observaciones_calidad: e.target.value } : f)}
                                  className="input-field w-full" placeholder="Notas de laboratorio..."
                                />
                              </div>

                              <div className="flex gap-2 mt-3">
                                <button
                                  className="btn-primary"
                                  onClick={handleConfirmProcesar}
                                  disabled={isPending}
                                >
                                  {isPending ? 'Guardando…' : 'Confirmar Pesaje'}
                                </button>
                                <button
                                  className="btn-secondary"
                                  onClick={closeProcessForm}
                                  disabled={isPending}
                                >
                                  Cancelar
                                </button>
                              </div>
                              {processError && (
                                <p className="font-mono text-xs text-clay-600">{processError}</p>
                              )}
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
        </section>
      </main>
    </div>
  );
}
