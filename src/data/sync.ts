/**
 * Sincronización opcional con Supabase (local-first).
 * - Sin credenciales: la app funciona 100% local con IndexedDB.
 * - Con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY: inicio de sesión por enlace mágico,
 *   respaldo en la nube protegido con Row Level Security y sincronización entre dispositivos.
 */
import type { SupabaseClient, Session } from '@supabase/supabase-js';
import { ALL_TABLES, db, getMode } from './db';
import { exportAll, importAll } from './backup';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
let client: SupabaseClient | null = null;

export const syncConfigured = () => !!(URL_ && KEY) && getMode() === 'personal';
/** Carga Supabase solo si está configurado (no pesa en el paquete inicial). */
export async function supa(): Promise<SupabaseClient | null> {
  if (!syncConfigured()) return null;
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true } });
  }
  return client;
}

const DIRTY = 'onepercent:dirtyAt';
const LAST = 'onepercent:lastSyncAt';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } };

/** Marca cambios locales pendientes de sincronizar. */
export function trackChanges() {
  for (const t of ALL_TABLES) {
    const table = (db as any)[t];
    const mark = () => set(DIRTY, new Date().toISOString());
    table.hook('creating', mark);
    table.hook('updating', mark);
    table.hook('deleting', mark);
  }
}

export async function getSession(): Promise<Session | null> {
  const c = await supa();
  if (!c) return null;
  return (await c.auth.getSession()).data.session;
}

export async function signInWithEmail(email: string) {
  const c = await supa();
  if (!c) throw new Error('Supabase no está configurado');
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } });
  if (error) throw error;
}

export async function signOut() {
  await (await supa())?.auth.signOut();
}

export type SyncResult = 'subido' | 'descargado' | 'sin_cambios' | 'sin_sesion' | 'sin_configurar' | 'sin_conexion';

/**
 * Estrategia: la última versión gana a nivel de respaldo completo.
 * Si hay cambios locales sin sincronizar, se suben; si no, se descarga la versión remota más reciente.
 */
export async function syncNow(): Promise<SyncResult> {
  const c = await supa();
  if (!c) return 'sin_configurar';
  if (!navigator.onLine) return 'sin_conexion';
  const session = await getSession();
  if (!session) return 'sin_sesion';
  const uid = session.user.id;
  const { data: remote, error } = await c.from('user_snapshots').select('updated_at, data').eq('user_id', uid).maybeSingle();
  if (error) throw error;
  const last = get(LAST) ?? '';
  const dirty = get(DIRTY) ?? '';
  const localChanged = dirty > last;
  const remoteNewer = remote && remote.updated_at > last;

  if (remoteNewer && !localChanged) {
    await importAll(remote.data);
    set(LAST, remote.updated_at);
    set(DIRTY, '');
    return 'descargado';
  }
  if (localChanged || !remote) {
    const snap = await exportAll();
    const now = new Date().toISOString();
    const { error: e2 } = await c.from('user_snapshots').upsert({ user_id: uid, data: snap, updated_at: now });
    if (e2) throw e2;
    set(LAST, now);
    return 'subido';
  }
  return 'sin_cambios';
}

export async function savePushSubscription(sub: PushSubscription, timezone: string, reminders: unknown) {
  const c = await supa();
  const session = await getSession();
  if (!c || !session) return false;
  const { error } = await c.from('push_subscriptions').upsert({ user_id: session.user.id, endpoint: sub.endpoint, subscription: sub.toJSON(), timezone, reminders, updated_at: new Date().toISOString() }, { onConflict: 'endpoint' });
  return !error;
}

/** Sincroniza al recuperar la conexión y cada 5 minutos si hay sesión. */
export function startAutoSync(onResult?: (r: SyncResult) => void) {
  if (!syncConfigured()) return () => {};
  const run = () => syncNow().then(onResult).catch(() => {});
  window.addEventListener('online', run);
  const id = setInterval(run, 5 * 60_000);
  run();
  return () => {
    window.removeEventListener('online', run);
    clearInterval(id);
  };
}
