import { applyEntries } from '../src/logic/spoken.js';
import { buildPlan } from '../src/logic/schedule.js';
import { sessionExercises } from '../src/logic/exercises.js';
import { catalog } from '../src/data/catalog.js';

const sessions = buildPlan().map((s) => ({ place: 'gym', items: null, status: 'planned', ...s }));
const A = '2027-01-05-strength_a';
const gates = { backOk: false };
const set = (weightKg = 40, reps = 10, seconds = null) => ({ weightKg, reps, seconds });
const lift = (exerciseId, name, n = 3) => ({ type: 'strength', exerciseId, name, sets: Array.from({ length: n }, () => set()) });
const curl = lift('leg_curl', 'Beinbeuger');
const apply = (entries, more) => applyEntries(entries, { date: '2027-01-05', now: new Date('2027-01-05T19:00:00Z'), sessions, sets: [], catalog, gates, ...more });
const old = (n) => ({ id: `${A}-leg_curl-work-${n}`, sessionId: A, exerciseId: 'leg_curl', exerciseName: 'x', setNo: n, kind: 'work', reps: 9, weightKg: 35 });

test('Sätze landen an der geplanten Einheit', () => {
  const r = apply([curl]);
  expect(r.sessions).toEqual([]);
  expect(r.sets).toHaveLength(3);
  expect(r.sets[0]).toMatchObject({ id: `${A}-leg_curl-work-1`, sessionId: A, exerciseId: 'leg_curl', setNo: 1, kind: 'work', weightKg: 40, reps: 10, backPain: false, doneAt: '2027-01-05T19:00:00.000Z' });
  expect(r.sets[0].exerciseName).toBe(catalog.find((e) => e.id === 'leg_curl').name);
});
test('vorhandene Sätze bleiben, neue zählen weiter', () =>
  expect(apply([curl], { sets: [old(1), old(2)] }).sets.map((s) => s.setNo)).toEqual([3, 4, 5]));
test('dieselbe Übung zweimal genannt zählt durch', () =>
  expect(apply([lift('leg_curl', 'x', 1), lift('leg_curl', 'x', 2)]).sets.map((s) => s.setNo)).toEqual([1, 2, 3]));
test('Übung außerhalb der Einheit kommt dazu, die geplanten bleiben', () => {
  const [s] = apply([lift('lat_pulldown', 'Latzug')]).sessions;
  const before = sessionExercises(sessions.find((x) => x.id === A), gates, catalog);
  expect(s.id).toBe(A);
  expect(s.items).toHaveLength(before.length + 1);
  expect(s.items.at(-1)).toEqual({ exerciseId: 'lat_pulldown', sets: 3 });
});
test('unbekannte Übung behält ihren Namen', () => {
  const r = apply([lift(null, 'Kettlebell Swing')]);
  expect(r.sets[0]).toMatchObject({ exerciseId: null, exerciseName: 'Kettlebell Swing' });
  expect(r.sessions[0].items.at(-1)).toEqual({ name: 'Kettlebell Swing', sets: 3 });
});
test('gesperrte Übung: Satz ja, Liste nein', () => {
  const r = apply([lift('leg_press', 'Beinpresse')]);
  expect(r.sets).toHaveLength(3);
  expect(r.sessions).toEqual([]);
});
test('kein Krafttag: freie Einheit, erledigt', () => {
  const r = apply([curl], { date: '2027-01-06', now: new Date('2027-01-06T19:00:00Z') });
  expect(r.sessions).toHaveLength(1);
  expect(r.sessions[0]).toMatchObject({ id: '2027-01-06-strength_free', date: '2027-01-06', kind: 'strength_free', label: 'Krafttraining frei', status: 'done', place: 'gym', items: [{ exerciseId: 'leg_curl', sets: 3 }] });
  expect(r.sets.every((s) => s.sessionId === '2027-01-06-strength_free')).toBe(true);
});
test('feste Einheit geht vor', () =>
  expect(apply([curl], { targetSessionId: '2027-01-07-strength_b' }).sets[0].sessionId).toBe('2027-01-07-strength_b'));
test('Nachtrag gilt nicht als jüngste Einheit', () =>
  expect(apply([curl], { now: new Date('2027-01-10T19:00:00Z') }).sets[0].doneAt).toBe('2027-01-05T12:00:00.000Z'));
test('Sauna und Sport sind Aktivitäten, keine Einheit', () => {
  const r = apply([{ type: 'sauna', rounds: 3, minutes: 12, tempC: 85 }, { type: 'sport', name: 'Tennis', minutes: 60, intensity: 'medium', hardMinutes: 15 }]);
  expect([r.sessions, r.sets]).toEqual([[], []]);
  expect(r.activities).toMatchObject([
    { date: '2027-01-05', kind: 'sauna', name: 'Sauna', rounds: 3, minutes: 12, tempC: 85, deleted: false },
    { date: '2027-01-05', kind: 'sport', name: 'Tennis', minutes: 60, intensity: 'medium', hardMinutes: 15, deleted: false }]);
  expect(r.activities[0].id).not.toBe(r.activities[1].id);
});
test('verschobene freie Einheit wird nicht überschrieben', () => {
  const moved = { id: '2027-01-06-strength_free', date: '2027-01-08', kind: 'strength_free', status: 'planned', items: [] };
  const r = apply([curl], { date: '2027-01-06', now: new Date('2027-01-06T19:00:00Z'), sessions: [...sessions, moved] });
  expect(r.sessions[0]).toMatchObject({ date: '2027-01-06', kind: 'strength_free' });
  expect(r.sessions[0].id).not.toBe(moved.id);
  expect(r.sets.every((s) => s.sessionId === r.sessions[0].id)).toBe(true);
});
test('nach einem gelöschten mittleren Satz wird nichts überschrieben', () =>
  expect(apply([lift('leg_curl', 'x', 1)], { sets: [old(1), old(3)] }).sets[0]).toMatchObject({ setNo: 4, deleted: false }));
