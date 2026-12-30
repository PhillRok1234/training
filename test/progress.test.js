import { exerciseProgress, weekRows } from '../src/logic/progress.js';
import { nextWeek, buildPlan } from '../src/logic/schedule.js';
import { catalog } from '../src/data/catalog.js';

const set = (over) => ({ exerciseId: 'leg_curl', exerciseName: 'Beinbeuger', kind: 'work', weightKg: 35, reps: 10, seconds: null, reserve: null, doneAt: '2027-01-05T10:00:00Z', ...over });
const one = (...sets) => exerciseProgress(sets, catalog)[0];

test('nur der Test: 40 kg × 8 mit 2 Reserve sind 53', () =>
  expect(one(set({ kind: 'test', weightKg: 40, reps: 8, reserve: 2 })).points).toEqual([{ date: '2027-01-05', value: 53, best: '40 kg × 8' }]));
test('Arbeitssätze gehen vor, der beste zählt, ein Punkt je Tag', () => {
  const p = one(set({ kind: 'test', weightKg: 40, reps: 8, reserve: 2 }), set(), set({ reps: 12 }), set({ kind: 'warmup', weightKg: 90 }), set({ weightKg: 40, doneAt: '2027-01-09T10:00:00Z' }));
  expect(p.unit).toBe('kg');
  expect(p.points).toEqual([{ date: '2027-01-05', value: 51, best: '35 kg × 12' }, { date: '2027-01-09', value: 56, best: '40 kg × 10' }]);
});
test('ohne Gewicht zählen Wiederholungen, beim Halten Sekunden', () => {
  expect(one(set({ exerciseId: 'pushup', weightKg: null, reps: 14 }))).toMatchObject({ unit: 'Wdh.', points: [{ value: 14 }] });
  expect(one(set({ exerciseId: 'side_plank', weightKg: null, reps: null, seconds: 30 }))).toMatchObject({ unit: 'Sek.', points: [{ value: 30 }] });
});
test('abgebrochene Sätze und unbekannte Übungen ohne Messung fehlen', () => expect(exerciseProgress([set({ reps: null, backPain: true })], catalog)).toEqual([]));

const stored = buildPlan().filter((s) => s.kind !== 'core').map((s) => ({ ...s, status: 'planned' }));
test('nächste Woche beginnt nach dem Plan, dann die übernächste', () => {
  const a = nextWeek(stored, '2027-01-29');
  expect([a[0].date, a.at(-1).date]).toEqual(['2027-02-01', '2027-02-07']);
  expect(a.filter((s) => s.kind.startsWith('strength'))).toHaveLength(3);
  expect(a.some((s) => s.kind === 'core')).toBe(false);
  expect(a.find((s) => s.kind === 'intervals')).toMatchObject({ rounds: 4, status: 'planned', place: 'gym', items: null });
  expect(nextWeek([...stored, ...a], '2027-02-03')[0].date).toBe('2027-02-08');
});
test('nur in der letzten geplanten Woche oder danach', () => {
  expect(nextWeek(stored, '2027-01-24')).toBeNull();
  expect(nextWeek(stored, '2027-01-25')).not.toBeNull();
});
test('verschobene Einheit überspringt keine Woche', () => {
  const moved = stored.map((s) => (s.id === '2027-01-28-strength_b' ? { ...s, date: '2027-02-01' } : s));
  expect(nextWeek(moved, '2027-01-29')[0].id).toBe('2027-02-01-intervals');
});
test('nach einer Pause geht es ab heute weiter, nicht in der Vergangenheit', () =>
  expect(nextWeek(stored, '2027-02-17').map((s) => s.date)[0]).toBe('2027-02-17'));
test('mit Rückenblock im Bestand kommt er wieder mit', () =>
  expect(nextWeek([...stored, { id: '2027-01-27-core', date: '2027-01-27', kind: 'core' }], '2027-01-29').filter((s) => s.kind === 'core').length).toBeGreaterThan(0));
test('Trainingstage und Dehnen je Woche', () => {
  const sessions = stored.map((s) => (['2027-01-05-strength_a', '2027-01-04-intervals', '2027-01-04-stretch'].includes(s.id) ? { ...s, status: 'done' } : s));
  const activities = [{ date: '2027-01-05', kind: 'sport' }, { date: '2027-01-06', kind: 'sport' }, { date: '2027-01-07', kind: 'sauna' }];
  expect(weekRows({ sessions, activities, meals: [], settings: {} }, '2027-01-12')).toEqual([
    { monday: '2027-01-11', days: 0, stretch: 0, protein: 0 }, { monday: '2027-01-04', days: 3, stretch: 1, protein: 0 }]);
});
