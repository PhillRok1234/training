// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const TABLES = ['exercises', 'settings', 'sessions', 'sets', 'supplement_log', 'meals', 'activities', 'decisions', 'weekly', 'whoop_days', 'whoop_workouts', 'compare_weeks'];
const READ_ONLY = ['exercises', 'whoop_days', 'whoop_workouts'];
let db;

const as = async (role, uid, fn) => db.transaction(async (tx) => {
  await tx.exec(`set local role ${role}; set local request.uid = '${uid ?? ''}';`);
  return fn(tx);
});

beforeAll(async () => {
  db = new PGlite();
  // Nachbau dessen, was Supabase mitbringt
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
    create table auth.users(id uuid primary key); insert into auth.users values ('${A}'), ('${B}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/002_stufe2.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/003_stufe3.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/004_supplements.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/005_konten.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/006_vergleich.sql', 'utf8'));
  await db.exec(`insert into exercises(id, name, kind) values ('pushup', 'Liegestütz', 'reps');
    insert into settings(id, user_id) values ('settings-a', '${A}');
    insert into sessions(id, user_id, date, kind) values ('s1', '${A}', '2027-01-05', 'strength_a');
    insert into sets(id, user_id, session_id, exercise_name, set_no, kind) values ('x1', '${A}', 's1', 'Liegestütz', 1, 'work');
    insert into supplement_log(id, user_id, date, item) values ('l1', '${A}', '2027-01-05', 'protein');
    insert into meals(id, user_id, date, title, source, items, kcal, protein_g, carbs_g, fat_g) values ('m1', '${A}', '2027-01-05', 'Skyr', 'text', '[]', 120, 22, 8, 0);
    insert into activities(id, user_id, date, kind, name, minutes) values ('a1', '${A}', '2027-01-05', 'sport', 'Tennis', 60);
    insert into decisions(id, user_id, date, choice) values ('d1', '${A}', '2027-01-05', 'taken');
    insert into weekly(id, user_id, date, pace) values ('2027-01-04', '${A}', '2027-01-05', 0.5);
    insert into whoop_days(id, user_id, date, recovery) values ('w1', '${A}', '2027-01-05', 50);
    insert into whoop_workouts(id, user_id, date, start_at, end_at, sport, minutes) values ('w2', '${A}', '2027-01-05', now(), now(), 'tennis', 60);
    insert into compare_weeks(id, user_id, name, units, hard_minutes, protein_days, stretch) values ('2027-01-04', '${A}', 'Kim', 3, 16, 2, 1);
    insert into whoop_tokens(user_id, access_token, refresh_token, expires_at) values ('${A}', 'a', 'r', now());
    insert into whoop_states(state, user_id) values ('s', '${A}');`);
});

test.each(TABLES)('%s: ohne Anmeldung nichts lesbar', async (t) => {
  const rows = await as('anon', null, (tx) => tx.query(`select * from ${t}`)).then((r) => r.rows, () => []);
  expect(rows).toEqual([]);
});
test.each(TABLES)('%s: A sieht die eigenen Zeilen', async (t) =>
  expect((await as('authenticated', A, (tx) => tx.query(`select * from ${t}`))).rows).toHaveLength(1));
test.each(TABLES.slice(1))('%s: B sieht nichts von A', async (t) =>
  expect((await as('authenticated', B, (tx) => tx.query(`select * from ${t}`))).rows).toEqual([]));
test.each(TABLES.filter((t) => !READ_ONLY.includes(t)))('%s: B ändert nichts von A', async (t) => {
  expect((await as('authenticated', B, (tx) => tx.query(`delete from ${t} returning id`))).rows).toEqual([]);
});
test('B kann nichts für A anlegen', () =>
  expect(as('authenticated', B, (tx) => tx.query(`insert into sets(id, user_id, exercise_name, set_no, kind) values ('x2', '${A}', 'x', 1, 'work')`))).rejects.toThrow(/row-level security/));
test('A kann ohne user_id anlegen', async () =>
  expect((await as('authenticated', A, (tx) => tx.query(`insert into sets(id, exercise_name, set_no, kind) values ('x3', 'x', 1, 'work') returning user_id`))).rows[0].user_id).toBe(A));
test('Übungen kann niemand ändern', () =>
  expect(as('authenticated', A, (tx) => tx.query(`insert into exercises(id, name, kind) values ('y', 'y', 'reps')`))).rejects.toThrow());

const take = (uid) => as('authenticated', uid, (tx) => tx.query('select take_ai_call() as ok')).then((r) => r.rows[0].ok);
test('30 Analysen am Tag, die 31. nicht, je Konto', async () => {
  for (let i = 0; i < 30; i++) expect(await take(A)).toBe(true);
  expect(await take(A)).toBe(false);
  expect(await take(B)).toBe(true);
});
test('gestrige Analysen zählen heute nicht', async () => {
  await db.exec('update ai_calls set day = day - 1');
  expect(await take(A)).toBe(true);
});
test('Zähler lässt sich weder lesen noch löschen', async () => {
  await expect(as('authenticated', A, (tx) => tx.query('delete from ai_calls'))).rejects.toThrow(/permission denied/);
  await expect(as('authenticated', A, (tx) => tx.query('select * from ai_calls'))).rejects.toThrow(/permission denied/);
});
test('ohne Anmeldung kein Zählen', () =>
  expect(as('anon', null, (tx) => tx.query('select take_ai_call()'))).rejects.toThrow(/permission denied/));

test.each(['whoop_days', 'whoop_workouts'])('%s schreibt nur der Server', async (t) => {
  await expect(as('authenticated', A, (tx) => tx.query(`delete from ${t}`))).rejects.toThrow(/permission denied/);
  expect((await as('service_role', null, (tx) => tx.query(`select * from ${t}`))).rows).toHaveLength(1);
});
test.each(['whoop_tokens', 'whoop_states'])('%s ist über die App nie lesbar', (t) =>
  expect(as('authenticated', A, (tx) => tx.query(`select * from ${t}`))).rejects.toThrow(/permission denied/));
test('Whoop-Token: nur einer darf erneuern, nach Ablauf der Sperre der nächste', async () => {
  const claim = (role) => as(role, A, (tx) => tx.query(`select claim_whoop_refresh('${A}') as ok`)).then((r) => r.rows[0].ok);
  expect(await claim('service_role')).toBe(true);
  expect(await claim('service_role')).toBe(false);
  await db.exec("update whoop_tokens set locked_until = now() - interval '1 second'");
  expect(await claim('service_role')).toBe(true);
  await expect(claim('authenticated')).rejects.toThrow(/permission denied/);
});

// So schreibt die App: ohne Kontonamen, die Datenbank ergänzt ihn und ersetzt nur die eigene Zeile.
const save = (uid, status) => as('authenticated', uid, (tx) => tx.query(`insert into sessions(id, date, kind, status) values ('2027-01-05-strength_a', '2027-01-05', 'strength_a', '${status}')
  on conflict (user_id, id) do update set status = excluded.status`));
const status = async (uid) => (await as('authenticated', uid, (tx) => tx.query(`select status from sessions where id = '2027-01-05-strength_a'`))).rows;
test('zwei Konten mit gleich benannten Einheiten stören sich nicht', async () => {
  await save(A, 'planned');
  await save(B, 'planned');
  await save(B, 'done');
  expect([await status(A), await status(B)]).toEqual([[{ status: 'planned' }], [{ status: 'done' }]]);
});
test('ein Satz kann nicht an der Einheit eines anderen hängen', () =>
  expect(as('authenticated', B, (tx) => tx.query(`insert into sets(id, session_id, exercise_name, set_no, kind) values ('x9', 's1', 'x', 1, 'work')`))).rejects.toThrow(/foreign key/));
test('Whoop-Tage zweier Konten mit demselben Datum', async () => {
  for (const uid of [A, B]) await as('service_role', null, (tx) => tx.query(`insert into whoop_days(id, user_id, date, recovery) values ('2027-01-06', '${uid}', '2027-01-06', 60)`));
  expect((await as('authenticated', B, (tx) => tx.query('select recovery from whoop_days'))).rows).toEqual([{ recovery: 60 }]);
});

describe('Vergleich', () => {
  const C = '00000000-0000-0000-0000-00000000000c';
  const seen = async (uid) => (await as('authenticated', uid, (tx) => tx.query('select name from compare_weeks order by name'))).rows.map((r) => r.name);
  const join = (uid, on) => db.query('update settings set compare = $2 where user_id = $1', [uid, on]);
  beforeAll(() => db.exec(`insert into auth.users values ('${C}');
    insert into settings(id, user_id) values ('settings', '${B}'), ('settings', '${C}');
    insert into compare_weeks(id, user_id, name) values ('2027-01-04', '${B}', 'Robin'), ('2027-01-04', '${C}', 'Sam');`));
  test('nur wer selbst mitmacht, sieht die anderen, die mitmachen', async () => {
    expect([await seen(A), await seen(B)]).toEqual([['Kim'], ['Robin']]);
    await join(A, true);
    expect([await seen(A), await seen(B)]).toEqual([['Kim'], ['Robin']]);
    await join(B, true);
    expect([await seen(A), await seen(B), await seen(C)]).toEqual([['Kim', 'Robin'], ['Kim', 'Robin'], ['Sam']]);
    await join(B, false);
    expect([await seen(A), await seen(B)]).toEqual([['Kim'], ['Robin']]);
  });
  test('auch beim Mitmachen: nichts ändern und sonst nichts sehen', async () => {
    await join(B, true);
    expect((await as('authenticated', B, (tx) => tx.query(`update compare_weeks set units = 99 where user_id = '${A}' returning id`))).rows).toEqual([]);
    expect((await as('authenticated', B, (tx) => tx.query(`delete from compare_weeks where user_id = '${A}' returning id`))).rows).toEqual([]);
    await expect(as('authenticated', B, (tx) => tx.query(`insert into compare_weeks(id, user_id, name) values ('2027-01-11', '${A}', 'x')`))).rejects.toThrow(/row-level security/);
    for (const t of TABLES.filter((x) => !['exercises', 'compare_weeks'].includes(x))) {
      expect((await as('authenticated', B, (tx) => tx.query(`select * from ${t} where user_id = '${A}'`))).rows).toEqual([]);
    }
  });
  test('ohne Anmeldung keine Auskunft, wer mitmacht', () =>
    expect(as('anon', null, (tx) => tx.query(`select can_compare('${A}')`))).rejects.toThrow(/permission denied/));
});
