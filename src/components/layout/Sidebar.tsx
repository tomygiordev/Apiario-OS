'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { getMe, logout } from '@/app/actions/auth';
import type { Usuario } from '@/types';

const NAV = [
  { href: '/', label: 'Dashboard', code: '01', icon: '⌂' },
  { href: '/productores', label: 'Productores', code: '02', icon: '◎' },
  { href: '/apiarios', label: 'Apiarios', code: '03', icon: '⌘' },
  { href: '/dtes', label: 'DTEs', code: '04', icon: '◈' },
  { href: '/turnos', label: 'Turnos', code: '05', icon: '◷' },
  { href: '/tambores', label: 'Tambores', code: '06', icon: '⬡' },
  { href: '/lotes', label: 'Lotes', code: '07', icon: '▦' },
  { href: '/liquidaciones', label: 'Liquidaciones', code: '08', icon: '₿' },
  { href: '/stock', label: 'Stock', code: '09', icon: '▤' },
  { href: '/precios', label: 'Precios', code: '10', icon: '◇' },
  { href: '/auditoria', label: 'Auditoría', code: '11', icon: '◉', admin: true },
  { href: '/usuarios', label: 'Usuarios', code: '12', icon: '◑', admin: true },
  { href: '/configuracion', label: 'Config.', code: '13', icon: '⚙' },
];

const ROL_LABEL: Record<string, string> = {
  admin: 'ADMIN',
  operador: 'OPERADOR',
  productor: 'PRODUCTOR',
};

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<Usuario | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    getMe().then(setUser);
  }, []);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
    router.refresh();
  };

  const visibleNav = NAV.filter(
    (item) => !item.admin || user?.rol === 'admin'
  );

  return (
    <>
      {/* ─── Desktop sidebar ─── */}
      <nav className="hidden md:flex w-48 flex-shrink-0 bg-bark-800 flex-col border-r-2 border-bark-700">
        <div className="px-4 py-5 border-b-2 border-bark-700">
          <span className="text-cream font-bold text-base tracking-tight">
            Apiario<span className="font-light italic text-bark-400">OS</span>
          </span>
          <p className="font-mono text-[9px] uppercase tracking-widest text-bark-500 mt-0.5">
            Sala de Extracción
          </p>
        </div>
        <ul className="flex-1 py-2 overflow-y-auto">
          {visibleNav.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                  isActive(item.href)
                    ? 'bg-bark-700 text-honey-400 font-medium border-l-2 border-honey-500'
                    : 'text-bark-300 hover:bg-bark-700/50 hover:text-cream border-l-2 border-transparent'
                }`}
              >
                <span className="font-mono text-[10px] text-bark-500 w-4 shrink-0">{item.code}</span>
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        {user && (
          <div className="border-t border-bark-700 px-4 py-3">
            <p className="text-xs text-cream truncate">{user.nombre}</p>
            <p className="font-mono text-[9px] text-bark-500 uppercase tracking-widest">
              {ROL_LABEL[user.rol] ?? user.rol}
            </p>
            <button
              onClick={handleLogout}
              className="mt-2 font-mono text-[10px] text-bark-400 hover:text-clay-500 transition-colors"
            >
              Cerrar sesión
            </button>
          </div>
        )}
        <div className="px-4 py-3 border-t border-bark-700">
          <p className="font-mono text-[9px] text-bark-600 uppercase tracking-widest">v0.2.0</p>
        </div>
      </nav>

      {/* ─── Mobile top bar ─── */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between bg-bark-800 border-b-2 border-bark-700 px-4 py-3">
        <span className="text-cream font-bold text-sm tracking-tight">
          Apiario<span className="font-light italic text-bark-400">OS</span>
        </span>
        <div className="flex items-center gap-3">
          {user && (
            <span className="font-mono text-[9px] text-bark-400 uppercase">
              {ROL_LABEL[user.rol]}
            </span>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="text-bark-300 hover:text-cream p-1"
            aria-label="Menú"
          >
            {mobileOpen ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* ─── Mobile dropdown menu ─── */}
      {mobileOpen && (
        <div className="md:hidden fixed top-[52px] left-0 right-0 z-40 bg-bark-800 border-b-2 border-bark-700 shadow-lg max-h-[80vh] overflow-y-auto">
          <ul className="py-1">
            {visibleNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 px-5 py-3 text-sm transition-colors ${
                    isActive(item.href)
                      ? 'bg-bark-700 text-honey-400 font-medium'
                      : 'text-bark-300 active:bg-bark-700'
                  }`}
                >
                  <span className="font-mono text-[10px] text-bark-500 w-5 shrink-0">{item.code}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          {user && (
            <div className="border-t border-bark-700 px-5 py-3 flex items-center justify-between">
              <div>
                <p className="text-xs text-cream">{user.nombre}</p>
                <p className="font-mono text-[9px] text-bark-500">{ROL_LABEL[user.rol]}</p>
              </div>
              <button
                onClick={handleLogout}
                className="font-mono text-[10px] text-bark-400 hover:text-clay-500"
              >
                Salir
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─── Mobile overlay ─── */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-30"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </>
  );
}
