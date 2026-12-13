import type { XpEvent } from './types';

export const XP_RULES = {
  plan: 5,
  onePercent: 10,
  mainTask: 15,
  review: 5,
  activity: 2,
  habit: 3,
  learning: 3,
  focus: 5,
  milestone: 50,
  goal: 100,
  project: 40,
} as const;

export const LEVELS = [
  { level: 1, name: 'Explorador', min: 0 },
  { level: 2, name: 'Aprendiz', min: 100 },
  { level: 3, name: 'Constructor', min: 300 },
  { level: 4, name: 'Disciplinado', min: 650 },
  { level: 5, name: 'Estratega', min: 1200 },
  { level: 6, name: 'Visionario', min: 2000 },
  { level: 7, name: 'Maestro de hábitos', min: 3200 },
  { level: 8, name: 'Alto rendimiento', min: 5000 },
];

export function totalXp(events: XpEvent[]): number {
  // Claves únicas: aunque llegaran duplicadas, se cuentan una sola vez.
  const seen = new Map<string, number>();
  for (const e of events) seen.set(e.key, e.xp);
  let t = 0;
  seen.forEach((v) => (t += v));
  return t;
}

export function levelFor(xp: number) {
  let idx = 0;
  LEVELS.forEach((l, i) => {
    if (xp >= l.min) idx = i;
  });
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1];
  const pct = next ? Math.round(((xp - cur.min) / (next.min - cur.min)) * 100) : 100;
  return { ...cur, next, pct, toNext: next ? next.min - xp : 0 };
}

export interface BadgeStats {
  touchedDays: number;
  bestGrowthStreak: number;
  learnings: number;
  projectsDone: number;
  investedMinutes: number;
  pages: number;
  goalsDone: number;
}

export const BADGES: { id: string; name: string; desc: string; icon: string; color: string; test: (s: BadgeStats) => boolean; progress: (s: BadgeStats) => [number, number] }[] = [
  { id: 'primer-paso', name: 'Primer paso', desc: 'Registraste tu primer día.', icon: 'Footprints', color: '#34D399', test: (s) => s.touchedDays >= 1, progress: (s) => [Math.min(1, s.touchedDays), 1] },
  { id: 'racha-7', name: '7 días de crecimiento', desc: 'Una semana seguida avanzando.', icon: 'Flame', color: '#FB923C', test: (s) => s.bestGrowthStreak >= 7, progress: (s) => [Math.min(7, s.bestGrowthStreak), 7] },
  { id: 'racha-30', name: '30 días de crecimiento', desc: 'Un mes completo de constancia.', icon: 'Mountain', color: '#F472B6', test: (s) => s.bestGrowthStreak >= 30, progress: (s) => [Math.min(30, s.bestGrowthStreak), 30] },
  { id: 'aprendizajes-100', name: '100 aprendizajes', desc: 'Cien lecciones registradas.', icon: 'Lightbulb', color: '#A78BFA', test: (s) => s.learnings >= 100, progress: (s) => [Math.min(100, s.learnings), 100] },
  { id: 'primer-proyecto', name: 'Primer proyecto completado', desc: 'Llevaste un proyecto hasta el final.', icon: 'Rocket', color: '#4F80FF', test: (s) => s.projectsDone >= 1, progress: (s) => [Math.min(1, s.projectsDone), 1] },
  { id: 'horas-100', name: '100 horas de inversión personal', desc: 'Tiempo invertido en ti.', icon: 'Hourglass', color: '#34D399', test: (s) => s.investedMinutes >= 6000, progress: (s) => [Math.min(100, Math.floor(s.investedMinutes / 60)), 100] },
  { id: 'paginas-1000', name: '1000 páginas leídas', desc: 'Lectura que transforma.', icon: 'BookOpen', color: '#FB923C', test: (s) => s.pages >= 1000, progress: (s) => [Math.min(1000, s.pages), 1000] },
  { id: 'primera-meta', name: 'Primera meta alcanzada', desc: 'Convertiste una meta en realidad.', icon: 'Trophy', color: '#F472B6', test: (s) => s.goalsDone >= 1, progress: (s) => [Math.min(1, s.goalsDone), 1] },
];
