import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const field = (name) => screen.getByLabelText(name);
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const set = (n, weightKg, doneAt) => ({ id: `x${n}`, sessionId: 's', setNo: 1, exerciseId: 'leg_curl', exerciseName: 'Beinbeuger', kind: 'work', weightKg, reps: 10, seconds: null, reserve: null, doneAt });

test('leer: sagt, wann etwas erscheint', () => {
  open('#/fortschritt');
  expect(screen.getByText('Nach der ersten Krafteinheit siehst du hier deine Übungen.')).toBeTruthy();
});
test('Übung mit Stand, Veränderung und Werten je Tag', async () => {
  open('#/fortschritt', { store: makeStore({ sets: [set(1, 30, '2027-01-02T10:00:00Z'), set(2, 40, '2027-01-04T10:00:00Z')] }) });
  const row = screen.getByText('Beinbeuger-Maschine').closest('details');
  expect(within(row).getByText('56 kg')).toBeTruthy();
  expect(within(row).getByText('+14 seit 2. Januar')).toBeTruthy();
  expect(within(row).getByText('30 kg × 10')).toBeTruthy();
  expect(within(row).getByRole('img').getAttribute('aria-label')).toBe('Verlauf von 42 auf 56 kg');
});
test('Wochenwerte: negatives Tempo, Gewicht auch in den Einstellungen, Rest leer', async () => {
  const { store } = open('#/fortschritt/koerper');
  await userEvent.type(field('Pace of Aging'), '-0,2');
  await userEvent.type(field('Körpergewicht in kg'), '79,5');
  await click('Wochenwerte speichern');
  expect(store.get('weekly')).toMatchObject([{ id: '2027-01-04', date: '2027-01-05', pace: -0.2, whoopAge: null, vo2max: null, weightKg: 79.5 }]);
  expect(store.get('settings')[0].weightKg).toBe(79.5);
  expect(screen.getByText('Gespeichert.')).toBeTruthy();
  await userEvent.type(field('VO2max'), '46');
  await click('Wochenwerte speichern');
  expect(store.get('weekly')).toMatchObject([{ pace: -0.2, vo2max: 46 }]);
});
test('Unsinn wird nicht gespeichert', async () => {
  const { store } = open('#/fortschritt/koerper');
  await userEvent.type(field('VO2max'), 'viel');
  await click('Wochenwerte speichern');
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(store.get('weekly')).toEqual([]);
});
test('nächste Woche planen, erst in der letzten Woche', async () => {
  open('#/');
  expect(screen.queryByRole('button', { name: 'Nächste Woche planen' })).toBeNull();
  cleanup();
  const { store } = open('#/', { now: () => new Date('2027-01-29T09:00:00+01:00') });
  const before = store.get('sessions').length;
  await click('Nächste Woche planen');
  expect(store.get('sessions').length).toBeGreaterThan(before);
  expect(store.get('sessions').some((s) => s.id === '2027-02-02-strength_a')).toBe(true);
  expect(screen.queryByRole('button', { name: 'Nächste Woche planen' })).toBeNull();
});
