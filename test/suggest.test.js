import { applySuggestion, suggest } from '../src/logic/suggest.js';
import { buildPlan } from '../src/logic/schedule.js';
import { sessionExercises } from '../src/logic/exercises.js';
import { targetFor } from '../src/logic/history.js';
import { catalog } from '../src/data/catalog.js';

const plan = buildPlan().map((s) => ({ place: 'gym', items: null, status: 'planned', ...s }));
const past = (today) => plan.map((s) => (s.date < today ? { ...s, status: 'done' } : s));
const run = (today, more) => suggest({ sessions: past(today), sets: [], activities: [], whoopDays: [], decisions: [], ...more }, today);
const sport = (date, over) => ({ id: 'a1', date, kind: 'sport', name: 'Tennis', minutes: 60, hardMinutes: 0, intensity: null, ...over });
const rec = (...list) => list.map(([date, recovery]) => ({ id: date, date, recovery }));
const find = (id) => plan.find((s) => s.id === id);

test('ohne Anlass kein Vorschlag', () => expect(run('2027-01-12')).toEqual([]));
test('10 harte Minuten ersetzen die nächsten Intervalle', () => {
  const [s, ...rest] = run('2027-01-13', { activities: [sport('2027-01-13', { hardMinutes: 10 })] }).filter((x) => x.change.status);
  expect(rest).toEqual([]);
  expect(s).toMatchObject({ sessionId: '2027-01-13-intervals', triggerId: 'a1', change: { status: 'skipped' } });
  expect(s.text).toBe('Tennis am Mi 13. Januar war 10 Minuten lang sehr anstrengend. Damit es nicht zu viel wird, kannst du die Intervalle am Mi 13. Januar weglassen.');
});
test('9 harte Minuten ersetzen keine Intervalle, aber ab 40 Minuten das lockere Cardio', () => {
  const r = run('2027-01-19', { activities: [sport('2027-01-19', { hardMinutes: 9, minutes: 40 })] });
  expect(r.map((s) => [s.sessionId, s.change.status])).toEqual([['2027-01-20-easy', 'skipped']]);
  expect(run('2027-01-19', { activities: [sport('2027-01-19', { hardMinutes: 9, minutes: 39 })] })).toEqual([]);
});
test('eine Aktivität ersetzt höchstens eine Einheit, auch nach Lassen', () => {
  const activities = [sport('2027-01-11', { hardMinutes: 20 })];
  const first = run('2027-01-11', { activities }).find((s) => s.change.status);
  const decisions = [{ id: first.id, choice: 'left', sessionId: first.sessionId, triggerId: 'a1' }];
  expect(run('2027-01-11', { activities, decisions }).filter((s) => s.change.status)).toEqual([]);
});
test('Aktivität von vor über einer Woche zählt nicht mehr', () =>
  expect(run('2027-01-20', { activities: [sport('2027-01-12', { hardMinutes: 20 })] })).toEqual([]));
test.each(['2027-01-18', '2027-01-19'])('anstrengend am %s: Beine einen Satz weniger bei Kraft A am 19.', (date) => {
  const r = run(date, { activities: [sport(date, { intensity: 'hard' })] });
  expect(r).toMatchObject([{ sessionId: '2027-01-19-strength_a', triggerId: 'a1', change: { adjust: 'legs' } }]);
});
test('Erholung unter 34: Intervalle locker, Kraft kürzer', () => {
  expect(run('2027-01-18', { whoopDays: rec(['2027-01-18', 33]) })).toMatchObject([{ sessionId: '2027-01-18-intervals', change: { kind: 'easy', minutes: 30 } }]);
  expect(run('2027-01-19', { whoopDays: rec(['2027-01-19', 33]) })).toMatchObject([{ sessionId: '2027-01-19-strength_a', change: { adjust: 'all' } }]);
  expect(run('2027-01-19', { whoopDays: rec(['2027-01-19', 34]) })).toEqual([]);
});
test('zwei Tage unter 34: Cardio fällt aus, Dehnen bleibt', () => {
  const r = run('2027-01-20', { whoopDays: rec(['2027-01-19', 20], ['2027-01-20', 30]) });
  expect(r).toMatchObject([{ sessionId: '2027-01-20-easy', change: { status: 'skipped' } }]);
  expect(r[0].text).toMatch(/den zweiten Tag in Folge schlecht erholt \(Whoop: gestern 20 %, heute 30 %\)/);
});
test('zwei Tage unter 34 an einem Krafttag: höchstens ein Vorschlag', () => {
  const r = run('2027-01-19', { whoopDays: rec(['2027-01-18', 20], ['2027-01-19', 30]), activities: [sport('2027-01-19', { intensity: 'hard' })] });
  expect(r).toHaveLength(1);
  expect(r[0].id).toMatch(/^rest:/);
});
test('ausgefallene Kraft geht auf den nächsten Tag ohne Krafttag davor oder danach', () => {
  const sessions = [{ ...find('2027-01-19-strength_a') }, { ...find('2027-01-23-strength_c') }];
  expect(run('2027-01-20', { sessions })).toMatchObject([{ sessionId: '2027-01-19-strength_a', change: { date: '2027-01-20' } }]);
  expect(run('2027-01-22', { sessions })).toMatchObject([{ change: { date: '2027-01-25' } }]);
});
test('kein Platz: auslassen', () => {
  const sessions = past('2027-01-20').map((s) => (s.id === '2027-01-19-strength_a' ? { ...s, status: 'planned' } : s));
  const [s] = run('2027-01-20', { sessions });
  expect(s.change).toEqual({ status: 'skipped' });
  expect(s.text).toMatch(/kein passender Tag frei/);
});
test('begonnen, erledigt oder länger her: kein Vorschlag', () => {
  const open = past('2027-01-20').map((s) => (s.id === '2027-01-19-strength_a' ? { ...s, status: 'planned' } : s));
  expect(run('2027-01-20', { sessions: open, sets: [{ sessionId: '2027-01-19-strength_a' }] })).toEqual([]);
  expect(run('2027-01-27', { sessions: open.map((s) => (s.date < '2027-01-27' && s.id !== '2027-01-19-strength_a' ? { ...s, status: 'done' } : s)) })).toEqual([]);
  const done = plan.map((s) => (s.date <= '2027-01-19' ? { ...s, status: 'done' } : s));
  expect(run('2027-01-19', { sessions: done, whoopDays: rec(['2027-01-19', 10]) })).toEqual([]);
});
test('nach der Entscheidung ist Ruhe', () => {
  const whoopDays = rec(['2027-01-19', 33]);
  const [s] = run('2027-01-19', { whoopDays });
  expect(run('2027-01-19', { whoopDays, decisions: [{ id: s.id, choice: 'left' }] })).toEqual([]);
});

const gates = { backOk: false };
const count = (s) => sessionExercises(s, gates, catalog).map((e) => [e.id, e.sets]);
test('Beine kürzer, Oberkörper bleibt, auch mit eigener Liste', () => {
  const a = find('2027-01-19-strength_a');
  const before = count(a);
  const after = count(applySuggestion({ change: { adjust: 'legs' } }, a));
  const legs = after.filter(([, n], i) => n === before[i][1] - 1).map(([id]) => id);
  expect(legs).toEqual(['split_squat', 'leg_curl']);
  const custom = { ...a, items: [{ exerciseId: 'leg_curl', sets: 3 }, { exerciseId: 'pushup', sets: 1 }] };
  expect(count(applySuggestion({ change: { adjust: 'legs' } }, custom))).toEqual([['leg_curl', 2], ['pushup', 1]]);
  expect(count(applySuggestion({ change: { adjust: 'all' } }, custom))).toEqual([['leg_curl', 2], ['pushup', 1]]);
});
test('an schlechten Tagen keine Steigerung', () => {
  const press = catalog.find((e) => e.id === 'chest_press');
  const sets = [1, 2, 3].map((n) => ({ sessionId: 'alt', exerciseId: press.id, setNo: n, kind: 'work', weightKg: 40, reps: 12, seconds: null, doneAt: '2027-01-14' }));
  expect(targetFor(press, sets, 'neu').weightKg).toBeGreaterThan(40);
  expect(targetFor(press, sets, 'neu', { hold: true })).toEqual({ weightKg: 40, reps: 12, seconds: null, reason: 'hold' });
  expect(targetFor(press, [], 'neu', { hold: true }).reason).toBe('test');
});
test('laufende Einheit bekommt keinen Vorschlag', () => {
  const whoopDays = rec(['2027-01-18', 20]);
  expect(run('2027-01-18', { whoopDays, running: ['2027-01-18-intervals'] })).toEqual([]);
});
test('Beine schon gekürzt, dann schlecht erholt: ganze Einheit kürzer, Beine nicht doppelt', () => {
  const items = [{ exerciseId: 'leg_curl', sets: 2 }, { exerciseId: 'chest_press', sets: 3 }];
  const sessions = past('2027-01-19').map((s) => (s.id === '2027-01-19-strength_a' ? { ...s, adjust: 'legs', items } : s));
  const [s] = run('2027-01-19', { sessions, whoopDays: rec(['2027-01-19', 15]) });
  expect(s.change).toEqual({ adjust: 'all' });
  expect(applySuggestion(s, { adjust: 'legs', items }).items.map((i) => i.sets)).toEqual([2, 2]);
});
test('von Hand nachgetragen: keine zweite Einheit wird ersetzt', () => {
  const activities = [{ ...sport('2027-01-11', { hardMinutes: 20, intensity: 'hard' }), id: 'own', whoopId: 'w1' }];
  const decisions = [{ id: 'swap:w1:2027-01-11-intervals', choice: 'taken' }, { id: 'legs:w1:2027-01-12-strength_a', choice: 'left' }];
  expect(run('2027-01-11', { activities, decisions })).toEqual([]);
});
test('Spaziergang ersetzt nichts', () => expect(run('2027-01-19', { activities: [sport('2027-01-19', { name: 'Spaziergang', minutes: 90 })] })).toEqual([]));

test('die Knöpfe sagen, was passiert', () => {
  const labels = (list) => list.map((s) => [s.yes, s.no]);
  const open = past('2027-01-20').map((s) => (s.id === '2027-01-19-strength_a' ? { ...s, status: 'planned' } : s));
  expect(labels(run('2027-01-18', { activities: [sport('2027-01-18', { hardMinutes: 10 })] }))).toEqual([['Weglassen', 'Trotzdem machen'], ['Kürzer machen', 'Nichts ändern']]);
  expect(labels(run('2027-01-18', { whoopDays: rec(['2027-01-18', 33]) }))).toEqual([['Locker machen', 'Nichts ändern']]);
  expect(labels(run('2027-01-19', { whoopDays: rec(['2027-01-19', 33]) }))).toEqual([['Kürzer machen', 'Nichts ändern']]);
  expect(labels(run('2027-01-20', { whoopDays: rec(['2027-01-19', 20], ['2027-01-20', 30]) }))).toEqual([['Weglassen', 'Trotzdem machen']]);
  expect(labels(run('2027-01-20', { sessions: [find('2027-01-19-strength_a')] }))).toEqual([['Verschieben', 'Nichts ändern']]);
  expect(labels(run('2027-01-20', { sessions: open }))).toEqual([['Weglassen', 'Nichts ändern']]);
});
