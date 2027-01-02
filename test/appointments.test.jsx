import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ticks } from '../src/logic/appointments.js';
import { kcalBonus } from '../src/logic/activity.js';
import { compareWeek } from '../src/logic/compare.js';
import { isStrength, nextWeek, startPlan, weekFor } from '../src/logic/schedule.js';
import { suggest } from '../src/logic/suggest.js';
import { weekRows } from '../src/logic/progress.js';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const tennis = { weekday: 2, name: 'Tennis', optional: false };
const course = { weekday: 4, name: 'Kurs', optional: false };
const maybe = { weekday: 6, name: 'Kurs', optional: true };
const kinds = (fixed) => Object.fromEntries(Object.entries(weekFor(fixed)).map(([d, l]) => [d, l.map((u) => u.kind)]));

describe('Wochenplan um feste Termine', () => {
  test('zweimal Kraft mit Abstand, keine Intervalle zusätzlich, dreimal Dehnen', () => {
    const w = kinds([tennis, course, maybe]);
    expect([w[1], w[2][0], w[4][0], w[5], w[6][0]]).toEqual([['strength_a'], 'sport', 'sport', ['strength_b'], 'sport']);
    const all = Object.values(w).flat();
    expect(all.filter((k) => k === 'stretch')).toHaveLength(3);
    expect(all).not.toContain('intervals');
  });
  test('ein fester Termin: einmal Intervalle und einmal locker bleiben', () => {
    const all = Object.values(kinds([tennis])).flat();
    expect(['strength_a', 'strength_b', 'intervals', 'easy'].map((k) => all.filter((x) => x === k).length)).toEqual([1, 1, 1, 1]);
  });
  test('jede Lage: nie Kraft am Termin, nie zwei Krafttage hintereinander', () => {
    for (let mask = 1; mask < 128; mask++) {
      const fixed = [0, 1, 2, 3, 4, 5, 6].filter((d) => mask & (1 << d)).map((weekday) => ({ weekday, name: 'Kurs', optional: false }));
      const w = kinds(fixed);
      const days = Object.keys(w).filter((d) => w[d].some(isStrength)).map(Number);
      expect(days.some((d) => fixed.some((f) => f.weekday === d))).toBe(false);
      expect(days.some((d) => days.includes((d + 1) % 7))).toBe(false);
      if (fixed.length < 7) expect(days.length).toBeGreaterThan(0);
    }
  });
  test('Startplan und Folgewoche behalten die Termine', () => {
    const plan = startPlan('2026-12-31', [tennis, maybe]);
    const first = plan.find((s) => s.kind === 'sport');
    expect(first).toMatchObject({ id: '2027-01-05-sport', label: 'Tennis', status: 'planned' });
    expect(plan.find((s) => s.id === '2027-01-09-sport').optional).toBe(true);
    const more = nextWeek(plan, '2027-01-26');
    const shape = (list, from, to) => list.filter((s) => s.date >= from && s.date <= to).map((s) => [s.id.slice(11), s.label, !!s.optional]);
    expect(shape(more, '2027-02-01', '2027-02-07')).toEqual(shape(plan, '2027-01-25', '2027-01-31'));
  });
});

const sport = { id: '2027-01-05-sport', date: '2027-01-05', kind: 'sport', label: 'Tennis', status: 'planned' };
const kraft = { id: '2027-01-05-strength_a', date: '2027-01-05', kind: 'strength_a', label: 'Kraft A', status: 'planned' };
const w = (over) => ({ id: 'w1', date: '2027-01-05', sport: 'tennis', minutes: 60, hardMinutes: 15, kcal: 600, endAt: '2027-01-05T19:00:00Z', ...over });
const run = (over) => ticks({ sessions: [sport], sets: [], activities: [], whoopWorkouts: [], decisions: [], running: [], ...over }).map((t) => t.session.id);

describe('Abhaken', () => {
  test('Tennis aus Whoop oder von Hand hakt den Termin ab', () => {
    expect(run({ whoopWorkouts: [w()] })).toEqual([sport.id]);
    expect(run({ activities: [{ id: 'a', date: sport.date, kind: 'sport', name: 'Tennis Doppel', minutes: 60 }] })).toEqual([sport.id]);
  });
  test('anderer Sport, anderer Tag, Gehen oder nur kurz zählt nicht', () => {
    for (const over of [{ sport: 'running' }, { date: '2027-01-06' }, { sport: 'walking' }, { minutes: 10 }]) expect(run({ whoopWorkouts: [w(over)] })).toEqual([]);
  });
  test('ein Kurs kann in Whoop verschieden heißen', () => {
    const sessions = [{ ...sport, label: 'Kurs' }];
    for (const name of ['hiit', 'functional-fitness', 'spin']) expect(run({ sessions, whoopWorkouts: [w({ sport: name })] })).toEqual([sport.id]);
    expect(run({ sessions, whoopWorkouts: [w({ sport: 'sauna' })] })).toEqual([]);
  });
  test('Krafttraining aus Whoop hakt Kraft ab, aber nicht, wenn sie begonnen ist', () => {
    const whoopWorkouts = [w({ sport: 'weightlifting' })];
    expect(run({ sessions: [kraft], whoopWorkouts })).toEqual([kraft.id]);
    expect(run({ sessions: [kraft], whoopWorkouts, sets: [{ sessionId: kraft.id }] })).toEqual([]);
    expect(run({ sessions: [kraft], whoopWorkouts, running: [kraft.id] })).toEqual([]);
  });
  test('in der App: wird abgehakt, und nach „Wieder öffnen“ nicht noch einmal', async () => {
    const { store } = open('#/tag/2027-01-05', { store: makeStore({ sessions: [sport], whoopWorkouts: [w()] }) });
    const status = () => store.get('sessions')[0].status;
    expect(status()).toBe('done');
    expect(store.get('sessions')[0].finishedAt).toBe('2027-01-05T19:00:00Z');
    await userEvent.click(screen.getByRole('button', { name: 'Wieder öffnen' }));
    expect(status()).toBe('planned');
  });
});

describe('Anzeige und Zählung', () => {
  test('Termin hat keinen Start, lässt sich aber abhaken und verschieben', () => {
    open('#/tag/2027-01-05', { store: makeStore({ sessions: [sport] }) });
    expect(document.querySelector('a[href^="#/einheit/"]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Als erledigt markieren' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Verschieben' })).toBeTruthy();
  });
  test('Startseite ohne Startknopf, direkte Adresse führt zum Tag', () => {
    open('#/', { store: makeStore({ sessions: [sport] }) });
    expect(screen.getByRole('link', { name: 'Tennis' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Tennis starten' })).toBeNull();
    cleanup();
    open(`#/einheit/${sport.id}`, { store: makeStore({ sessions: [sport] }) });
    expect(screen.getByRole('button', { name: 'Als erledigt markieren' })).toBeTruthy();
  });
  test('zählt im Vergleich als Einheit, harte Minuten nur einmal', () => {
    const activities = [{ id: 'w1', date: sport.date, kind: 'sport', name: 'Tennis', minutes: 60, hardMinutes: 15 }];
    expect(compareWeek({ sessions: [{ ...sport, status: 'done' }], activities, meals: [], settings: {} }, '2027-01-04')).toMatchObject({ units: 1, unitsTarget: 1, hardMinutes: 15 });
  });
  test('von Hand abgehakter Termin zählt als Trainingstag', () =>
    expect(weekRows({ sessions: [{ ...sport, status: 'done' }], activities: [], meals: [], settings: {} }, '2027-01-06')[0].days).toBe(1));
  test('geplanter Sport: kein Kalorienplus und ersetzt keine Intervalle', () => {
    const activities = [{ id: 'w1', date: sport.date, kind: 'sport', name: 'Tennis', minutes: 60, hardMinutes: 15, kcal: 600 }];
    const intervals = { id: 'i', date: '2027-01-07', kind: 'intervals', label: 'Intervalle', status: 'planned' };
    const more = { activities, decisions: [], settings: {} };
    expect(kcalBonus({ ...more, sessions: [sport] }, sport.date)).toBe(0);
    expect(kcalBonus({ ...more, sessions: [] }, sport.date)).toBe(400);
    const say = (sessions) => suggest({ ...more, sessions, sets: [], whoopDays: [] }, sport.date).length;
    expect([say([sport, intervals]), say([intervals])]).toEqual([0, 1]);
  });
});
test('ein Lauf ersetzt nur Intervalle derselben Woche', () => {
  const lauf = { id: 'l', date: '2027-01-02', kind: 'sport', name: 'Laufen', minutes: 45, hardMinutes: 28 };
  const at = (date) => [{ id: 'i', date, kind: 'intervals', label: 'Intervalle', status: 'planned' }];
  const say = (date) => suggest({ sessions: at(date), sets: [], activities: [lauf], whoopDays: [], decisions: [] }, '2027-01-02').length;
  expect([say('2027-01-03'), say('2027-01-04')]).toEqual([1, 0]);
});
