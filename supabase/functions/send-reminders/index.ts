// Supabase Edge Function (Deno): envía recordatorios Web Push con la app cerrada.
// Secrets necesarios: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:tu@correo.com)
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta Supabase automáticamente.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const supa = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

const MSG: Record<string, { title: string; body: string; url: string }> = {
  plan: { title: 'Buenos días', body: '¿Cuál será tu 1% de hoy?', url: './#/planificar' },
  review: { title: 'Cierra tu día', body: 'Tienes una oportunidad de avanzar antes de cerrar tu día.', url: './#/evaluar' },
  weekly: { title: 'Revisión semanal', body: 'Es momento de reconocer todo lo que lograste esta semana.', url: './#/estadisticas' },
};

function localNow(tz: string) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' });
  const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour === '24' ? '00' : p.hour}:${p.minute}`, wd };
}

/** ¿Ya hizo la tarea hoy? Lee el último respaldo sincronizado para no recordar lo completado. */
async function alreadyDone(userId: string, id: string, date: string) {
  const { data } = await supa.from('user_snapshots').select('data').eq('user_id', userId).maybeSingle();
  const day = data?.data?.data?.days?.find((d: any) => d.date === date);
  if (id === 'plan') return !!day?.plan?.completedAt;
  if (id === 'review') return !!day?.review?.closedAt;
  return false;
}

Deno.serve(async () => {
  const { data: subs, error } = await supa.from('push_subscriptions').select('*');
  if (error) return new Response(error.message, { status: 500 });
  let sent = 0;
  for (const s of subs ?? []) {
    const now = localNow(s.timezone || 'America/Lima');
    const lastSent = { ...(s.last_sent ?? {}) };
    for (const r of s.reminders ?? []) {
      if (!r.enabled || !r.days?.includes(now.wd)) continue;
      if (now.hm < r.time || lastSent[r.id] === now.date) continue; // una vez al día, a partir de la hora
      if (await alreadyDone(s.user_id, r.id, now.date)) continue;
      try {
        await webpush.sendNotification(s.subscription, JSON.stringify({ ...MSG[r.id], tag: r.id }));
        lastSent[r.id] = now.date;
        sent++;
      } catch (e: any) {
        if (e.statusCode === 404 || e.statusCode === 410) await supa.from('push_subscriptions').delete().eq('id', s.id);
      }
    }
    await supa.from('push_subscriptions').update({ last_sent: lastSent }).eq('id', s.id);
  }
  return Response.json({ ok: true, sent });
});
