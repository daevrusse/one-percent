-- ONE% · Esquema de Supabase (PostgreSQL)
-- Ejecuta este archivo en Supabase → SQL Editor.

-- 1) Respaldo sincronizado por usuario (estrategia local-first: la app vive en IndexedDB
--    y sincroniza un respaldo completo; la última versión gana).
create table if not exists public.user_snapshots (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2) Suscripciones Web Push para recordatorios con la app cerrada
create table if not exists public.push_subscriptions (
  id           bigserial primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  endpoint     text not null unique,
  subscription jsonb not null,
  timezone     text not null default 'America/Lima',
  reminders    jsonb not null default '[]'::jsonb,
  last_sent    jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);

-- 3) Row Level Security: cada usuario solo ve y modifica sus propios datos
alter table public.user_snapshots enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "snapshots_own" on public.user_snapshots;
create policy "snapshots_own" on public.user_snapshots
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "push_own" on public.push_subscriptions;
create policy "push_own" on public.push_subscriptions
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4) Permisos explícitos de la Data API (obligatorios en proyectos nuevos de Supabase
--    desde el 30/10/2026: las tablas nuevas de "public" ya no se exponen automáticamente).
grant select, insert, update, delete on public.user_snapshots to authenticated;
grant select, insert, update, delete on public.user_snapshots to service_role;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant usage, select on sequence public.push_subscriptions_id_seq to authenticated, service_role;
-- (No se concede nada a "anon": sin sesión no hay acceso a datos personales.)

-- 5) Programar el envío de recordatorios cada 5 minutos (requiere extensiones pg_cron y pg_net).
--    Reemplaza <PROJECT_REF> y <SERVICE_ROLE_KEY> antes de ejecutar:
-- select cron.schedule('onepercent-reminders', '*/5 * * * *', $$
--   select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-reminders',
--     headers := jsonb_build_object('Authorization', 'Bearer <SERVICE_ROLE_KEY>', 'Content-Type', 'application/json'),
--     body := '{}'::jsonb
--   );
-- $$);
