import { historyFor, targetFor } from '../src/logic/history.js';

const press = { id: 'chest_press', kind: 'weight', stepKg: 2.5 };
const set = (sessionId, setNo, over) => ({ id: `${sessionId}-${setNo}-${over?.kind ?? 'work'}`, sessionId, exerciseId: 'chest_press', setNo, kind: 'work', weightKg: 40, reps: 12, seconds: null, reserve: null, backPain: false, doneAt: `2027-01-${sessionId}T10:0${setNo}:00Z`, ...over });

test('neueste Einheit zuerst, Aufwärmen zählt nicht', () => {
  const h = historyFor(press, [set('07', 1), set('12', 1, { weightKg: 42.5 }), set('12', 2, { kind: 'warmup', weightKg: 20 })], 'jetzt');
  expect(h.map((x) => [x.weightKg, x.sets.length])).toEqual([[42.5, 1], [40, 1]]);
});
test('laufende Einheit zählt nicht als Verlauf', () => expect(historyFor(press, [set('12', 1)], '12')).toEqual([]));
test('Test in dieser Einheit ergibt das Arbeitsgewicht', () =>
  expect(targetFor(press, [set('12', 1, { kind: 'test', reps: 8, reserve: 2 })], '12')).toMatchObject({ weightKg: 35, reason: 'tested' }));
test('nur ein Test beim letzten Mal ergibt auch das Arbeitsgewicht', () =>
  expect(targetFor(press, [set('07', 1, { kind: 'test', reps: 8, reserve: 2 })], '12')).toMatchObject({ weightKg: 35 }));
test('Gewicht im Lauf der Einheit gesenkt: das letzte zählt', () =>
  expect(targetFor(press, [set('07', 1), set('07', 2), set('07', 3, { weightKg: 35 })], '12').weightKg).toBe(35));
test('Rücken gemeldet, ohne einen Satz: gleiches Gewicht, keine Steigerung', () =>
  expect(targetFor(press, [set('07', 1, { reps: null, backPain: true })], '12')).toMatchObject({ weightKg: 40, reason: 'pain' }));
test('Rücken gemeldet, Übung ohne Gewicht', () =>
  expect(targetFor({ id: 'chest_press', kind: 'reps' }, [set('07', 1, { reps: null, weightKg: null, backPain: true })], '12')).toMatchObject({ reps: 10, reason: 'pain' }));
