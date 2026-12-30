import { allActivities, kcalBonus, plannedKcal } from '../src/logic/activity.js';
import { targets } from '../src/logic/nutrition.js';

const D = '2027-01-12';
const own = (over) => ({ id: 'own', date: D, kind: 'sport', name: 'Tennis', minutes: 60, intensity: 'medium', hardMinutes: null, kcal: null, deleted: false, ...over });
const whoop = (sport, over) => ({ id: `w-${sport}`, date: D, sport, minutes: 60, hardMinutes: 15, kcal: 600, ...over });
const session = (kind, over) => ({ id: `${D}-${kind}`, date: D, kind, status: 'planned', rounds: 4, minutes: 40, ...over });
const all = (over) => allActivities({ activities: [], whoopWorkouts: [], sessions: [], decisions: [], ...over });

test('Whoop-Tennis wird zur Aktivität', () =>
  expect(all({ whoopWorkouts: [whoop('tennis')] })).toEqual([{ id: 'w-tennis', date: D, kind: 'sport', name: 'Tennis', minutes: 60, hardMinutes: 15, intensity: null, kcal: 600, source: 'whoop' }]));
test('selbst eingetragen und aus Whoop: einmal, Whoop füllt Lücken', () => {
  const [a, ...rest] = all({ activities: [own({ name: 'tennis ' })], whoopWorkouts: [whoop('tennis', { minutes: 70 })] });
  expect(rest).toEqual([]);
  expect(a).toMatchObject({ id: 'own', minutes: 60, hardMinutes: 15, kcal: 600, intensity: 'medium', source: 'own' });
});
test('eigene Werte gehen vor', () =>
  expect(all({ activities: [own({ hardMinutes: 5, kcal: 500 })], whoopWorkouts: [whoop('tennis')] })[0]).toMatchObject({ hardMinutes: 5, kcal: 500 }));
test('zwei Mal Tennis bleiben zwei', () =>
  expect(all({ activities: [own({})], whoopWorkouts: [whoop('tennis'), whoop('tennis', { id: 'w2' })] })).toHaveLength(2));
test('sehr verschiedene Dauer ist nicht dasselbe', () =>
  expect(all({ activities: [own({ minutes: 20 })], whoopWorkouts: [whoop('tennis')] })).toHaveLength(2));
test.each([['weightlifting', 'strength_a'], ['Functional Fitness', 'strength_free'], ['elliptical', 'intervals'], ['elliptical', 'easy'], ['yoga', 'stretch']])('%s am Tag mit %s ist die eigene Einheit', (sport, kind) => {
  expect(all({ whoopWorkouts: [whoop(sport)], sessions: [session(kind)] })).toEqual([]);
  expect(all({ whoopWorkouts: [whoop(sport)], sessions: [session(kind, { status: 'skipped' })] })).toHaveLength(1);
});
test.each(['walking', 'dog-walking', 'commuting', 'activity'])('%s zählt nie', (sport) => expect(all({ whoopWorkouts: [whoop(sport)] })).toEqual([]));
test('Sauna aus Whoop nur ohne eigene', () => {
  expect(all({ whoopWorkouts: [whoop('sauna')] })[0]).toMatchObject({ kind: 'sauna', name: 'Sauna' });
  expect(all({ whoopWorkouts: [whoop('sauna')], activities: [own({ kind: 'sauna', name: 'Sauna' })] })).toHaveLength(1);
});
test('Gelöschtes und Ausgeblendetes fehlt', () =>
  expect(all({ activities: [own({ deleted: true })], whoopWorkouts: [whoop('padel')], decisions: [{ id: 'hide:w-padel', choice: 'left' }] })).toEqual([]));
test('unbekannte Sportart behält ihren Namen', () => expect(all({ whoopWorkouts: [whoop('ice-skating')] })[0].name).toBe('Ice skating'));

const bonus = (activities, more) => kcalBonus({ activities, sessions: [], decisions: [], settings: { weightKg: 80 }, ...more }, D);
test('Tennis 600 kcal gibt 400 dazu', () => expect(bonus([own({ kcal: 600 })])).toBe(400));
test('Sauna und fehlende Kalorien geben nichts', () => expect(bonus([own({ kind: 'sauna', kcal: 300 }), own({})])).toBe(0));
test('anderer Tag zählt nicht', () => expect(bonus([own({ kcal: 600, date: '2027-01-11' })])).toBe(0));
test('geplante Intervalle dauern 38 Minuten', () => expect(plannedKcal(session('intervals'), 80)).toBe(304));
test('ersetzt es Intervalle, zählt nur die Differenz', () => {
  const s = session('intervals', { status: 'skipped' });
  const decisions = [{ id: `swap:own:${s.id}`, choice: 'taken', triggerId: 'own', sessionId: s.id }];
  expect(bonus([own({ kcal: 600 })], { sessions: [s], decisions })).toBe(200);
  expect(bonus([own({ kcal: 200 })], { sessions: [s], decisions })).toBe(0);
  expect(bonus([own({ kcal: 600 })], { sessions: [{ ...s, status: 'planned' }], decisions })).toBe(400);
});
test('Zuschlag ändert Kalorien und Kohlenhydrate, nicht Eiweiß und Fett', () => {
  const body = { weightKg: 80, heightCm: 180, birthYear: 1987, sex: 'm' };
  const [a, b] = [targets(body, 2027), targets(body, 2027, 400)];
  expect([b.kcal - a.kcal, b.carbsG - a.carbsG, b.proteinG - a.proteinG, b.fatG - a.fatG]).toEqual([400, 100, 0, 0]);
});
test('Entscheidung zur Whoop-Fassung gilt nach dem Eintragen von Hand weiter', () => {
  const s = session('intervals', { status: 'skipped' });
  const decisions = [{ id: `swap:w-tennis:${s.id}`, choice: 'taken', triggerId: 'w-tennis', sessionId: s.id }];
  const activities = all({ activities: [own({})], whoopWorkouts: [whoop('tennis')] });
  expect(bonus(activities, { sessions: [s], decisions })).toBe(200);
});
test('gekürzte Beine mindern den Zuschlag nicht', () => {
  const s = session('strength_a', { status: 'skipped' });
  expect(bonus([own({ kcal: 600 })], { sessions: [s], decisions: [{ id: `legs:own:${s.id}`, choice: 'taken', triggerId: 'own', sessionId: s.id }] })).toBe(400);
});
test.each(['Spazierengehen', 'Spaziergang', 'Gassi gehen', 'langer Spaziergang', 'Gehen'])('%s zählt nicht für Kalorien', (name) => expect(bonus([own({ name, kcal: 300 })])).toBe(0));
test.each([['Tennis Doppel', 'tennis'], ['Tennis mit Alex', 'tennis'], ['Joggen', 'running'], ['Fahrrad', 'cycling'], ['Wandern', 'Hiking/Rucking']])('%s ist dasselbe wie %s aus Whoop', (name, sport) =>
  expect(all({ activities: [own({ name })], whoopWorkouts: [whoop(sport)] })).toHaveLength(1));
test('Tischtennis ist nicht Tennis', () => expect(all({ activities: [own({ name: 'Tischtennis' })], whoopWorkouts: [whoop('tennis')] })).toHaveLength(2));
test('Ausblenden zurückgenommen: wieder da', () => expect(all({ whoopWorkouts: [whoop('padel')], decisions: [{ id: 'hide:w-padel', choice: 'taken' }] })).toHaveLength(1));
