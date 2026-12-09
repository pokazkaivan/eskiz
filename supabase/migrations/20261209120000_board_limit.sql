-- Ліміт активних дощок на акаунт (безкоштовний тариф — 5). Більше — у платному тарифі в майбутньому:
-- тоді board_limit() читатиме тариф користувача, а решта лишиться як є.
-- Правило на рівні таблиці (тригер), тож його не обійти ні через save_board, ні прямим запитом.
-- Наявні дошки понад ліміт не чіпаємо: їх можна редагувати й видаляти, лише нові не створюються.
create or replace function public.board_limit(p_user uuid)
returns integer
language sql
stable
set search_path = ''
as $$ select 5 $$;

create or replace function public.enforce_board_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  lim integer := public.board_limit(new.user_id);
begin
  if new.deleted then return new; end if;
  -- Оновлення вже активної дошки (зокрема upsert у save_board) — не нова дошка.
  if tg_op = 'UPDATE' and not old.deleted then return new; end if;
  -- Upsert дошки, яка вже є активною, або застарілий запис (сервер має новішу версію, upsert нічого не змінить).
  if tg_op = 'INSERT' and exists (
    select 1 from public.boards b where b.user_id = new.user_id and b.id = new.id
      and (not b.deleted or b.client_updated_at > new.client_updated_at)
  ) then
    return new;
  end if;
  if (select count(*) from public.boards b where b.user_id = new.user_id and not b.deleted and b.id <> new.id) >= lim then
    raise exception 'board_limit: % boards max', lim using errcode = 'P0001', hint = 'board_limit';
  end if;
  return new;
end;
$$;

drop trigger if exists boards_limit on public.boards;
create trigger boards_limit before insert or update of deleted on public.boards
  for each row execute function public.enforce_board_limit();

revoke all on function public.enforce_board_limit() from public, anon, authenticated;
