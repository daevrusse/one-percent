import { lazy, Suspense, useEffect } from 'react';
import { StoreProvider, useStore } from '@/data/store';
import { UIProvider, useUI } from '@/components/ui';
import { Layout } from '@/components/Layout';
import { navigate, useRoute } from '@/components/router';
import { BADGES } from '@/lib/gamification';
import { badgeStats } from '@/lib/selectors';
import { db } from '@/data/db';
import { checkReminders, registerSW, snooze } from '@/lib/notifications';
import { startAutoSync, trackChanges } from '@/data/sync';
import Dashboard from '@/views/Dashboard';
import MyDay from '@/views/MyDay';
import Plan from '@/views/Plan';
import Review from '@/views/Review';
import Habits from '@/views/Habits';
import Goals from '@/views/Goals';
import Projects from '@/views/Projects';
import Growth from '@/views/Growth';
import Journal from '@/views/Journal';
import Coach from '@/views/Coach';
import Achievements from '@/views/Achievements';
import Settings from '@/views/Settings';
import Onboarding from '@/views/Onboarding';
import Focus from '@/views/Focus';

const Stats = lazy(() => import('@/views/Stats'));

function Splash() {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-ink-950">
      <div className="h-14 w-14 animate-spin rounded-full border-4 border-ink-800 border-t-prod" aria-label="Cargando" />
    </div>
  );
}

const announced = new Set<string>();
const badgeInit = { done: false };

function Effects() {
  const s = useStore();
  const ui = useUI();

  // Tema y color de acento
  useEffect(() => {
    const apply = () => {
      const dark = s.settings.theme === 'dark' || (s.settings.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.style.setProperty('--accent', s.settings.accent);
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0B0F19' : '#F6F8FC');
    };
    apply();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [s.settings.theme, s.settings.accent]);

  // Insignias: se guardan una sola vez al desbloquearse (sin avisos duplicados)
  useEffect(() => {
    const st = badgeStats(s);
    const have = new Set(s.badges.map((b) => b.id));
    const firstRun = !badgeInit.done;
    badgeInit.done = true;
    BADGES.filter((b) => !have.has(b.id) && !announced.has(b.id) && b.test(st)).forEach((b) => {
      announced.add(b.id);
      db.badges.put({ id: b.id, unlockedAt: new Date().toISOString() });
      if (!firstRun) ui.toast({ text: `Insignia desbloqueada: ${b.name}`, icon: 'Medal' });
    });
  }, [s, ui]);

  // Recordatorios locales mientras la app está abierta
  useEffect(() => {
    checkReminders(s);
    const id = setInterval(() => checkReminders(s), 60_000);
    return () => clearInterval(id);
  }, [s]);

  return null;
}

function Routes() {
  const s = useStore();
  const { path, query } = useRoute();
  useEffect(() => {
    if (!s.settings.onboarded && path !== '/bienvenida') navigate('/bienvenida');
  }, [s.settings.onboarded, path]);

  if (path === '/bienvenida') return <div className="min-h-[100dvh] px-4 py-8 sm:px-6"><Onboarding /></div>;
  const view = (() => {
    switch (path) {
      case '/': return <Dashboard />;
      case '/dia': return <MyDay query={query} />;
      case '/planificar': return <Plan />;
      case '/evaluar': return <Review />;
      case '/habitos': return <Habits />;
      case '/metas': return <Goals query={query} />;
      case '/proyectos': return <Projects query={query} />;
      case '/mi1': return <Growth />;
      case '/diario': return <Journal query={query} />;
      case '/estadisticas': return <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-slate-100 dark:bg-ink-900" />}><Stats /></Suspense>;
      case '/coach': return <Coach />;
      case '/logros': return <Achievements />;
      case '/ajustes': return <Settings query={query} />;
      case '/enfoque': return <Focus query={query} />;
      default: return <Dashboard />;
    }
  })();
  return (
    <Layout path={path}>
      <div key={path + query.toString()}>{view}</div>
    </Layout>
  );
}

export default function App() {
  useEffect(() => {
    registerSW();
    trackChanges();
    // Pide almacenamiento persistente para que el navegador no borre los datos
    navigator.storage?.persist?.().catch(() => {});
    const stop = startAutoSync();
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'snooze') snooze(e.data.tag);
      if (e.data?.type === 'navigate' && e.data.url) location.hash = String(e.data.url).split('#')[1] ?? '/';
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    const sn = new URLSearchParams(location.search).get('snooze');
    if (sn) snooze(sn);
    return () => {
      stop();
      navigator.serviceWorker?.removeEventListener('message', onMsg);
    };
  }, []);

  return (
    <UIProvider>
      <StoreProvider fallback={<Splash />}>
        <Effects />
        <Routes />
      </StoreProvider>
    </UIProvider>
  );
}
