import { createRemote } from '../src/lib/remote.js';

const client = (result) => ({ from: vi.fn(() => ({ upsert: vi.fn(async () => result), select: () => ({ order: () => ({ range: async (a, b) => ({ data: Array.from({ length: a ? 5 : b - a + 1 }, (_, i) => ({ id: String(a + i), weight_kg: '2.5' })), error: null }) }) }) })) });

test('schreibt in Datenbank-Schreibweise', async () => {
  const c = client({ error: null });
  await createRemote(c).upsert('supplementLog', { id: 'x', backPain: true });
  expect(c.from).toHaveBeenCalledWith('supplement_log');
  expect(c.from.mock.results[0].value.upsert).toHaveBeenCalledWith({ id: 'x', back_pain: true });
});
test.each([[400, true], [409, true], [401, false], [0, false], [429, false], [503, false]])('Fehler %i: abgelehnt = %s', async (status, rejected) => {
  const e = await createRemote(client({ error: { message: 'x' }, status })).upsert('sets', { id: 'x' }).catch((x) => x);
  expect(!!e.rejected).toBe(rejected);
});
test('liest auch mehr als 1000 Zeilen', async () => {
  const rows = await createRemote(client()).fetchAll('sets');
  expect(rows).toHaveLength(1005);
  expect(rows[0].weightKg).toBe(2.5);
});
test.each([['whoopDays', 'whoop_days'], ['whoopWorkouts', 'whoop_workouts'], ['decisions', 'decisions']])('%s heißt in der Datenbank %s', async (table, name) => {
  const c = client();
  await createRemote(c).fetchAll(table);
  expect(c.from).toHaveBeenCalledWith(name);
});
