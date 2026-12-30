// Schreibt private/seed.sql: Übungskatalog, Einheiten und leere Einstellungen für das älteste Konto. Weitere Konten legt die App selbst an.
import { mkdirSync, writeFileSync } from 'node:fs';
import { catalog } from '../src/data/catalog.js';
import { buildPlan } from '../src/logic/schedule.js';
import { toDb } from '../src/lib/rows.js';

const lit = (v) => {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return `'${String(v).replaceAll("'", "''")}'`;
};
const arr = (a) => `array[${a.map(lit).join(',')}]::text[]`;

export function seedSql() {
  const cols = Object.keys(toDb(catalog[0]));
  const all = ['id', 'name', 'kind', 'step_kg', 'per_side', 'per_hand', 'rest_s', 'cue', 'back_note', 'needs_back_ok', 'safe_id', 'alt_id', 'harder_id', 'images'];
  if (cols.some((c) => !all.includes(c))) throw new Error('Unbekannte Spalte im Katalog');
  const exercises = catalog.map((e) => {
    const row = toDb(e);
    return `(${all.map((c) => (c === 'images' ? arr(row[c]) : lit(row[c]))).join(', ')})`;
  });
  const sessions = buildPlan().map((s) =>
    `(${[lit(s.id), 'uid', lit(s.date), lit(s.kind), lit(s.label), s.slots ? `${lit(JSON.stringify(s.slots))}::jsonb` : 'null', lit(s.rounds), lit(s.minutes), lit(!!s.optional)].join(', ')})`);
  return `insert into exercises (${all.join(', ')}) values
${exercises.join(',\n')}
on conflict (id) do update set ${all.slice(1).map((c) => `${c} = excluded.${c}`).join(', ')};

do $seed$
declare uid uuid;
begin
  select id into uid from auth.users order by created_at limit 1;
  if uid is null then raise exception 'Es gibt noch kein Konto'; end if;
  insert into settings (id, user_id) values ('settings', uid) on conflict (user_id, id) do nothing;
  insert into sessions (id, user_id, date, kind, label, slots, rounds, minutes, optional) values
${sessions.join(',\n')}
  on conflict (user_id, id) do nothing;
end $seed$;
`;
}

if (process.argv[1]?.endsWith('seed.mjs')) {
  mkdirSync('private', { recursive: true });
  writeFileSync('private/seed.sql', seedSql());
  console.log('private/seed.sql geschrieben');
}
