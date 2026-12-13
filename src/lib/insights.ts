import type { Store } from '@/data/store';
import type { ISODate } from './types';
import { addDays, lastNDays, minutesToLabel, startOfWeek, weekday, WEEKDAYS } from './dates';
import { avgScore, scoreFor } from './selectors';

export interface Insight {
  id: string;
  text: string;
  tone: 'up' | 'down' | 'neutral' | 'info';
  note?: string;
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** Hallazgos basados exclusivamente en registros reales. Si faltan datos, lo dice. */
export function buildInsights(s: Store, dates: ISODate[]): Insight[] {
  const out: Insight[] = [];
  const set = new Set(dates);

  // 1. Comparación semanal
  const w1 = avgScore(s, lastNDays(7, s.today));
  const w0 = avgScore(s, lastNDays(7, addDays(s.today, -7)));
  if (w1.n >= 3 && w0.n >= 3 && w1.avg !== null && w0.avg !== null) {
    const d = w1.avg - w0.avg;
    out.push({
      id: 'week',
      tone: d > 0 ? 'up' : d < 0 ? 'down' : 'neutral',
      text:
        d === 0
          ? `Tu puntuación promedio se mantuvo en ${w1.avg} respecto a la semana anterior.`
          : `Tu cumplimiento ${d > 0 ? 'aumentó' : 'bajó'} ${Math.abs(d)} puntos respecto a la semana anterior (${w0.avg} → ${w1.avg}).`,
    });
  }

  // 2. Día de la semana con mayor concentración
  const byWd: Record<number, number[]> = {};
  dates.forEach((d) => {
    const f = s.days.get(d)?.review?.emotions.focus;
    if (typeof f === 'number') (byWd[weekday(d)] ??= []).push(f);
  });
  const wds = Object.entries(byWd).filter(([, v]) => v.length >= 2);
  if (wds.length >= 3) {
    const [bestWd, vals] = wds.sort((a, b) => avg(b[1]) - avg(a[1]))[0];
    out.push({
      id: 'focus-wd',
      tone: 'info',
      text: `Los ${WEEKDAYS[Number(bestWd)].toLowerCase()} registras tu mayor nivel de concentración (promedio ${avg(vals).toFixed(1)}/10).`,
      note: 'Es una asociación en tus registros, no una relación de causa y efecto.',
    });
  }

  // 3. Tiempo invertido por categoría esta semana
  const week = new Set(lastNDays(7, s.today));
  const cat: Record<string, number> = {};
  s.growth.filter((g) => week.has(g.date)).forEach((g) => (cat[g.category] = (cat[g.category] ?? 0) + (g.minutes || 0)));
  s.focus.filter((f) => week.has(f.date)).forEach((f) => {
    const p = s.projects.find((p) => p.id === f.projectId);
    const k = p ? p.name : 'Concentración';
    cat[k] = (cat[k] ?? 0) + f.minutes;
  });
  const topCat = Object.entries(cat).sort((a, b) => b[1] - a[1])[0];
  if (topCat && topCat[1] >= 30) out.push({ id: 'cat', tone: 'info', text: `En los últimos 7 días invertiste ${minutesToLabel(topCat[1])} en ${topCat[0]}.` });

  // 4. Aprender vs aplicar
  const learned = s.growth.filter((g) => set.has(g.date) && (g.learned ?? '').trim());
  if (learned.length >= 3) {
    const applied = learned.filter((g) => g.applied).length;
    out.push({
      id: 'apply',
      tone: applied / learned.length < 0.4 ? 'down' : 'up',
      text: `Has registrado ${learned.length} aprendizajes y has aplicado ${applied}.`,
      note: applied / learned.length < 0.4 ? 'Elegir uno para ponerlo en práctica puede multiplicar su valor.' : undefined,
    });
  }

  // 5. Sueño y puntuación (asociación)
  const good: number[] = [];
  const low: number[] = [];
  dates.forEach((d) => {
    const sl = s.days.get(d)?.review?.emotions.sleepHours;
    const r = scoreFor(s, d);
    if (typeof sl === 'number' && r.score !== null) (sl >= 7 ? good : low).push(r.score);
  });
  if (good.length >= 3 && low.length >= 3) {
    out.push({
      id: 'sleep',
      tone: 'info',
      text: `Los días que dormiste 7 h o más tu puntuación promedio fue ${Math.round(avg(good))}; con menos de 7 h, ${Math.round(avg(low))}.`,
      note: 'Asociación observada, no causa comprobada.',
    });
  }

  // 6. Mejor día de la semana en puntuación
  const scoreWd: Record<number, number[]> = {};
  dates.forEach((d) => {
    const r = scoreFor(s, d);
    if (r.score !== null) (scoreWd[weekday(d)] ??= []).push(r.score);
  });
  const sw = Object.entries(scoreWd).filter(([, v]) => v.length >= 2);
  if (sw.length >= 4) {
    const best = sw.sort((a, b) => avg(b[1]) - avg(a[1]))[0];
    out.push({ id: 'best-wd', tone: 'info', text: `Tu día más sólido suele ser el ${WEEKDAYS[Number(best[0])].toLowerCase()} (promedio ${Math.round(avg(best[1]))}).` });
  }

  return out;
}

export function enoughData(s: Store, dates: ISODate[], min = 3) {
  return dates.filter((d) => scoreFor(s, d).status === 'evaluado').length >= min;
}

export { startOfWeek };
