import { buildPlan } from '../src/logic/schedule.js';
import { history, mondayOf, weekStats } from '../src/logic/week.js';

const plan = (done = []) => buildPlan().map((s) => ({ ...s, status: done.includes(s.id) ? 'done' : 'planned' }));
const settings = { weightKg: 80, heightCm: 180, birthYear: 1987, sex: 'm' };
const stats = (more, date = '2027-01-13') => weekStats({ sessions: plan(), activities: [], meals: [], settings, ...more }, date);
const tennis = { date: '2027-01-12', kind: 'sport', name: 'Tennis', minutes: 60, hardMinutes: 15 };
const meal = (date, proteinG) => ({ date, proteinG, kcal: 1, carbsG: 1, fatG: 1 });

test('Woche beginnt am Montag', () => {
  expect(mondayOf('2027-01-17')).toBe('2027-01-11');
  expect(mondayOf('2027-01-11')).toBe('2027-01-11');
});
test('Ziele aus dem Plan', () => {
  const s = stats();
  expect(s.strength).toEqual({ done: 0, target: 3 });
  expect(s.hardMinutes).toEqual({ done: 0, target: 32 });
  expect(s.easyMinutes).toEqual({ done: 0, target: 44 });
});
test('4 × 4 erledigt', () => {
  const s = stats({ sessions: plan(['2027-01-11-intervals']) });
  expect(s.hardMinutes.done).toBe(16);
  expect(s.easyMinutes.done).toBe(22);
});
test('Tennis zählt anteilig', () => {
  const s = stats({ activities: [tennis] });
  expect([s.hardMinutes.done, s.easyMinutes.done, s.sport]).toEqual([15, 45, { done: 1, target: null }]);
});
test('Sauna zählt nur als Sauna', () => {
  const s = stats({ activities: [{ date: '2027-01-12', kind: 'sauna', minutes: 12, rounds: 3 }] });
  expect(s).toEqual({ ...stats(), sauna: { done: 1, target: null } });
});
test('Gelöschtes und andere Wochen zählen nicht', () =>
  expect(stats({ activities: [{ ...tennis, deleted: true }, { ...tennis, date: '2027-01-18' }] })).toEqual(stats()));
test('optionales Dehnen zählt im Ist, nicht im Ziel', () => {
  const s = stats({ sessions: plan(['2027-01-10-stretch']) }, '2027-01-06');
  expect(s.stretch).toEqual({ done: 1, target: 3 });
});
test('freie Krafteinheit zählt im Ist, nicht im Ziel', () => {
  const free = { id: 'f', date: '2027-01-13', kind: 'strength_free', status: 'done' };
  expect(stats({ sessions: [...plan(), free] }).strength).toEqual({ done: 1, target: 3 });
});
test('Eiweißtag ab 90 Prozent', () => {
  expect(stats({ meals: [meal('2027-01-11', 116), meal('2027-01-12', 115)] }).proteinDays).toEqual({ done: 1, target: 7 });
  expect(stats({ settings: {} }).proteinDays).toEqual({ done: 0, target: null });
});
test('Verlauf: vier Wochen, nur Pflichteinheiten', () => {
  const free = { id: 'f', date: '2027-01-06', kind: 'strength_free', status: 'done' };
  const h = history({ sessions: [...plan(['2027-01-05-strength_a', '2027-01-10-stretch']), free], meals: [meal('2027-01-05', 200)], settings });
  expect(h.map((w) => w.monday)).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
  const due = plan().filter((s) => s.date <= '2027-01-10' && !s.optional).length;
  expect(h[0]).toEqual({ monday: '2027-01-04', sunday: '2027-01-10', done: 1, planned: due, proteinDays: 1 });
});
