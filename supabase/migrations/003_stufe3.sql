-- Stufe 3: Sätze löschen, Anpassungen, Wochenwerte, Whoop. Nach 002 einspielen, vor der neuen App.
begin;

alter table sets add column deleted boolean not null default false;
alter table sessions add column adjust text check (adjust in ('legs','all'));
alter table activities add column kcal numeric;

create table decisions (
  id text primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, choice text not null check (choice in ('taken','left')), session_id text, trigger_id text,
  undo jsonb -- Text, Änderung und vorherige Werte der Einheit, fürs Rückgängigmachen
);
create table weekly (
  id text primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, pace numeric, whoop_age numeric, vo2max numeric, weight_kg numeric
);
create table whoop_days (
  id text primary key, user_id uuid not null references auth.users on delete cascade,
  date date not null, recovery int, resting_hr int, hrv_ms numeric, sleep_min int, steps int, kcal int
);
create table whoop_workouts (
  id text primary key, user_id uuid not null references auth.users on delete cascade,
  date date not null, start_at timestamptz not null, end_at timestamptz not null, sport text not null,
  minutes int not null, hard_minutes int, kcal int, strain numeric
);
create table whoop_tokens (
  user_id uuid primary key references auth.users on delete cascade,
  access_token text not null, refresh_token text not null, expires_at timestamptz not null,
  locked_until timestamptz, synced_at timestamptz
);
create table whoop_states (
  state text primary key, user_id uuid not null references auth.users on delete cascade, created_at timestamptz not null default now()
);

alter table decisions enable row level security;
alter table weekly enable row level security;
alter table whoop_days enable row level security;
alter table whoop_workouts enable row level security;
alter table whoop_tokens enable row level security;
alter table whoop_states enable row level security;
create policy eigene on decisions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy eigene on weekly for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy lesen on whoop_days for select to authenticated using (user_id = auth.uid());
create policy lesen on whoop_workouts for select to authenticated using (user_id = auth.uid());

revoke all on decisions, weekly, whoop_days, whoop_workouts, whoop_tokens, whoop_states from anon, authenticated;
grant select, insert, update, delete on decisions, weekly to authenticated;
grant select on whoop_days, whoop_workouts to authenticated;
grant select, insert, update, delete on whoop_days, whoop_workouts, whoop_tokens, whoop_states to service_role;

-- Das Erneuerungstoken von Whoop gilt nur einmal. Wer die Sperre bekommt, darf es einlösen.
create function claim_whoop_refresh(uid uuid) returns boolean language sql security definer set search_path = '' as $$
  with mine as (
    update public.whoop_tokens set locked_until = now() + interval '30 seconds'
    where user_id = uid and (locked_until is null or locked_until < now()) returning 1
  ) select exists (select 1 from mine);
$$;
revoke all on function claim_whoop_refresh(uuid) from public, anon, authenticated;
grant execute on function claim_whoop_refresh(uuid) to service_role;

commit;
