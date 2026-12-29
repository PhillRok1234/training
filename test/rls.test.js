// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const TABLES = ['exercises', 'settings', 'sessions', 'sets', 'supplement_log'];
let db;

const as = async (role, uid, fn) => db.transaction(async (tx) => {
  await tx.exec(`set local role ${role}; set local request.uid = '${uid ?? ''}';`);
  return fn(tx);
});

beforeAll(async () => {
  db = new PGlite();
  // Nachbau dessen, was Supabase mitbringt
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key); insert into auth.users values ('${A}'), ('${B}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  await db.exec(`insert into exercises(id, name, kind) values ('pushup', 'Liegestütz', 'reps');
    insert into settings(id, user_id) values ('settings-a', '${A}');
    insert into sessions(id, user_id, date, kind) values ('s1', '${A}', '2027-01-05', 'strength_a');
    insert into sets(id, user_id, session_id, exercise_name, set_no, kind) values ('x1', '${A}', 's1', 'Liegestütz', 1, 'work');
    insert into supplement_log(id, user_id, date, item) values ('l1', '${A}', '2027-01-05', 'protein');`);
});

test.each(TABLES)('%s: ohne Anmeldung nichts lesbar', async (t) => {
  const rows = await as('anon', null, (tx) => tx.query(`select * from ${t}`)).then((r) => r.rows, () => []);
  expect(rows).toEqual([]);
});
test.each(TABLES)('%s: A sieht die eigenen Zeilen', async (t) =>
  expect((await as('authenticated', A, (tx) => tx.query(`select * from ${t}`))).rows).toHaveLength(1));
test.each(TABLES.slice(1))('%s: B sieht und ändert nichts von A', async (t) => {
  expect((await as('authenticated', B, (tx) => tx.query(`select * from ${t}`))).rows).toEqual([]);
  expect((await as('authenticated', B, (tx) => tx.query(`delete from ${t} returning id`))).rows).toEqual([]);
});
test('B kann nichts für A anlegen', () =>
  expect(as('authenticated', B, (tx) => tx.query(`insert into sets(id, user_id, exercise_name, set_no, kind) values ('x2', '${A}', 'x', 1, 'work')`))).rejects.toThrow(/row-level security/));
test('A kann ohne user_id anlegen', async () =>
  expect((await as('authenticated', A, (tx) => tx.query(`insert into sets(id, exercise_name, set_no, kind) values ('x3', 'x', 1, 'work') returning user_id`))).rows[0].user_id).toBe(A));
test('Übungen kann niemand ändern', () =>
  expect(as('authenticated', A, (tx) => tx.query(`insert into exercises(id, name, kind) values ('y', 'y', 'reps')`))).rejects.toThrow());
