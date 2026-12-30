import { buildPlan, isStrength, moveSession, startPlan } from '../src/logic/schedule.js';

const plan = buildPlan();
const on = (d) => plan.filter((s) => s.date === d).map((s) => s.kind);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

test('Start', () => expect(on('2027-01-04')).toEqual(['intervals', 'core', 'stretch']));
test('Woche 1 Freitag locker', () => expect(on('2027-01-08')).toEqual(['easy', 'core', 'stretch']));
test('erste Intervalle nur 3 Runden', () => {
  const iv = plan.filter((s) => s.kind === 'intervals');
  expect(iv[0].rounds).toBe(3);
  expect(iv.slice(1).every((s) => s.rounds === 4)).toBe(true);
});
test('zweite Woche mit verschobenen Tagen', () => {
  expect(on('2027-01-13')).toEqual(['intervals', 'core', 'stretch']);
  expect(on('2027-01-14')).toEqual([]);
  expect(on('2027-01-15')).toEqual(['strength_b', 'stretch']);
  expect(on('2027-01-16')).toEqual([]);
  expect(on('2027-01-17')).toEqual(['strength_c', 'stretch']);
});
test('letzte Woche', () => {
  expect(on('2027-01-28')).toEqual(['strength_b']);
  expect(on('2027-01-29')).toEqual(['intervals', 'core', 'stretch']);
  expect(on('2027-01-30')).toEqual([]);
});
test('nie zwei Krafttage hintereinander', () => {
  const days = plan.filter((s) => s.kind.startsWith('strength')).map((s) => s.date).sort();
  expect(days).toHaveLength(11);
  for (let i = 1; i < days.length; i++) expect(gap(days[i - 1], days[i])).toBeGreaterThanOrEqual(2);
});
test('ids eindeutig', () => expect(new Set(plan.map((s) => s.id)).size).toBe(plan.length));
test('Verschieben warnt und behält die id', () => {
  const r = moveSession(plan, '2027-01-05-strength_a', '2027-01-06');
  expect(r.warning).toBe('back_to_back');
  expect(r.sessions.find((s) => s.id === '2027-01-05-strength_a').date).toBe('2027-01-06');
});
test('Verschieben ohne Konflikt', () => expect(moveSession(plan, '2027-01-04-intervals', '2027-01-06').warning).toBe(null));

test('Rückenblock genau an Dehntagen ohne Kraft', () => {
  const days = [...new Set(plan.map((s) => s.date))];
  for (const d of days) expect(on(d).includes('core'), d).toBe(on(d).includes('stretch') && !on(d).some(isStrength));
});
test('Rückenblock wird ab 18.01. länger', () => {
  expect(plan.find((s) => s.id === '2027-01-15-core')).toBeUndefined();
  expect(plan.find((s) => s.id === '2027-01-13-core').rounds).toBe(1);
  expect(plan.find((s) => s.id === '2027-01-18-core').rounds).toBe(2);
});

const starts = (today) => startPlan(today);
test('Startplan für ein neues Konto: vier Wochen ohne persönliche Ausnahmen und ohne Rückenblock', () => {
  const p = starts('2026-12-31');
  const kinds = (d) => p.filter((s) => s.date === d).map((s) => s.kind);
  expect([p[0].date, p.at(-1).date]).toEqual(['2027-01-04', '2027-01-31']);
  expect([kinds('2027-01-08'), kinds('2027-01-14'), kinds('2027-01-16')]).toEqual([['intervals', 'stretch'], ['strength_b'], ['strength_c']]);
  expect(p.some((s) => s.kind === 'core')).toBe(false);
  expect(p.filter((s) => s.kind === 'intervals').map((s) => s.rounds).slice(0, 2)).toEqual([3, 4]);
  expect(p[0]).toMatchObject({ place: 'gym', status: 'planned', items: null });
});
test('Startplan mitten in der Woche beginnt heute, nicht in der Vergangenheit', () => {
  const p = starts('2027-01-14');
  expect([p[0].date, p[0].kind, p.at(-1).date]).toEqual(['2027-01-14', 'strength_b', '2027-02-07']);
  expect(p.find((s) => s.kind === 'intervals').rounds).toBe(3);
});
