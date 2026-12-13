import type { Store } from '@/data/store';
import type { DayScore, ISODate, Habit } from './types';
import { computeDayScore, type DayContext, goalProgress } from './scoring';
import { addDays, lastNDays, weekday } from './dates';
import { bestGrowthStreak, growthStreak } from './streaks';
import type { BadgeStats } from './gamification';

export function ctxFor(s: Store, date: ISODate): DayContext {
  return {
    habits: s.habits,
    habitLogs: s.habitLogs.filter((l) => l.date === date),
    growthLogs: s.growth.filter((g) => g.date === date),
    focus: s.focus.filter((f) => f.date === date),
  };
}

const cache = new WeakMap<Store, Map<string, DayScore>>();
export function scoreFor(s: Store, date: ISODate): DayScore {
  let m = cache.get(s);
  if (!m) cache.set(s, (m = new Map()));
  const hit = m.get(date);
  if (hit) return hit;
  const r = computeDayScore(s.days.get(date), ctxFor(s, date));
  m.set(date, r);
  return r;
}

export function avgScore(s: Store, dates: ISODate[]): { avg: number | null; n: number } {
  const vals = dates.map((d) => scoreFor(s, d)).filter((r) => r.status === 'evaluado' && r.score !== null).map((r) => r.score as number);
  if (!vals.length) return { avg: null, n: 0 };
  return { avg: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length), n: vals.length };
}

/** Un día de crecimiento: hubo avance real (puntos > 0, aprendizaje, hábito o concentración). */
export function growthDaySet(s: Store): Set<ISODate> {
  const set = new Set<ISODate>();
  s.days.forEach((d) => {
    const r = scoreFor(s, d.date);
    if (r.earned > 0) set.add(d.date);
  });
  s.growth.forEach((g) => set.add(g.date));
  s.focus.forEach((f) => set.add(f.date));
  s.habitLogs.forEach((l) => l.value > 0 && set.add(l.date));
  return set;
}

export function restDateSet(s: Store): Set<ISODate> {
  const set = new Set<ISODate>();
  s.days.forEach((d) => d.rest && set.add(d.date));
  return set;
}

export function currentGrowthStreak(s: Store) {
  return growthStreak(growthDaySet(s), s.today, s.settings.restDays, restDateSet(s));
}

export function firstDate(s: Store): ISODate {
  let min = s.today;
  s.days.forEach((d) => d.touched && d.date < min && (min = d.date));
  s.growth.forEach((g) => g.date < min && (min = g.date));
  return min;
}

export function minutesInvested(s: Store, dates?: Set<ISODate>): number {
  const inR = (d: ISODate) => !dates || dates.has(d);
  return s.growth.filter((g) => inR(g.date)).reduce((a, g) => a + (g.minutes || 0), 0) + s.focus.filter((f) => inR(f.date)).reduce((a, f) => a + f.minutes, 0);
}

export function focusMinutes(s: Store, dates: Set<ISODate>, projectOnly = false) {
  return s.focus.filter((f) => dates.has(f.date) && (!projectOnly || f.projectId)).reduce((a, f) => a + f.minutes, 0);
}

export function pagesRead(s: Store): number {
  let p = s.growth.reduce((a, g) => a + (g.pages ?? 0), 0);
  const read = s.habits.filter((h) => /p[aá]gina/i.test(h.unit ?? ''));
  p += s.habitLogs.filter((l) => read.some((h) => h.id === l.habitId)).reduce((a, l) => a + l.value, 0);
  return p;
}

export function badgeStats(s: Store): BadgeStats {
  let touchedDays = 0;
  s.days.forEach((d) => d.touched && touchedDays++);
  return {
    touchedDays,
    bestGrowthStreak: bestGrowthStreak(growthDaySet(s), firstDate(s), s.today, s.settings.restDays, restDateSet(s)),
    learnings: s.growth.filter((g) => (g.learned ?? '').trim()).length,
    projectsDone: s.projects.filter((p) => p.status === 'completado').length,
    investedMinutes: minutesInvested(s),
    pages: pagesRead(s),
    goalsDone: s.goals.filter((g) => g.completedAt).length,
  };
}

export function isHabitScheduled(h: Habit, date: ISODate, restDays: number[]) {
  return !h.archived && h.days.includes(weekday(date)) && !restDays.includes(weekday(date)) && h.createdAt <= date;
}

export function habitValue(s: Store, habitId: string, date: ISODate) {
  return s.habitLogs.find((l) => l.habitId === habitId && l.date === date);
}

export function pendingHabits(s: Store, date: ISODate) {
  return s.habits.filter((h) => isHabitScheduled(h, date, s.settings.restDays)).filter((h) => {
    const l = habitValue(s, h.id, date);
    return !l?.rest && (l?.value ?? 0) < Math.max(1, h.target);
  });
}

export function activeGoals(s: Store) {
  return s.goals.filter((g) => !g.archived && !g.completedAt && g.level !== 'vision');
}

export function goalPct(g: { initial: number; current: number; target: number }) {
  return goalProgress(g);
}

export function lastWeekCompare(s: Store) {
  const thisWeek = lastNDays(7, s.today);
  const prevWeek = lastNDays(7, addDays(s.today, -7));
  const a = avgScore(s, thisWeek);
  const b = avgScore(s, prevWeek);
  return { current: a, previous: b, delta: a.avg !== null && b.avg !== null ? a.avg - b.avg : null };
}
