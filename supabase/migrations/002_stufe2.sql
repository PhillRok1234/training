-- Stufe 2: Essen, Aktivitäten, Tageszähler für die KI. Nach schema.sql einspielen, vor der neuen App.
begin;

alter table settings
  add column sex text check (sex in ('m','f')),
  add column birth_year int,
  add column kcal_target numeric,
  add column protein_target numeric,
  add column fat_target numeric;

create table meals (
  id text primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, title text not null, source text not null check (source in ('photo','voice','text','repeat')),
  items jsonb not null default '[]', kcal numeric not null, protein_g numeric not null, carbs_g numeric not null, fat_g numeric not null,
  eaten_at timestamptz not null default now(), deleted boolean not null default false
);
create table activities (
  id text primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, kind text not null check (kind in ('sport','sauna')), name text not null, minutes int not null,
  intensity text check (intensity in ('easy','medium','hard')), hard_minutes int, rounds int, temp_c int,
  deleted boolean not null default false
);
create table ai_calls (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade, day date not null, at timestamptz not null default now()
);
create index ai_calls_day on ai_calls (user_id, day);

alter table meals enable row level security;
alter table activities enable row level security;
alter table ai_calls enable row level security;
create policy eigene on meals for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy eigene on activities for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on meals, activities, ai_calls from anon, authenticated;
grant select, insert, update, delete on meals, activities to authenticated;

-- Zählt eine Analyse und sagt, ob sie noch erlaubt ist. Einziger Weg an ai_calls.
create function take_ai_call() returns boolean language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Europe/Berlin')::date;
begin
  if me is null then return false; end if;
  -- Gleichzeitige Aufrufe nacheinander, sonst rutscht einer über die Grenze.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text, 0));
  if (select count(*) from public.ai_calls where user_id = me and day = today) >= 30 then return false; end if;
  insert into public.ai_calls (user_id, day) values (me, today);
  return true;
end $$;
revoke all on function take_ai_call() from public, anon;
grant execute on function take_ai_call() to authenticated;

commit;
