import Dexie, { type Table } from 'dexie';
import type {
  BadgeUnlock, DayRecord, Dimension, FocusSession, Goal, GrowthLog, Habit, HabitLog, JournalEntry, Project, ScoreItem, Settings, Task, XpEvent,
} from '@/lib/types';

export type DataMode = 'personal' | 'demo';
const MODE_KEY = 'onepercent:mode';

export function getMode(): DataMode {
  try {
    return (localStorage.getItem(MODE_KEY) as DataMode) === 'demo' ? 'demo' : 'personal';
  } catch {
    return 'personal';
  }
}

export function setMode(m: DataMode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    /* almacenamiento no disponible */
  }
}

export class OneDB extends Dexie {
  settings!: Table<Settings, string>;
  dimensions!: Table<Dimension, string>;
  items!: Table<ScoreItem, string>;
  days!: Table<DayRecord, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  goals!: Table<Goal, string>;
  projects!: Table<Project, string>;
  tasks!: Table<Task, string>;
  growth!: Table<GrowthLog, string>;
  focus!: Table<FocusSession, string>;
  xp!: Table<XpEvent, string>;
  badges!: Table<BadgeUnlock, string>;
  journal!: Table<JournalEntry, string>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      settings: 'id',
      dimensions: 'id, order',
      items: 'id, dimensionId, order',
      days: 'date',
      habits: 'id, order',
      habitLogs: 'id, habitId, date',
      goals: 'id, level, parentId',
      projects: 'id, goalId, status',
      tasks: 'id, projectId, status',
      growth: 'id, date',
      focus: 'id, date',
      xp: 'key, date',
      badges: 'id',
      journal: 'id, date',
      meta: 'key',
    });
  }
}

/** Bases de datos completamente separadas: datos personales y datos de demostración. */
export const db = new OneDB(getMode() === 'demo' ? 'onepercent-demo' : 'onepercent-personal');

export const ALL_TABLES = [
  'settings', 'dimensions', 'items', 'days', 'habits', 'habitLogs', 'goals', 'projects', 'tasks', 'growth', 'focus', 'xp', 'badges', 'journal',
] as const;
export type TableName = (typeof ALL_TABLES)[number];

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
