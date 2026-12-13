import { describe, expect, it } from 'vitest';
import { buildSnapshot, completionOf, computeDayScore, goalProgress, scoreLabel, type DayContext } from './scoring';
import { habitStreaks, growthStreak, habitCompliance } from './streaks';
import { levelFor, totalXp } from './gamification';
import { defaultHabits, defaultItems } from './defaults';
import { addDays, weekday, isoInTz } from './dates';
import type { DayRecord, Habit, HabitLog, ScoreItem } from './types';

const emptyCtx: DayContext = { habits: [], habitLogs: [], growthLogs: [], focus: [] };
const day = (snapshot: DayRecord['snapshot'], progress: Record<string, number> = {}, touched = true): DayRecord => ({
  date: '2026-12-14', snapshot, progress, evidence: {}, touched, updatedAt: '',
});

describe('completionOf', () => {
  it('limita al 100%', () => {
    expect(completionOf({ type: 'quantity', target: 10 }, 25)).toBe(1);
    expect(completionOf({ type: 'quantity', target: 10 }, 6)).toBe(0.6);
    expect(completionOf({ type: 'percent' }, 1.5)).toBe(1);
    expect(completionOf({ type: 'percent' }, 0.5)).toBe(0.5);
    expect(completionOf({ type: 'binary' }, 1)).toBe(1);
    expect(completionOf({ type: 'binary' }, 0)).toBe(0);
    expect(completionOf({ type: 'time', target: 25 }, -5)).toBe(0);
  });
});

describe('puntuación diaria', () => {
  const items: ScoreItem[] = [
    { id: 'a', dimensionId: 'metas', name: 'A', points: 15, type: 'binary', days: [1], order: 0 },
    { id: 'b', dimensionId: 'metas', name: 'B', points: 10, type: 'quantity', target: 10, days: [1], order: 1 },
    { id: 'c', dimensionId: 'metas', name: 'C', points: 5, type: 'binary', days: [2], order: 2 }, // no programado lunes
    { id: 'd', dimensionId: 'metas', name: 'D', points: 5, type: 'binary', days: [1], order: 3, archived: true },
  ];
  const monday = '2026-12-14';
  it('solo considera ítems programados y no archivados', () => {
    expect(weekday(monday)).toBe(1);
    const snap = buildSnapshot(items, [], monday);
    expect(snap.map((s) => s.itemId)).toEqual(['a', 'b']);
  });
  it('calcula puntos obtenidos / programados × 100', () => {
    const snap = buildSnapshot(items, [], monday);
    const r = computeDayScore(day(snap, { a: 1, b: 6 }), emptyCtx);
    // 15 + 10*0.6 = 21 de 25 → 84
    expect(r.score).toBe(84);
    expect(r.status).toBe('evaluado');
    expect(r.completed).toBe(1);
  });
  it('no permite superar 100 aunque se registre de más', () => {
    const snap = buildSnapshot(items, [], monday);
    expect(computeDayScore(day(snap, { a: 5, b: 100 }), emptyCtx).score).toBe(100);
  });
  it('diferencia día sin registro de día evaluado con cero', () => {
    const snap = buildSnapshot(items, [], monday);
    expect(computeDayScore(day(snap, {}, false), emptyCtx).status).toBe('sin_registro');
    expect(computeDayScore(undefined, emptyCtx).score).toBeNull();
    const zero = computeDayScore(day(snap, { a: 0 }, true), emptyCtx);
    expect(zero.status).toBe('evaluado');
    expect(zero.score).toBe(0);
  });
  it('día sin actividades programadas → sin evaluación', () => {
    const r = computeDayScore(day([], {}, true), emptyCtx);
    expect(r.status).toBe('sin_evaluacion');
    expect(scoreLabel(r.score)).toBe('Día sin evaluación');
  });
  it('la copia histórica no cambia al modificar la configuración', () => {
    const snap = buildSnapshot(items, [], monday);
    const record = day(snap, { a: 1 });
    items[0].points = 50; // cambio futuro
    expect(computeDayScore(record, emptyCtx).possible).toBe(25);
    items[0].points = 15;
  });
  it('evita duplicar una actividad repetida', () => {
    const dup = [...items, { ...items[0] }];
    expect(buildSnapshot(dup, [], monday).length).toBe(2);
  });
  it('autocompleta ítems vinculados (planificación, enfoque)', () => {
    const snap = buildSnapshot(defaultItems(), [], monday);
    const d = day(snap, {});
    d.plan = { completedAt: 'x' };
    const ctx: DayContext = { ...emptyCtx, focus: [{ id: 'f', date: monday, minutes: 25, createdAt: '' }] };
    const r = computeDayScore(d, ctx);
    expect(r.earned).toBe(3 + 5); // planificar + bloque de concentración
  });
  it('la distribución inicial suma 100 puntos', () => {
    expect(defaultItems().reduce((a, i) => a + i.points, 0)).toBe(100);
  });
  it('escala de resultados', () => {
    expect(scoreLabel(95)).toBe('Excelente');
    expect(scoreLabel(82)).toBe('Muy buen avance');
    expect(scoreLabel(70)).toBe('Buen progreso');
    expect(scoreLabel(50)).toBe('En desarrollo');
    expect(scoreLabel(10)).toBe('Momento de reajustar');
  });
  it('hábitos con puntos entran en la evaluación', () => {
    const h: Habit = { ...defaultHabits('2026-12-01')[0], points: 4 };
    const snap = buildSnapshot([], [h], monday);
    const logs: HabitLog[] = [{ id: 'x', habitId: h.id, date: monday, value: 5 }];
    const r = computeDayScore(day(snap), { ...emptyCtx, habits: [h], habitLogs: logs });
    expect(r.score).toBe(50);
  });
});

describe('progreso real de metas', () => {
  it('10 clientes, 3 actuales → 30%', () => {
    expect(goalProgress({ initial: 0, current: 3, target: 10 })).toBe(30);
  });
  it('metas descendentes (bajar de 90 a 80 kg)', () => {
    expect(goalProgress({ initial: 90, current: 85, target: 80 })).toBe(50);
  });
  it('limita entre 0 y 100', () => {
    expect(goalProgress({ initial: 0, current: 20, target: 10 })).toBe(100);
    expect(goalProgress({ initial: 0, current: -2, target: 10 })).toBe(0);
  });
});

describe('rachas', () => {
  const h: Habit = { id: 'h', name: 'Box', icon: '', color: '', days: [1, 3, 5], target: 1, reminder: false, points: 0, createdAt: '2026-11-30', order: 0 };
  const log = (date: string, value = 1, rest = false): HabitLog => ({ id: date, habitId: 'h', date, value, rest });
  it('respeta los días programados y no rompe por días libres', () => {
    // L 7, X 9, V 11 de diciembre de 2026 cumplidos; hoy lunes 14 pendiente
    const logs = [log('2026-12-07'), log('2026-12-09'), log('2026-12-11')];
    expect(habitStreaks(h, logs, '2026-12-14').current).toBe(3);
  });
  it('se rompe cuando falla un día programado', () => {
    const logs = [log('2026-12-07'), log('2026-12-11')];
    expect(habitStreaks(h, logs, '2026-12-14').current).toBe(1);
  });
  it('un descanso programado no rompe la racha', () => {
    const logs = [log('2026-12-07'), log('2026-12-09', 0, true), log('2026-12-11')];
    expect(habitStreaks(h, logs, '2026-12-14').current).toBe(2);
  });
  it('cumplimiento ignora hoy si está pendiente', () => {
    const logs = [log('2026-12-07'), log('2026-12-09')];
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'];
    expect(habitCompliance(h, logs, days, '2026-12-14').pct).toBe(67);
  });
  it('racha de crecimiento salta días de descanso', () => {
    const t = '2026-12-14';
    const set = new Set([t, addDays(t, -1), addDays(t, -3)]);
    expect(growthStreak(set, t)).toBe(2);
    // si el día -2 es día de descanso semanal, continúa
    expect(growthStreak(set, t, [weekday(addDays(t, -2))])).toBe(3);
  });
});

describe('XP y niveles', () => {
  it('no duplica recompensas con la misma clave', () => {
    expect(totalXp([{ key: 'plan:1', xp: 5, reason: '', date: '' }, { key: 'plan:1', xp: 5, reason: '', date: '' }])).toBe(5);
  });
  it('calcula nivel', () => {
    expect(levelFor(0).name).toBe('Explorador');
    expect(levelFor(320).name).toBe('Constructor');
    expect(levelFor(99999).level).toBe(8);
  });
});

describe('zona horaria', () => {
  it('usa America/Lima', () => {
    // 2026-12-14 03:00 UTC = 2026-12-13 22:00 en Lima
    expect(isoInTz(new Date('2026-12-14T03:00:00Z'))).toBe('2026-12-13');
  });
});
