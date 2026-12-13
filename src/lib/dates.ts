import type { ISODate } from './types';

export const TZ = 'America/Lima';

/** Fecha ISO (yyyy-MM-dd) de un instante en la zona horaria indicada. */
export function isoInTz(d: Date = new Date(), tz = TZ): ISODate {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function today(tz = TZ): ISODate {
  return isoInTz(new Date(), tz);
}

/** Hora actual (0-23) y minutos en la zona horaria. */
export function nowHM(tz = TZ): { h: number; m: number; hm: string } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const [h, m] = parts.split(':').map(Number);
  return { h: h % 24, m, hm: `${String(h % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
}

const toUTC = (iso: ISODate) => new Date(`${iso}T12:00:00Z`);
const fromUTC = (d: Date): ISODate => d.toISOString().slice(0, 10);

export function addDays(iso: ISODate, n: number): ISODate {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

export function weekday(iso: ISODate): number {
  return toUTC(iso).getUTCDay();
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(a).getTime() - toUTC(b).getTime()) / 86400000);
}

export function range(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function lastNDays(n: number, end: ISODate = today()): ISODate[] {
  return range(addDays(end, -(n - 1)), end);
}

/** Lunes de la semana que contiene la fecha. */
export function startOfWeek(iso: ISODate): ISODate {
  const wd = weekday(iso);
  return addDays(iso, wd === 0 ? -6 : 1 - wd);
}

export function startOfMonth(iso: ISODate): ISODate {
  return iso.slice(0, 8) + '01';
}

export const WEEKDAYS_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function formatLong(iso: ISODate): string {
  const d = toUTC(iso);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
}

export function formatShort(iso: ISODate): string {
  const d = toUTC(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
}

export function greeting(h: number): string {
  if (h < 5) return 'Buenas noches';
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export function minutesToLabel(min: number): string {
  if (!min) return '0 min';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
