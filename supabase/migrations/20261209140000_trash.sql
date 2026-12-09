-- Кошик: видалена дошка зберігає вміст trash_days() днів (безкоштовний тариф — 30), її можна відновити.
-- Потім щоденна задача стирає вміст (рядок-«надгробок» лишається, щоб старий офлайн-пристрій не воскресив дошку).
-- Картинки з таких дощок прибирає клієнт (Storage API): файли без посилань 30 днів — див. media_orphans.
alter table public.boards add column if not exists deleted_at timestamptz;
update public.boards set deleted_at = coalesce(updated_at, now()) where deleted and deleted_at is null;

-- Тарифи в майбутньому: 7 / 30 / 90 днів. Поки для всіх 30.
create or replace function public.trash_days(p_user uuid)
returns integer language sql stable set search_path = '' as $$ select 30 $$;

create or replace function public.set_deleted_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.deleted then
    if tg_op = 'INSERT' or not old.deleted or old.deleted_at is null then new.deleted_at := coalesce(new.deleted_at, now()); end if;
    if tg_op = 'UPDATE' and old.deleted and old.deleted_at is not null then new.deleted_at := old.deleted_at; end if;
  else
    new.deleted_at := null;
  end if;
  return new;
end $$;
drop trigger if exists boards_deleted_at on public.boards;
create trigger boards_deleted_at before insert or update on public.boards
  for each row execute function public.set_deleted_at();
revoke all on function public.set_deleted_at() from public, anon, authenticated;

-- Стерти вміст дощок, що пролежали в кошику довше за термін.
create or replace function public.purge_trash()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.boards b set data = '{}'::jsonb, name = 'deleted', updated_at = now()
   where b.deleted and b.data <> '{}'::jsonb
     and b.deleted_at < now() - make_interval(days => public.trash_days(b.user_id));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.purge_trash() from public, anon, authenticated;

-- Позначки «файл без посилань із …» для прибирання картинок (веде клієнт власника).
create table if not exists public.media_orphans (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path text not null,
  since timestamptz not null default now(),
  primary key (user_id, path)
);
alter table public.media_orphans enable row level security;
drop policy if exists "media_orphans: own" on public.media_orphans;
create policy "media_orphans: own" on public.media_orphans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.media_orphans to authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule('eskiz-purge-trash') where exists (select 1 from cron.job where jobname = 'eskiz-purge-trash');
select cron.schedule('eskiz-purge-trash', '17 3 * * *', 'select public.purge_trash()');
