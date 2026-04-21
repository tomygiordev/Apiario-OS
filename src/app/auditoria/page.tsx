'use client';

import { useState, useEffect } from 'react';
import { getAuditLog } from '@/app/actions/audit';
import type { AuditLogEntry } from '@/types';

const ENTIDADES = ['todos', 'liquidacion', 'tambor', 'lote', 'precio_miel', 'productor', 'usuario', 'sala', 'turno', 'dte'];

const ACCION_BADGE: Record<string, string> = {
  crear: 'border-field-500 bg-field-500/10 text-field-600',
  actualizar: 'border-honey-500 bg-honey-400/10 text-honey-600',
  eliminar: 'border-clay-500 bg-clay-500/10 text-clay-600',
  cerrar: 'border-bark-600 bg-bark-700 text-cream',
  cancelar: 'border-bark-300 bg-bark-100 text-bark-400',
  aprobar: 'border-field-500 bg-field-500/10 text-field-600',
  pagar: 'border-field-500 bg-field-500/10 text-field-600',
};

export default function AuditoriaPage() {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [filtroEntidad, setFiltroEntidad] = useState('todos');
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const LIMIT = 50;

  const fetchData = async () => {
    const { entries: e, total: t } = await getAuditLog({
      entidad: filtroEntidad !== 'todos' ? filtroEntidad : undefined,
      limit: LIMIT,
      offset: page * LIMIT,
    });
    setEntries(e);
    setTotal(t);
  };

  useEffect(() => { fetchData(); }, [filtroEntidad, page]);

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b-2 border-bark-300 bg-bark-800">
        <div className="mx-auto max-w-6xl px-6 py-4">
          <h1 className="text-base font-bold tracking-tight text-cream">Auditoría</h1>
          <p className="font-mono text-[10px] uppercase tracking-widest text-bark-400">
            Registro de acciones del sistema · {total} registros
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <span className="font-mono text-[10px] uppercase tracking-widest text-bark-500">Entidad:</span>
          {ENTIDADES.map((e) => (
            <button
              key={e}
              onClick={() => { setFiltroEntidad(e); setPage(0); }}
              className={`badge cursor-pointer ${filtroEntidad === e ? 'border-bark-600 bg-bark-700 text-cream' : 'border-bark-300 bg-bark-100 text-bark-500 hover:bg-bark-200'}`}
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
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Fecha</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Usuario</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Acción</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">Entidad</th>
                  <th className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-bark-500">ID</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm italic text-bark-400">Sin registros</td>
                  </tr>
                ) : (
                  entries.map((entry, i) => (
                    <>
                      <tr
                        key={entry.id}
                        className={`hover:bg-bark-100/50 cursor-pointer ${i < entries.length - 1 && expanded !== entry.id ? 'border-b border-bark-200' : ''}`}
                        onClick={() => setExpanded(expanded === entry.id ? null : entry.id)}
                      >
                        <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-bark-500">
                          {new Date(entry.created_at).toLocaleString('es-AR')}
                        </td>
                        <td className="whitespace-nowrap px-5 py-2.5 text-sm text-bark-700">
                          {entry.usuario_nombre ?? 'Sistema'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-2.5">
                          <span className={`badge ${ACCION_BADGE[entry.accion] ?? 'border-bark-300 bg-bark-100 text-bark-500'}`}>
                            {entry.accion.toUpperCase()}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-bark-600">
                          {entry.entidad}
                        </td>
                        <td className="whitespace-nowrap px-5 py-2.5 font-mono text-[10px] text-bark-400">
                          {entry.entidad_id ? entry.entidad_id.slice(0, 8) + '...' : '—'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-2.5 text-right font-mono text-xs text-bark-400">
                          {(entry.datos_anteriores || entry.datos_nuevos) ? (expanded === entry.id ? '▲' : '▼') : ''}
                        </td>
                      </tr>
                      {expanded === entry.id && (entry.datos_anteriores || entry.datos_nuevos) && (
                        <tr key={`${entry.id}-detail`} className={`${i < entries.length - 1 ? 'border-b border-bark-200' : ''}`}>
                          <td colSpan={6} className="px-5 py-3 bg-bark-100/30">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
                              {entry.datos_anteriores && (
                                <div>
                                  <p className="text-[10px] uppercase tracking-widest text-bark-500 mb-1">Antes</p>
                                  <pre className="bg-white border border-bark-200 p-2 overflow-x-auto text-bark-600 max-h-40">
                                    {JSON.stringify(JSON.parse(entry.datos_anteriores), null, 2)}
                                  </pre>
                                </div>
                              )}
                              {entry.datos_nuevos && (
                                <div>
                                  <p className="text-[10px] uppercase tracking-widest text-bark-500 mb-1">Después</p>
                                  <pre className="bg-white border border-bark-200 p-2 overflow-x-auto text-bark-600 max-h-40">
                                    {JSON.stringify(JSON.parse(entry.datos_nuevos), null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {total > LIMIT && (
            <div className="border-t-2 border-bark-300 px-5 py-3 flex items-center justify-between">
              <p className="font-mono text-xs text-bark-400">
                {page * LIMIT + 1}–{Math.min((page + 1) * LIMIT, total)} de {total}
              </p>
              <div className="flex gap-2">
                <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="btn-secondary disabled:opacity-40">← Anterior</button>
                <button onClick={() => setPage(page + 1)} disabled={(page + 1) * LIMIT >= total} className="btn-secondary disabled:opacity-40">Siguiente →</button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
