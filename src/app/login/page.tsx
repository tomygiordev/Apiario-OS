'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { login } from '@/app/actions/auth';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await login(email, password);
    if (result.ok === true) {
      router.push('/');
      router.refresh();
    } else {
      setError(result.error);
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream">
      <div className="w-full max-w-sm">
        <div className="panel">
          <div className="panel-header text-center">
            <h1 className="text-lg font-bold text-bark-800">
              Apiario<span className="font-light italic text-bark-400">OS</span>
            </h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-bark-500 mt-0.5">
              Sala de Extracción
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field w-full"
                placeholder="admin@apiario.local"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-widest text-bark-500 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field w-full"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <p className="border-l-2 border-clay-500 pl-2 text-xs text-clay-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full disabled:opacity-40"
            >
              {loading ? 'Ingresando...' : 'Ingresar'}
            </button>

            <p className="text-center font-mono text-[10px] text-bark-400 mt-4">
              Usuario inicial: admin@apiario.local / admin123
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
