import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getMode, type DataMode } from './db';
import { ensureDay, ensureSeed } from './actions';
import { seedDemo } from './demo';
import type {
  BadgeUnlock, DayRecord, Dimension, FocusSession, Goal, GrowthLog, Habit, HabitLog, JournalEntry, Project, ScoreItem, Settings, Task, XpEvent,
} from '@/lib/types';
import { today } from '@/lib/dates';

export interface Store {
  mode: DataMode;
  today: string;
  settings: Settings;
  dimensions: Dimension[];
  items: ScoreItem[];
  days: Map<string, DayRecord>;
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  projects: Project[];
  tasks: Task[];
  growth: GrowthLog[];
  focus: FocusSession[];
  xp: XpEvent[];
  badges: BadgeUnlock[];
  journal: JournalEntry[];
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState(today());

  useEffect(() => {
    (async () => {
      if (getMode() === 'demo' && !(await db.settings.get('me'))) await seedDemo();
      await ensureSeed();
    })()
      .then(() => ensureDay(today()))
      .then(() => setReady(true))
      .catch((e) => setError(String(e?.message ?? e)));
  }, []);

  // Cambio de día a medianoche (hora de Lima)
  useEffect(() => {
    const t = setInterval(() => {
      const d = today();
      if (d !== day) {
        setDay(d);
        ensureDay(d);
      }
    }, 30_000);
    return () => clearInterval(t);
  }, [day]);

  const data = useLiveQuery(async () => {
    if (!ready) return null;
    const [settings, dimensions, items, days, habits, habitLogs, goals, projects, tasks, growth, focus, xp, badges, journal] = await Promise.all([
      db.settings.get('me'),
      db.dimensions.orderBy('order').toArray(),
      db.items.orderBy('order').toArray(),
      db.days.toArray(),
      db.habits.orderBy('order').toArray(),
      db.habitLogs.toArray(),
      db.goals.toArray(),
      db.projects.toArray(),
      db.tasks.toArray(),
      db.growth.toArray(),
      db.focus.toArray(),
      db.xp.toArray(),
      db.badges.toArray(),
      db.journal.toArray(),
    ]);
    if (!settings) return null;
    return {
      mode: getMode(),
      today: day,
      settings, dimensions, items,
      days: new Map(days.map((d) => [d.date, d])),
      habits, habitLogs, goals, projects, tasks, growth, focus, xp, badges, journal,
    } satisfies Store;
  }, [ready, day]);

  if (error)
    return (
      <div className="p-8 text-center text-sm text-red-400">
        No se pudo abrir el almacenamiento local del navegador ({error}). Revisa que no estés en modo privado estricto.
      </div>
    );
  if (!data) return <>{fallback}</>;
  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider ausente');
  return s;
}
