import type { DayRecord, DayScore, Habit, HabitLog, ISODate, ScoreItem, SnapshotItem, GrowthLog, FocusSession } from './types';
import { weekday } from './dates';

/** Construye la copia de ponderaciones del día: solo lo programado ese día. */
export function buildSnapshot(items: ScoreItem[], habits: Habit[], date: ISODate): SnapshotItem[] {
  const wd = weekday(date);
  const fromItems: SnapshotItem[] = items
    .filter((i) => !i.archived && i.points > 0 && i.days.includes(wd))
    .sort((a, b) => a.order - b.order)
    .map((i) => ({
      itemId: i.id,
      source: 'item',
      name: i.name,
      icon: i.icon,
      dimensionId: i.dimensionId,
      points: i.points,
      type: i.type,
      target: i.target,
      unit: i.unit,
      auto: i.auto,
      mainTask: i.mainTask,
      goalId: i.goalId,
      time: i.time,
    }));
  const fromHabits: SnapshotItem[] = habits
    .filter((h) => !h.archived && h.points > 0 && h.days.includes(wd) && h.createdAt <= date)
    .sort((a, b) => a.order - b.order)
    .map((h) => ({
      itemId: `habit:${h.id}`,
      source: 'habit',
      name: h.name,
      icon: h.icon,
      dimensionId: 'habitos',
      points: h.points,
      type: h.target > 1 ? 'quantity' : 'binary',
      target: h.target,
      unit: h.unit,
      goalId: h.goalId,
      time: h.time,
    }));
  // Evita duplicados por id (una misma actividad no suma dos veces)
  const seen = new Set<string>();
  return [...fromItems, ...fromHabits].filter((s) => (seen.has(s.itemId) ? false : (seen.add(s.itemId), true)));
}

/** Porcentaje de cumplimiento (0..1) de un valor registrado. Siempre limitado al 100%. */
export function completionOf(item: Pick<SnapshotItem, 'type' | 'target'>, value: number | undefined): number {
  const v = Number(value ?? 0);
  if (!isFinite(v) || v <= 0) return 0;
  switch (item.type) {
    case 'binary':
    case 'evidence':
      return v >= 1 ? 1 : 0;
    case 'percent':
      return Math.min(1, Math.max(0, v));
    case 'quantity':
    case 'time':
      if (!item.target || item.target <= 0) return 1;
      return Math.min(1, v / item.target);
  }
}

export interface DayContext {
  habitLogs: HabitLog[];
  habits: Habit[];
  growthLogs: GrowthLog[];
  focus: FocusSession[];
}

/** Completa automáticamente ítems vinculados a otros registros. */
export function autoCompletion(item: SnapshotItem, day: DayRecord | undefined, ctx: DayContext): number {
  if (!item.auto) return 0;
  switch (item.auto) {
    case 'plan':
      return day?.plan?.completedAt ? 1 : 0;
    case 'growthLog':
      return ctx.growthLogs.length > 0 ? 1 : 0;
    case 'learning':
      return ctx.growthLogs.some((g) => (g.learned ?? '').trim().length > 0) ? 1 : 0;
    case 'applied':
      return ctx.growthLogs.some((g) => g.applied) ? 1 : 0;
    case 'tomorrow':
      return (day?.review?.answers.firstAction ?? '').trim() ? 1 : 0;
    case 'improve':
      return (day?.review?.answers.different ?? '').trim() ? 1 : 0;
    case 'focus': {
      const min = ctx.focus.reduce((s, f) => s + f.minutes, 0);
      const target = item.target ?? 25;
      return Math.min(1, min / target);
    }
    case 'habit': {
      const byId = new Map(ctx.habits.map((h) => [h.id, h]));
      return ctx.habitLogs.some((l) => {
        const h = byId.get(l.habitId);
        return h && !l.rest && l.value >= Math.max(1, h.target);
      })
        ? 1
        : 0;
    }
  }
  return 0;
}

/** Valor bruto registrado (para mostrar 6 de 10 páginas, etc.). */
export function rawValue(item: SnapshotItem, day: DayRecord | undefined, ctx: DayContext): number {
  if (item.source === 'habit') {
    const hid = item.itemId.slice(6);
    return ctx.habitLogs.find((l) => l.habitId === hid)?.value ?? 0;
  }
  return day?.progress[item.itemId] ?? 0;
}

export function itemCompletion(item: SnapshotItem, day: DayRecord | undefined, ctx: DayContext): number {
  const manual = completionOf(item, rawValue(item, day, ctx));
  return Math.max(manual, autoCompletion(item, day, ctx));
}

/**
 * Puntuación diaria = puntos obtenidos / puntos programados × 100.
 * Puntos obtenidos = puntos asignados × % de cumplimiento (máx. 100%).
 */
export function computeDayScore(day: DayRecord | undefined, ctx: DayContext): DayScore {
  const empty: DayScore = { status: 'sin_registro', score: null, earned: 0, possible: 0, byDimension: {}, completed: 0, total: 0 };
  const touched = !!day?.touched || ctx.habitLogs.some((l) => l.value > 0) || ctx.growthLogs.length > 0 || ctx.focus.length > 0;
  if (!day || !touched) return { ...empty, total: day?.snapshot.length ?? 0 };
  if (!day.snapshot.length) return { ...empty, status: 'sin_evaluacion' };
  let earned = 0;
  let possible = 0;
  let completed = 0;
  const byDimension: DayScore['byDimension'] = {};
  for (const it of day.snapshot) {
    const c = itemCompletion(it, day, ctx);
    const pts = it.points * c;
    earned += pts;
    possible += it.points;
    if (c >= 1) completed++;
    const d = (byDimension[it.dimensionId] ??= { earned: 0, possible: 0 });
    d.earned += pts;
    d.possible += it.points;
  }
  const score = possible > 0 ? Math.round((earned / possible) * 100) : null;
  return {
    status: possible > 0 ? 'evaluado' : 'sin_evaluacion',
    score,
    earned: Math.round(earned * 10) / 10,
    possible,
    byDimension,
    completed,
    total: day.snapshot.length,
  };
}

export function scoreLabel(score: number | null): string {
  if (score === null) return 'Día sin evaluación';
  if (score >= 90) return 'Excelente';
  if (score >= 80) return 'Muy buen avance';
  if (score >= 70) return 'Buen progreso';
  if (score >= 50) return 'En desarrollo';
  return 'Momento de reajustar';
}

export function scoreColor(score: number | null): string {
  if (score === null) return '#94A3B8';
  if (score >= 80) return '#34D399';
  if (score >= 70) return '#4F80FF';
  if (score >= 50) return '#A78BFA';
  return '#FB923C';
}

/** Progreso real de una meta (resultado, no actividad). */
export function goalProgress(g: { initial: number; current: number; target: number }): number {
  const span = g.target - g.initial;
  if (span === 0) return g.current >= g.target ? 100 : 0;
  const p = ((g.current - g.initial) / span) * 100;
  return Math.max(0, Math.min(100, Math.round(p)));
}
