import { resolveExercise, resolveSession } from '../src/logic/exercises.js';
import { catalog } from '../src/data/catalog.js';
import { SLOTS } from '../src/logic/schedule.js';

const press = { gym: 'leg_press', home: 'split_squat_db' };
test('gesperrt bis zur Freigabe', () => expect(resolveExercise(press, 'gym', { backOk: false }, catalog).id).toBe('split_squat'));
test('frei nach Freigabe', () => expect(resolveExercise(press, 'gym', { backOk: true }, catalog).id).toBe('leg_press'));
test('zu Hause andere Übung', () => expect(resolveExercise(press, 'home', { backOk: true }, catalog).id).toBe('split_squat_db'));
test('nie doppelt', () => {
  const slots = [{ gym: 'hip_thrust', home: 'glute_bridge' }, { gym: 'glute_bridge', home: 'glute_bridge' }];
  expect(resolveSession(slots, 'gym', { backOk: false }, catalog).map((e) => e.id)).toEqual(['glute_bridge', 'glute_bridge_single']);
});
test.each(Object.keys(SLOTS))('%s: überall 7 verschiedene Übungen, gesperrt nichts Riskantes', (kind) => {
  for (const place of ['gym', 'home']) for (const backOk of [true, false]) {
    const list = resolveSession(SLOTS[kind], place, { backOk }, catalog);
    expect(new Set(list.map((e) => e.id)).size).toBe(7);
    if (!backOk) expect(list.some((e) => e.needsBackOk)).toBe(false);
  }
});
test('alle Verweise im Katalog gibt es', () => {
  const ids = new Set(catalog.map((e) => e.id));
  for (const e of catalog) for (const k of ['safeId', 'altId', 'harderId']) if (e[k]) expect(ids.has(e[k])).toBe(true);
  for (const e of catalog) if (e.needsBackOk) expect(e.safeId).toBeTruthy();
});
