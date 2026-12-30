-- Vergleich: vier Werte je Woche, sichtbar nur zwischen Konten, die ihn beide eingeschaltet haben.
-- Nach 005 einspielen, vor der neuen App. Die bisherige App läuft danach unverändert weiter.
begin;

alter table settings add column compare boolean not null default false;

create table compare_weeks (
  id text not null check (id ~ '^\d{4}-\d{2}-\d{2}$'), -- Montag der Woche
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text check (char_length(name) <= 40),
  units int not null default 0, units_target int,
  hard_minutes int not null default 0, hard_target int,
  protein_days int not null default 0, protein_target int,
  stretch int not null default 0, stretch_target int,
  primary key (user_id, id)
);

-- Einstellungen anderer sind nicht lesbar, deshalb beantwortet eine Funktion nur diese eine Frage.
create function can_compare(other uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.settings where user_id in (auth.uid(), other) and compare) = 2
$$;
revoke all on function can_compare(uuid) from public, anon;
grant execute on function can_compare(uuid) to authenticated;

alter table compare_weeks enable row level security;
create policy eigene on compare_weeks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy vergleich on compare_weeks for select to authenticated using (can_compare(user_id));
revoke all on compare_weeks from anon, authenticated;
grant select, insert, update, delete on compare_weeks to authenticated;

commit;
