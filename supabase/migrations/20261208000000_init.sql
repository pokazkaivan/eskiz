-- Ескіз: схема бази даних для Supabase.
-- Виконайте цей файл один раз у Supabase → SQL Editor (або `supabase db push`).
-- Повторний запуск безпечний.

-- ─── Дошки ─────────────────────────────────────────────────────────────
create table if not exists public.boards (
  user_id           uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id                text        not null check (char_length(id) between 1 and 64),
  name              text        not null default 'Дошка' check (char_length(name) <= 120),
  position          double precision not null default 0,
  -- {cards: [...], strokes: [...], ...будь-які майбутні поля}. Прод зберігає невідомі поля,
  -- тому бета-фічі можуть додавати свої дані, не ламаючи прод.
  data              jsonb       not null default '{}'::jsonb,
  deleted           boolean     not null default false,
  -- Час зміни на клієнті (мс). За ним вирішуються конфлікти «перемагає новіша правка».
  client_updated_at bigint      not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  primary key (user_id, id),
  constraint boards_data_size check (pg_column_size(data) < 5 * 1024 * 1024)
);

-- ─── Налаштування й статистика користувача ─────────────────────────────
create table if not exists public.user_settings (
  user_id           uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  prefs             jsonb       not null default '{}'::jsonb,
  log               jsonb       not null default '{}'::jsonb,
  client_updated_at bigint      not null default 0,
  updated_at        timestamptz not null default now()
);

-- ─── Доступ: кожен бачить і змінює лише своє ───────────────────────────
alter table public.boards        enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "boards: own rows" on public.boards;
create policy "boards: own rows" on public.boards
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "settings: own row" on public.user_settings;
create policy "settings: own row" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.boards, public.user_settings from anon;
grant select, insert, update, delete on public.boards, public.user_settings to authenticated;

-- ─── Збереження з захистом від перезапису новішої версії ───────────────
-- Повертає true, якщо запис збережено; false, якщо на сервері вже новіша версія.
create or replace function public.save_board(
  p_id text, p_name text, p_position double precision, p_data jsonb, p_ts bigint, p_deleted boolean
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved boolean;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.boards as b (user_id, id, name, position, data, client_updated_at, deleted)
  values (auth.uid(), p_id, coalesce(p_name, 'Дошка'), coalesce(p_position, 0), coalesce(p_data, '{}'::jsonb), p_ts, coalesce(p_deleted, false))
  on conflict (user_id, id) do update
    set name = excluded.name,
        position = excluded.position,
        data = excluded.data,
        deleted = excluded.deleted,
        client_updated_at = excluded.client_updated_at,
        updated_at = now()
    where b.client_updated_at <= excluded.client_updated_at
  returning true into saved;
  return coalesce(saved, false);
end;
$$;

create or replace function public.save_settings(p_prefs jsonb, p_log jsonb, p_ts bigint)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved boolean;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.user_settings as s (user_id, prefs, log, client_updated_at)
  values (auth.uid(), coalesce(p_prefs, '{}'::jsonb), coalesce(p_log, '{}'::jsonb), p_ts)
  on conflict (user_id) do update
    set prefs = excluded.prefs,
        log = excluded.log,
        client_updated_at = excluded.client_updated_at,
        updated_at = now()
    where s.client_updated_at <= excluded.client_updated_at
  returning true into saved;
  return coalesce(saved, false);
end;
$$;

-- ─── Видалення акаунта самим користувачем ──────────────────────────────
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.save_board(text, text, double precision, jsonb, bigint, boolean) from public, anon;
revoke all on function public.save_settings(jsonb, jsonb, bigint) from public, anon;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.save_board(text, text, double precision, jsonb, bigint, boolean) to authenticated;
grant execute on function public.save_settings(jsonb, jsonb, bigint) to authenticated;
grant execute on function public.delete_account() to authenticated;

-- ─── Миттєва синхронізація між пристроями (Supabase Realtime) ──────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'boards') then
      alter publication supabase_realtime add table public.boards;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'user_settings') then
      alter publication supabase_realtime add table public.user_settings;
    end if;
  end if;
end;
$$;

create index if not exists boards_user_updated on public.boards (user_id, updated_at desc);
