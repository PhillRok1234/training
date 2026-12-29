import { coreTimeline, intervalTimeline, easyTimeline, stretchTimeline, positionAt, cuesFrom } from '../src/logic/timeline.js';
import { catalog } from '../src/data/catalog.js';

const sum = (s) => s.reduce((a, x) => a + x.seconds, 0);
test('4 × 4 dauert 38 Min.', () => expect(sum(intervalTimeline(4))).toBe((8 + 16 + 9 + 5) * 60));
test('locker in Minuten', () => expect(sum(easyTimeline(40))).toBe(2400));
test('Dehnen ohne Wechsel 15 Min.', () => expect(sum(stretchTimeline().filter((s) => s.tone !== 'switch'))).toBe(900));
test('Wechsel je 5 Sek., nie am Ende', () => {
  const t = stretchTimeline();
  expect(t.filter((s) => s.tone === 'switch').every((s) => s.seconds === 5)).toBe(true);
  expect(t.at(-1).tone).not.toBe('switch');
});
test('Hüftbeuger 2 × 45 Sek. je Seite', () => {
  const h = stretchTimeline().filter((s) => s.exerciseId === 'hip_flexor' && s.tone !== 'switch');
  expect(h.map((s) => s.side + s.seconds)).toEqual(['links45', 'rechts45', 'links45', 'rechts45']);
});
test('alle Dehnübungen im Katalog', () => {
  const ids = catalog.map((e) => e.id);
  for (const s of stretchTimeline()) expect(ids).toContain(s.exerciseId);
});
test('nach langer Unterbrechung richtige Stelle', () =>
  expect(positionAt(intervalTimeline(4), 9 * 60e3)).toMatchObject({ index: 1, remainingMs: 180e3, done: false }));
test('nach dem Ende fertig', () => expect(positionAt(intervalTimeline(4), 99 * 60e3).done).toBe(true));
test('Tonmarken', () =>
  expect(cuesFrom([{ seconds: 10 }, { seconds: 10 }], 0).slice(0, 4)).toEqual([
    { inMs: 7000, type: 'short' }, { inMs: 8000, type: 'short' }, { inMs: 9000, type: 'short' }, { inMs: 10000, type: 'long' }]));
test('keine vergangenen Töne', () => expect(cuesFrom([{ seconds: 10 }, { seconds: 10 }], 8500)[0]).toEqual({ inMs: 500, type: 'short' }));
test('Wechsel nur mit langem Ton', () =>
  expect(cuesFrom([{ seconds: 5, tone: 'switch' }], 0)).toEqual([{ inMs: 5000, type: 'long' }]));

const holds = (level) => coreTimeline(level).filter((s) => s.tone === 'work');
test('Rückenblock Stufe 1: je Übung 12 Mal 10 Sek.', () => {
  expect(holds(1)).toHaveLength(36);
  expect(holds(1).every((s) => s.seconds === 10)).toBe(true);
});
test('Rückenblock Stufe 2: je Übung 18 Mal', () => expect(holds(2)).toHaveLength(54));
test('Rückenblock: Reihenfolge und Seitenwechsel', () => {
  expect([...new Set(holds(1).map((s) => s.exerciseId))]).toEqual(['curl_up', 'side_plank', 'bird_dog']);
  expect(holds(1).slice(0, 4).map((s) => s.side)).toEqual(['links', 'rechts', 'links', 'rechts']);
});
test('Rückenblock: dazwischen 3 Sek. lösen, Übungen im Katalog', () => {
  const t = coreTimeline(1);
  expect(t.filter((s) => s.tone === 'switch').every((s) => s.seconds === 3)).toBe(true);
  expect(t.at(-1).tone).toBe('work');
  const ids = catalog.map((x) => x.id);
  for (const s of t) expect(ids).toContain(s.exerciseId);
});
