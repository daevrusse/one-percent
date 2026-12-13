import type { Store } from '@/data/store';
import { nowHM, weekday } from './dates';
import { isHabitScheduled, habitValue } from './selectors';

export const notifSupported = () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
export const notifPermission = (): NotificationPermission | 'unsupported' => (notifSupported() ? Notification.permission : 'unsupported');

export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch {
    return null; // p. ej. dentro de un iframe aislado o en http sin localhost
  }
}

/** Solo pide permiso cuando el usuario activa la función. */
export async function requestPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notifSupported()) return 'unsupported';
  return Notification.requestPermission();
}

export async function showNotification(title: string, body: string, url = './#/', tag?: string, actions = true) {
  if (notifPermission() !== 'granted') return false;
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await registerSW());
  const opts: NotificationOptions & { actions?: { action: string; title: string }[] } = {
    body, tag, icon: './icon-192.png', badge: './icon-192.png', data: { url, tag },
    ...(actions ? { actions: [{ action: 'open', title: 'Abrir' }, { action: 'snooze', title: 'Posponer 15 min' }] } : {}),
  };
  if (reg) {
    await reg.showNotification(title, opts);
    return true;
  }
  new Notification(title, opts);
  return true;
}

const firedKey = (id: string, date: string) => `onepercent:notif:${id}:${date}`;
const snoozeKey = (id: string) => `onepercent:snooze:${id}`;
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* */ } },
};

export function snooze(tag: string, minutes = 15) {
  ls.set(snoozeKey(tag), String(Date.now() + minutes * 60000));
  ls.del(firedKey(tag, new Date().toISOString().slice(0, 10)));
}

const MESSAGES = {
  plan: (n: string) => ({ title: `Buenos días, ${n}`, body: '¿Cuál será tu 1% de hoy?', url: './#/planificar' }),
  review: (n: string) => ({ title: `${n}, cierra tu día`, body: 'Tienes una oportunidad de reconocer lo que lograste antes de dormir.', url: './#/evaluar' }),
  weekly: (_n: string) => ({ title: 'Revisión semanal', body: 'Es momento de reconocer todo lo que lograste esta semana.', url: './#/estadisticas' }),
};

/**
 * Revisa recordatorios mientras la app está abierta (o instalada en segundo plano).
 * Con la app cerrada, los recordatorios llegan por Web Push desde el servidor (ver docs).
 */
export function checkReminders(s: Store) {
  if (!s.settings.notificationsEnabled || notifPermission() !== 'granted') return;
  const { hm } = nowHM(s.settings.timezone);
  const t = s.today;
  const wd = weekday(t);
  const day = s.days.get(t);
  const due = (time: string) => hm >= time && hm <= addMin(time, 90);
  const fire = (tag: string, title: string, body: string, url: string) => {
    if (ls.get(firedKey(tag, t))) return;
    const sn = Number(ls.get(snoozeKey(tag)) || 0);
    if (sn && Date.now() < sn) return;
    ls.set(firedKey(tag, t), '1');
    ls.del(snoozeKey(tag));
    showNotification(title, body, url, tag);
  };
  for (const r of s.settings.reminders) {
    if (!r.enabled || !r.days.includes(wd) || !due(r.time)) continue;
    // No recordar lo que ya está hecho
    if (r.id === 'plan' && day?.plan?.completedAt) continue;
    if (r.id === 'review' && day?.review?.closedAt) continue;
    const m = MESSAGES[r.id](s.settings.name);
    fire(r.id, m.title, m.body, m.url);
  }
  for (const h of s.habits) {
    if (!h.reminder || !h.time || !isHabitScheduled(h, t, s.settings.restDays) || !due(h.time)) continue;
    if ((habitValue(s, h.id, t)?.value ?? 0) >= Math.max(1, h.target)) continue;
    fire(`habit-${h.id}`, h.name, `${s.settings.name}, es un buen momento para tu hábito.`, './#/habitos');
  }
}

function addMin(hm: string, m: number) {
  const [h, mm] = hm.split(':').map(Number);
  const tot = Math.min(23 * 60 + 59, h * 60 + mm + m);
  return `${String(Math.floor(tot / 60)).padStart(2, '0')}:${String(tot % 60).padStart(2, '0')}`;
}

/** Suscripción Web Push (requiere VITE_VAPID_PUBLIC_KEY y el backend de recordatorios). */
export async function subscribePush(): Promise<PushSubscription | null> {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  if (!key || !('PushManager' in window)) return null;
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await registerSW());
  if (!reg) return null;
  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;
  const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (key.length % 4)) % 4));
  const appKey = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey });
}
