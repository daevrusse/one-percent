import { db, uid } from './db';
import type {
  DayPlan, DayRecord, DayReview, FocusSession, Goal, GrowthLog, Habit, ISODate, JournalEntry, Milestone, Project, ScoreItem, Settings, Task, TaskStatus,
} from '@/lib/types';
import { buildSnapshot, completionOf } from '@/lib/scoring';
import { DIMENSIONS, defaultHabits, defaultItems, defaultSettings } from '@/lib/defaults';
import { today } from '@/lib/dates';
import { XP_RULES } from '@/lib/gamification';

const nowIso = () => new Date().toISOString();

// ---------- Inicialización ----------
export async function ensureSeed(): Promise<void> {
  const s = await db.settings.get('me');
  if (s) return;
  await db.transaction('rw', [db.settings, db.dimensions, db.items, db.habits], async () => {
    await db.settings.put(defaultSettings());
    await db.dimensions.bulkPut(DIMENSIONS);
    await db.items.bulkPut(defaultItems());
    await db.habits.bulkPut(defaultHabits(today()));
  });
}

// ---------- XP idempotente ----------
export async function awardXp(key: string, xp: number, reason: string, date: ISODate = today()) {
  const exists = await db.xp.get(key);
  if (!exists) await db.xp.put({ key, xp, reason, date });
}
export async function revokeXp(key: string) {
  await db.xp.delete(key);
}
async function setXp(on: boolean, key: string, xp: number, reason: string, date: ISODate) {
  if (on) await awardXp(key, xp, reason, date);
  else await revokeXp(key);
}

// ---------- Días ----------
async function freshSnapshot(date: ISODate) {
  const [items, habits] = await Promise.all([db.items.toArray(), db.habits.toArray()]);
  return buildSnapshot(items, habits, date);
}

/**
 * Obtiene (o crea) el registro de un día. Si es hoy y no se cerró, sincroniza la copia
 * de ponderaciones con la configuración actual. Los días pasados conservan su copia.
 */
export async function ensureDay(date: ISODate): Promise<DayRecord> {
  let d = await db.days.get(date);
  const isOpenToday = date === today() && !d?.review?.closedAt;
  if (!d) {
    d = { date, snapshot: await freshSnapshot(date), progress: {}, evidence: {}, touched: false, updatedAt: nowIso() };
    await db.days.put(d);
  } else if (isOpenToday) {
    const snap = await freshSnapshot(date);
    if (JSON.stringify(snap) !== JSON.stringify(d.snapshot)) {
      d = { ...d, snapshot: snap, updatedAt: nowIso() };
      await db.days.put(d);
    }
  }
  return d;
}

export async function resyncToday() {
  await ensureDay(today());
}

async function patchDay(date: ISODate, fn: (d: DayRecord) => DayRecord) {
  const d = await ensureDay(date);
  const next = fn({ ...d });
  next.updatedAt = nowIso();
  await db.days.put(next);
  return next;
}

export async function setProgress(date: ISODate, itemId: string, value: number, evidence?: string) {
  const day = await patchDay(date, (d) => ({
    ...d,
    touched: true,
    progress: { ...d.progress, [itemId]: value },
    evidence: evidence !== undefined ? { ...d.evidence, [itemId]: evidence } : d.evidence,
  }));
  const item = day.snapshot.find((s) => s.itemId === itemId);
  if (item) {
    const done = completionOf(item, value) >= 1;
    await setXp(done, `act:${date}:${itemId}`, XP_RULES.activity, `Actividad: ${item.name}`, date);
    if (item.mainTask) await setXp(done, `main:${date}`, XP_RULES.mainTask, 'Tarea principal completada', date);
  }
  return day;
}

export async function markRest(date: ISODate, rest: boolean) {
  await patchDay(date, (d) => ({ ...d, rest, touched: true }));
}

export async function savePlan(date: ISODate, plan: DayPlan, complete = false) {
  await patchDay(date, (d) => ({
    ...d,
    touched: true,
    plan: { ...d.plan, ...plan, completedAt: complete ? nowIso() : d.plan?.completedAt ?? plan.completedAt },
  }));
  if (complete) await awardXp(`plan:${date}`, XP_RULES.plan, 'Planificación del día', date);
}

export async function toggleOnePercent(date: ISODate, done: boolean) {
  const day = await patchDay(date, (d) => ({
    ...d,
    touched: true,
    plan: { ...d.plan, onePercent: d.plan?.onePercent ? { ...d.plan.onePercent, done } : undefined },
  }));
  const op = day.plan?.onePercent;
  const id = `one:${date}`;
  if (done && op) {
    const existing = await db.growth.get(id);
    if (!existing) {
      await db.growth.put({
        id,
        date,
        category: kindToCategory(op.kind),
        activity: op.description || 'Mi 1% de hoy',
        minutes: op.duration ?? (op.unit === 'min' ? op.qty ?? 0 : 0),
        pages: op.unit === 'páginas' ? op.qty : undefined,
        kind: op.kind === 'leer' ? 'libro' : op.kind === 'podcast' ? 'podcast' : op.kind === 'practicar' ? 'habilidad' : 'otro',
        createdAt: nowIso(),
      });
    }
  } else {
    await db.growth.delete(id);
  }
  await setXp(done && !!op, id, XP_RULES.onePercent, 'Mi 1% completado', date);
}

export function kindToCategory(kind: string): string {
  return (
    {
      leer: 'Lectura', podcast: 'Podcast', aprender: 'Curso', practicar: 'Habilidad', ejercicio: 'Salud', emprendimiento: 'Emprendimiento',
      finanzas: 'Finanzas', familia: 'Familia', espiritual: 'Espiritualidad',
    } as Record<string, string>
  )[kind] ?? 'Otro';
}

export async function saveReview(date: ISODate, review: DayReview, close = false) {
  await patchDay(date, (d) => ({ ...d, touched: true, review: { ...review, closedAt: close ? nowIso() : d.review?.closedAt } }));
  if (close) await awardXp(`review:${date}`, XP_RULES.review, 'Evaluación nocturna', date);
}

// ---------- Ítems de evaluación ----------
export async function saveItem(item: ScoreItem) {
  await db.items.put(item);
  await resyncToday();
}
export async function newItem(partial: Partial<ScoreItem>): Promise<ScoreItem> {
  const count = await db.items.count();
  return {
    id: uid(), dimensionId: 'metas', name: '', points: 5, type: 'binary', days: [0, 1, 2, 3, 4, 5, 6], order: count, ...partial,
  };
}
export async function deleteItem(id: string) {
  await db.items.delete(id);
  await resyncToday();
}

// ---------- Hábitos ----------
export async function saveHabit(h: Habit) {
  await db.habits.put(h);
  await resyncToday();
}
export async function deleteHabit(id: string) {
  await db.transaction('rw', [db.habits, db.habitLogs], async () => {
    await db.habits.delete(id);
    await db.habitLogs.where('habitId').equals(id).delete();
  });
  await resyncToday();
}
export async function setHabitValue(habit: Habit, date: ISODate, value: number) {
  const id = `${habit.id}|${date}`;
  const v = Math.max(0, value);
  if (v === 0) await db.habitLogs.delete(id);
  else await db.habitLogs.put({ id, habitId: habit.id, date, value: v });
  await patchDay(date, (d) => ({ ...d, touched: true }));
  await setXp(v >= Math.max(1, habit.target), `hab:${habit.id}:${date}`, XP_RULES.habit, `Hábito: ${habit.name}`, date);
}
export async function setHabitRest(habit: Habit, date: ISODate, rest: boolean) {
  const id = `${habit.id}|${date}`;
  if (rest) await db.habitLogs.put({ id, habitId: habit.id, date, value: 0, rest: true });
  else await db.habitLogs.delete(id);
}

// ---------- Metas ----------
export function blankGoal(partial: Partial<Goal> = {}): Goal {
  return {
    id: uid(), name: '', category: 'Proyectos personales', level: 'anual', startDate: today(), initial: 0, current: 0, target: 100, unit: '%',
    milestones: [], createdAt: nowIso(), ...partial,
  };
}
export async function saveGoal(g: Goal) {
  const reached = g.target !== g.initial && (g.target > g.initial ? g.current >= g.target : g.current <= g.target);
  const next = { ...g, completedAt: reached ? g.completedAt ?? nowIso() : undefined };
  await db.goals.put(next);
  if (reached) await awardXp(`goal:${g.id}`, XP_RULES.goal, `Meta alcanzada: ${g.name}`);
}
export async function deleteGoal(id: string) {
  await db.goals.delete(id);
  const children = await db.goals.where('parentId').equals(id).toArray();
  for (const c of children) await db.goals.put({ ...c, parentId: undefined });
}
export async function toggleMilestone(g: Goal, ms: Milestone) {
  const milestones = g.milestones.map((m) => (m.id === ms.id ? { ...m, done: !m.done, doneAt: !m.done ? nowIso() : undefined } : m));
  await db.goals.put({ ...g, milestones });
  if (!ms.done) await awardXp(`ms:${g.id}:${ms.id}`, XP_RULES.milestone, `Hito: ${ms.title}`);
}

// ---------- Proyectos y tareas ----------
export async function saveProject(p: Project) {
  await db.projects.put({ ...p, updatedAt: nowIso() });
  if (p.status === 'completado') await awardXp(`proj:${p.id}`, XP_RULES.project, `Proyecto completado: ${p.name}`);
}
export async function deleteProject(id: string) {
  await db.transaction('rw', [db.projects, db.tasks], async () => {
    await db.projects.delete(id);
    await db.tasks.where('projectId').equals(id).delete();
  });
}
export async function saveTask(t: Task) {
  const completedAt = t.status === 'completado' ? t.completedAt ?? nowIso() : undefined;
  await db.tasks.put({ ...t, completedAt, updatedAt: nowIso() });
  const p = await db.projects.get(t.projectId);
  if (p) await db.projects.put({ ...p, updatedAt: nowIso(), status: p.status === 'pendiente' && t.status !== 'pendiente' ? 'en_progreso' : p.status });
}
export async function moveTask(t: Task, status: TaskStatus, order?: number) {
  await saveTask({ ...t, status, order: order ?? t.order });
}
export async function deleteTask(id: string) {
  await db.tasks.delete(id);
}

// ---------- Mi 1% / aprendizajes ----------
export async function saveGrowth(g: GrowthLog) {
  await db.growth.put(g);
  await patchDay(g.date, (d) => ({ ...d, touched: true }));
  if ((g.learned ?? '').trim()) await awardXp(`learn:${g.id}`, XP_RULES.learning, 'Aprendizaje registrado', g.date);
  else await revokeXp(`learn:${g.id}`);
}
export async function deleteGrowth(id: string) {
  await db.growth.delete(id);
  await revokeXp(`learn:${id}`);
  if (id.startsWith('one:')) {
    const date = id.slice(4);
    const d = await db.days.get(date);
    if (d?.plan?.onePercent) await db.days.put({ ...d, plan: { ...d.plan, onePercent: { ...d.plan.onePercent, done: false } } });
    await revokeXp(id);
  }
}

export async function addFocus(s: Omit<FocusSession, 'id' | 'createdAt'>) {
  const f: FocusSession = { ...s, id: uid(), createdAt: nowIso() };
  await db.focus.put(f);
  await patchDay(s.date, (d) => ({ ...d, touched: true }));
  if (s.minutes >= 15) await awardXp(`focus:${f.id}`, XP_RULES.focus, 'Bloque de concentración', s.date);
  return f;
}

// ---------- Diario ----------
export async function saveJournal(e: JournalEntry) {
  await db.journal.put(e);
}
export async function deleteJournal(id: string) {
  await db.journal.delete(id);
}

// ---------- Configuración ----------
export async function saveSettings(patch: Partial<Settings>) {
  const s = (await db.settings.get('me')) ?? defaultSettings();
  await db.settings.put({ ...s, ...patch, id: 'me' });
}
