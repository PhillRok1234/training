-- Alle Zeilen gehören einem Konto. Ohne Anmeldung ist nichts lesbar.
create table exercises (
  id text primary key, name text not null, kind text not null check (kind in ('weight','reps','time','stretch')),
  step_kg numeric not null default 0, per_side boolean not null default false, per_hand boolean not null default false,
  rest_s int not null default 60, cue text, back_note text, needs_back_ok boolean not null default false,
  safe_id text, alt_id text, harder_id text, images text[] not null default '{}'
);
create table settings (
  id text primary key, user_id uuid not null unique default auth.uid() references auth.users on delete cascade,
  back_ok boolean not null default false, creatine_ok boolean not null default false, weight_kg numeric, height_cm numeric
);
create table sessions (
  id text primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, kind text not null, label text, place text not null default 'gym' check (place in ('gym','home')),
  slots jsonb, items jsonb, rounds int, minutes int, optional boolean not null default false,
  status text not null default 'planned' check (status in ('planned','done','skipped')), finished_at timestamptz
);
create table sets (
  id text primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  session_id text references sessions on delete cascade, exercise_id text, exercise_name text not null,
  set_no int not null, kind text not null check (kind in ('warmup','test','work')),
  weight_kg numeric, reps int, seconds int, reserve int, back_pain boolean not null default false,
  done_at timestamptz not null default now()
);
create index sets_session on sets (session_id);
create table supplement_log (
  id text primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, item text not null, taken boolean not null default true
);

alter table exercises enable row level security;
alter table settings enable row level security;
alter table sessions enable row level security;
alter table sets enable row level security;
alter table supplement_log enable row level security;

create policy lesen on exercises for select to authenticated using (true);
create policy eigene on settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy eigene on sessions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy eigene on sets for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy eigene on supplement_log for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on exercises, settings, sessions, sets, supplement_log from anon;
revoke all on exercises from authenticated;
grant select on exercises to authenticated;
grant select, insert, update, delete on settings, sessions, sets, supplement_log to authenticated;
