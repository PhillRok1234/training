// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { seedSql } from '../tools/seed.mjs';
import { fromDb, toDb } from '../src/lib/rows.js';
import { catalog } from '../src/data/catalog.js';
import { buildPlan } from '../src/logic/schedule.js';

const fresh = async (users) => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key, created_at timestamptz not null default clock_timestamp());
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;`);
  for (const u of users) await db.query('insert into auth.users(id) values ($1)', [u]);
  for (const file of ['schema.sql', 'migrations/002_stufe2.sql', 'migrations/003_stufe3.sql', 'migrations/004_supplements.sql', 'migrations/005_konten.sql']) await db.exec(readFileSync(`supabase/${file}`, 'utf8'));
  return db;
};
const U = '00000000-0000-0000-0000-00000000000a';

test('Startdaten: vollständig, zweimal einspielbar, Fortschritt bleibt', async () => {
  const db = await fresh([U]);
  await db.exec(seedSql());
  await db.exec(`update sessions set status = 'done' where id = '2027-01-05-strength_a'; update settings set back_ok = true;`);
  await db.exec(seedSql());
  const sessions = (await db.query('select * from sessions')).rows;
  expect(sessions).toHaveLength(buildPlan().length);
  expect(sessions.find((s) => s.id === '2027-01-05-strength_a').status).toBe('done');
  expect((await db.query('select back_ok from settings')).rows).toEqual([{ back_ok: true }]);
  const rows = (await db.query('select * from exercises')).rows.map(fromDb);
  const press = rows.find((e) => e.id === 'leg_press');
  expect(press).toMatchObject(catalog.find((e) => e.id === 'leg_press'));
});
test('ohne Konto bricht das Einspielen ab', async () => {
  await expect((await fresh([])).exec(seedSql())).rejects.toThrow(/kein Konto/);
});
test('bei mehreren Konten bekommt nur das älteste den Plan', async () => {
  const db = await fresh([U, U.replace(/a$/, 'b')]);
  await db.exec(seedSql());
  expect((await db.query('select distinct user_id from sessions')).rows).toEqual([{ user_id: U }]);
});
test('Umwandlung hin und zurück', () => {
  const row = { id: 'x', sessionId: 's', weightKg: 12.5, backPain: true };
  expect(toDb(row)).toEqual({ id: 'x', session_id: 's', weight_kg: 12.5, back_pain: true });
  expect(fromDb(toDb(row))).toEqual(row);
});
test('Nährwerte aus der Datenbank sind Zahlen', () => expect(fromDb({ protein_g: '22.5', kcal: '120', kcal_target: null })).toEqual({ proteinG: 22.5, kcal: 120, kcalTarget: null }));
test('Zahlen aus der Datenbank sind Zahlen', () => expect(fromDb({ step_kg: '2.5', weight_kg: null })).toEqual({ stepKg: 2.5, weightKg: null }));
