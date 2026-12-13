import type { Habit, HabitLog, ISODate } from './types';
import { addDays, weekday } from './dates';

/**
 * Racha de un hábito: cuenta días programados cumplidos consecutivos.
 * - Los días no programados y los días de descanso no rompen la racha.
 * - Hoy, si aún no se cumple, no rompe la racha.
 */
export function habitStreaks(habit: Habit, logs: HabitLog[], today: ISODate, restDays: number[] = []) {
  const byDate = new Map(logs.filter((l) => l.habitId === habit.id).map((l) => [l.date, l]));
  const target = Math.max(1, habit.target);
  const isScheduled = (d: ISODate) => habit.days.includes(weekday(d)) && !restDays.includes(weekday(d));
  const isDone = (d: ISODate) => (byDate.get(d)?.value ?? 0) >= target;
  const isRest = (d: ISODate) => !!byDate.get(d)?.rest;

  let current = 0;
  for (let d = today; d >= habit.createdAt; d = addDays(d, -1)) {
    if (!isScheduled(d) || isRest(d)) continue;
    if (isDone(d)) current++;
    else if (d === today) continue;
    else break;
  }

  let best = 0;
  let run = 0;
  for (let d = habit.createdAt; d <= today; d = addDays(d, 1)) {
    if (!isScheduled(d) || isRest(d)) continue;
    if (isDone(d)) {
      run++;
      best = Math.max(best, run);
    } else if (d !== today) run = 0;
  }
  return { current, best: Math.max(best, current) };
}

/** % de cumplimiento en una ventana (solo días programados, sin contar hoy si está pendiente). */
export function habitCompliance(habit: Habit, logs: HabitLog[], days: ISODate[], today: ISODate, restDays: number[] = []) {
  const byDate = new Map(logs.filter((l) => l.habitId === habit.id).map((l) => [l.date, l]));
  let scheduled = 0;
  let done = 0;
  for (const d of days) {
    if (d < habit.createdAt || d > today) continue;
    if (!habit.days.includes(weekday(d)) || restDays.includes(weekday(d))) continue;
    const l = byDate.get(d);
    if (l?.rest) continue;
    const ok = (l?.value ?? 0) >= Math.max(1, habit.target);
    if (d === today && !ok) continue;
    scheduled++;
    if (ok) done++;
  }
  return { scheduled, done, pct: scheduled ? Math.round((done / scheduled) * 100) : null };
}

/**
 * Días consecutivos de crecimiento. Un día cuenta si hubo avance (growthDays).
 * Los días de descanso semanales se saltan sin romper la racha; hoy pendiente tampoco la rompe.
 */
export function growthStreak(growthDays: Set<ISODate>, today: ISODate, restDays: number[] = [], restDates: Set<ISODate> = new Set(), floor?: ISODate) {
  let n = 0;
  const min = floor ?? addDays(today, -800);
  for (let d = today; d >= min; d = addDays(d, -1)) {
    if (growthDays.has(d)) {
      n++;
      continue;
    }
    if (d === today) continue;
    if (restDays.includes(weekday(d)) || restDates.has(d)) continue;
    break;
  }
  return n;
}

export function bestGrowthStreak(growthDays: Set<ISODate>, from: ISODate, to: ISODate, restDays: number[] = [], restDates: Set<ISODate> = new Set()) {
  let best = 0;
  let run = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (growthDays.has(d)) {
      run++;
      best = Math.max(best, run);
    } else if (restDays.includes(weekday(d)) || restDates.has(d) || d === to) {
      continue;
    } else run = 0;
  }
  return best;
}
