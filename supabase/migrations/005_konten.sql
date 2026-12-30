-- Mehrere Konten: Kennungen wie „2027-01-05-strength_a“ gelten jetzt je Konto. Nach 004 einspielen, vor der neuen App.
-- Die bisherige App läuft danach unverändert weiter.
begin;

alter table settings add column name text check (char_length(name) <= 40);

alter table sets drop constraint sets_session_id_fkey;
alter table settings drop constraint settings_pkey, add primary key (user_id, id);
alter table sessions drop constraint sessions_pkey, add primary key (user_id, id);
alter table sets drop constraint sets_pkey, add primary key (user_id, id);
alter table supplement_log drop constraint supplement_log_pkey, add primary key (user_id, id);
alter table meals drop constraint meals_pkey, add primary key (user_id, id);
alter table activities drop constraint activities_pkey, add primary key (user_id, id);
alter table decisions drop constraint decisions_pkey, add primary key (user_id, id);
alter table weekly drop constraint weekly_pkey, add primary key (user_id, id);
alter table whoop_days drop constraint whoop_days_pkey, add primary key (user_id, id);
alter table whoop_workouts drop constraint whoop_workouts_pkey, add primary key (user_id, id);

-- Ein Satz kann nur zu einer Einheit desselben Kontos gehören.
alter table sets add constraint sets_session_fkey foreign key (user_id, session_id) references sessions (user_id, id) on delete cascade;
drop index sets_session;
create index sets_session on sets (user_id, session_id);

commit;
