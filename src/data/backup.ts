import { ALL_TABLES, db } from './db';
import { computeDayScore } from '@/lib/scoring';
import type { DayRecord, GrowthLog, Habit, HabitLog } from '@/lib/types';

export const BACKUP_VERSION = 1;

export async function exportAll() {
  const data: Record<string, unknown[]> = {};
  for (const t of ALL_TABLES) data[t] = await (db as any)[t].toArray();
  return { app: 'ONE%', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

export function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadJSON() {
  const b = await exportAll();
  download(`one-percent-respaldo-${b.exportedAt.slice(0, 10)}.json`, JSON.stringify(b, null, 2), 'application/json');
}

const esc = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  return '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

export async function downloadCSV(kind: 'dias' | 'habitos' | 'aprendizajes') {
  const stamp = new Date().toISOString().slice(0, 10);
  if (kind === 'dias') {
    const [days, habits, logs, growth, focus] = await Promise.all([db.days.toArray(), db.habits.toArray(), db.habitLogs.toArray(), db.growth.toArray(), db.focus.toArray()]);
    const rows = days
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d: DayRecord) => {
        const r = computeDayScore(d, { habits, habitLogs: logs.filter((l) => l.date === d.date), growthLogs: growth.filter((g) => g.date === d.date), focus: focus.filter((f) => f.date === d.date) });
        return {
          fecha: d.date, estado: r.status, puntuacion: r.score ?? '', puntos_obtenidos: r.earned, puntos_programados: r.possible, actividades_completadas: r.completed, actividades_totales: r.total,
          animo: d.plan?.mood ?? '', energia_manana: d.plan?.energy ?? '', tarea_principal: d.plan?.mainTask ?? '', mi_1: d.plan?.onePercent?.description ?? '', mi_1_hecho: d.plan?.onePercent?.done ? 'sí' : '',
          energia: d.review?.emotions.energy ?? '', motivacion: d.review?.emotions.motivation ?? '', estres: d.review?.emotions.stress ?? '', concentracion: d.review?.emotions.focus ?? '', satisfaccion: d.review?.emotions.satisfaction ?? '',
          horas_sueno: d.review?.emotions.sleepHours ?? '', min_distracciones: d.review?.emotions.distractionMin ?? '', aprendi: d.review?.answers.learned ?? '', primera_accion_manana: d.review?.answers.firstAction ?? '', descanso: d.rest ? 'sí' : '',
        };
      });
    download(`one-percent-dias-${stamp}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
  } else if (kind === 'habitos') {
    const [habits, logs] = await Promise.all([db.habits.toArray(), db.habitLogs.toArray()]);
    const byId = new Map(habits.map((h: Habit) => [h.id, h]));
    const rows = logs.sort((a, b) => a.date.localeCompare(b.date)).map((l: HabitLog) => ({ fecha: l.date, habito: byId.get(l.habitId)?.name ?? l.habitId, valor: l.value, objetivo: byId.get(l.habitId)?.target ?? '', unidad: byId.get(l.habitId)?.unit ?? '', descanso: l.rest ? 'sí' : '' }));
    download(`one-percent-habitos-${stamp}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
  } else {
    const g = await db.growth.toArray();
    const rows = g.sort((a, b) => a.date.localeCompare(b.date)).map((x: GrowthLog) => ({ fecha: x.date, categoria: x.category, actividad: x.activity, minutos: x.minutes, paginas: x.pages ?? '', aprendi: x.learned ?? '', aplicacion: x.apply ?? '', aplicado: x.applied ? 'sí' : '', evidencia: x.evidence ?? '' }));
    download(`one-percent-aprendizajes-${stamp}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
  }
}

export function validateBackup(obj: any): string | null {
  if (!obj || typeof obj !== 'object') return 'El archivo no es un respaldo válido.';
  if (obj.app !== 'ONE%' || !obj.data) return 'El archivo no parece un respaldo de ONE%.';
  if (!Array.isArray(obj.data.settings) || !obj.data.settings.length) return 'El respaldo no contiene configuración.';
  return null;
}

/** Reemplaza todos los datos actuales por los del respaldo (en una sola transacción). */
export async function importAll(obj: any) {
  const err = validateBackup(obj);
  if (err) throw new Error(err);
  await db.transaction('rw', ALL_TABLES.map((t) => (db as any)[t]), async () => {
    for (const t of ALL_TABLES) {
      await (db as any)[t].clear();
      const rows = obj.data[t];
      if (Array.isArray(rows) && rows.length) await (db as any)[t].bulkPut(rows);
    }
  });
}

export async function wipeAll() {
  await db.transaction('rw', ALL_TABLES.map((t) => (db as any)[t]), async () => {
    for (const t of ALL_TABLES) await (db as any)[t].clear();
  });
}
