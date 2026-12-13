import { useId, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { levelFor, totalXp } from '@/lib/gamification';
import { Avatar, Icon, Sheet, cx } from './ui';
import { navigate } from './router';
import { QuickAdd } from './QuickAdd';
import { setMode } from '@/data/db';

export const NAV = [
  { path: '/', label: 'Inicio', icon: 'Home' },
  { path: '/dia', label: 'Mi día', icon: 'CalendarCheck' },
  { path: '/metas', label: 'Metas', icon: 'Target' },
  { path: '/proyectos', label: 'Proyectos', icon: 'FolderKanban' },
  { path: '/habitos', label: 'Hábitos', icon: 'Repeat' },
  { path: '/mi1', label: 'Mi 1%', icon: 'Sprout' },
  { path: '/diario', label: 'Diario personal', icon: 'NotebookPen' },
  { path: '/estadisticas', label: 'Estadísticas', icon: 'BarChart3' },
  { path: '/coach', label: 'Mi coach', icon: 'Bot' },
  { path: '/logros', label: 'Logros', icon: 'Medal' },
  { path: '/ajustes', label: 'Configuración', icon: 'Settings' },
];

function Logo() {
  const gid = `lg${useId().replace(/:/g, '')}`;
  return (
    <button onClick={() => navigate('/')} className="flex items-center gap-2.5" aria-label="ONE% inicio">
      <svg width="34" height="34" viewBox="0 0 512 512" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#34D399" />
            <stop offset=".5" stopColor="#4F80FF" />
            <stop offset="1" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        <rect width="512" height="512" rx="130" className="fill-ink-950 dark:fill-ink-800" />
        <circle cx="256" cy="256" r="150" fill="none" stroke={`url(#${gid})`} strokeWidth="48" strokeLinecap="round" strokeDasharray="700 943" transform="rotate(-90 256 256)" />
      </svg>
      <span className="text-lg font-extrabold tracking-tight">
        ONE<span className="text-[var(--accent)]">%</span>
      </span>
    </button>
  );
}

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  const s = useStore();
  const [quick, setQuick] = useState(false);
  const [menu, setMenu] = useState(false);
  const lvl = levelFor(totalXp(s.xp));
  const active = (p: string) => (p === '/' ? path === '/' : path.startsWith(p));

  const mobileNav = [
    { path: '/', label: 'Inicio', icon: 'Home' },
    { path: '/metas', label: 'Metas', icon: 'Target' },
    { path: '+', label: 'Registrar', icon: 'Plus' },
    { path: '/habitos', label: 'Hábitos', icon: 'Repeat' },
    { path: '/estadisticas', label: 'Progreso', icon: 'BarChart3' },
  ];

  return (
    <div className="min-h-[100dvh]">
      {s.mode === 'demo' && (
        <div className="sticky top-0 z-40 flex items-center justify-center gap-3 bg-gradient-to-r from-learn to-prod px-4 py-2 text-center text-xs font-semibold text-white">
          <Icon name="FlaskConical" size={14} /> Modo demostración · datos ficticios separados de tus registros
          <button
            className="rounded-lg bg-white/20 px-2 py-0.5"
            onClick={() => {
              setMode('personal');
              location.hash = '/';
              location.reload();
            }}
          >
            Salir
          </button>
        </div>
      )}

      {/* Sidebar escritorio */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-slate-200/70 bg-white/70 px-4 py-6 backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/80 lg:flex" style={s.mode === 'demo' ? { top: 32 } : undefined}>
        <div className="px-2">
          <Logo />
        </div>
        <nav className="mt-8 flex-1 space-y-1 overflow-y-auto" aria-label="Principal">
          {NAV.map((n) => (
            <button
              key={n.path}
              onClick={() => navigate(n.path)}
              aria-current={active(n.path) ? 'page' : undefined}
              className={cx('relative flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold transition', active(n.path) ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-muted dark:hover:bg-ink-900 dark:hover:text-white')}
            >
              {active(n.path) && <motion.span layoutId="side-active" className="absolute inset-0 rounded-2xl bg-slate-100 dark:bg-ink-900" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className="relative">
                <Icon name={n.icon} size={19} />
              </span>
              <span className="relative">{n.label}</span>
            </button>
          ))}
        </nav>
        <button onClick={() => setQuick(true)} className="mb-4 flex h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] font-semibold text-white shadow-glow transition hover:brightness-110">
          <Icon name="Plus" size={18} /> Registro rápido
        </button>
        <button onClick={() => navigate('/logros')} className="flex items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-slate-100 dark:hover:bg-ink-900">
          <Avatar name={s.settings.name} photo={s.settings.photo} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{s.settings.name}</p>
            <p className="muted truncate text-xs">
              Nivel {lvl.level} · {lvl.name}
            </p>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-ink-800">
              <div className="h-full rounded-full bg-gradient-to-r from-grow to-prod" style={{ width: `${lvl.pct}%` }} />
            </div>
          </div>
        </button>
      </aside>

      {/* Barra superior móvil */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/60 bg-paper-50/80 px-4 py-3 backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/80 lg:hidden" style={s.mode === 'demo' ? { top: 32 } : undefined}>
        <Logo />
        <button onClick={() => setMenu(true)} className="flex items-center gap-2 rounded-full p-0.5" aria-label="Abrir menú y perfil">
          <span className="tabular rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-ink-800 dark:text-slate-300">Nv {lvl.level}</span>
          <Avatar name={s.settings.name} photo={s.settings.photo} size={34} />
        </button>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-5 sm:px-6 lg:pb-12 lg:pl-[292px] lg:pr-8 lg:pt-10 xl:max-w-[1280px]">{children}</main>

      {/* Navegación inferior móvil */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/90 lg:hidden" aria-label="Navegación inferior">
        <div className="mx-auto grid h-[68px] max-w-md grid-cols-5 items-center">
          {mobileNav.map((n) =>
            n.path === '+' ? (
              <div key="+" className="grid place-items-center">
                <motion.button whileTap={{ scale: 0.9 }} onClick={() => setQuick(true)} aria-label="Registro rápido" className="-mt-7 grid h-[58px] w-[58px] place-items-center rounded-[22px] bg-gradient-to-br from-grow via-prod to-learn text-white shadow-glow ring-4 ring-paper-50 dark:ring-ink-950">
                  <Icon name="Plus" size={26} strokeWidth={2.6} />
                </motion.button>
              </div>
            ) : (
              <button key={n.path} onClick={() => navigate(n.path)} aria-current={active(n.path) ? 'page' : undefined} className={cx('flex flex-col items-center gap-1 text-[11px] font-semibold', active(n.path) ? 'text-[var(--accent)]' : 'text-slate-400 dark:text-muted')}>
                <Icon name={n.icon} size={22} strokeWidth={active(n.path) ? 2.4 : 2} />
                {n.label}
              </button>
            ),
          )}
        </div>
      </nav>

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <div className="mb-4 flex items-center gap-3 pt-3">
          <Avatar name={s.settings.name} photo={s.settings.photo} size={52} />
          <div className="flex-1">
            <p className="text-lg font-bold">{s.settings.name}</p>
            <p className="muted text-sm">
              Nivel {lvl.level} · {lvl.name} · {totalXp(s.xp)} XP
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {NAV.filter((n) => !['/', '/metas', '/habitos', '/estadisticas'].includes(n.path)).map((n) => (
            <button key={n.path} onClick={() => (setMenu(false), navigate(n.path))} className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50 p-3 text-center text-xs font-semibold transition hover:bg-slate-100 dark:bg-ink-800/70 dark:hover:bg-ink-800">
              <Icon name={n.icon} size={20} className="text-[var(--accent)]" />
              {n.label}
            </button>
          ))}
        </div>
      </Sheet>

      <QuickAdd open={quick} onClose={() => setQuick(false)} />
    </div>
  );
}
