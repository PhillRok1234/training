import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const now = () => new Date('2027-01-05T09:00:00+01:00');
const tired = () => makeStore({ whoopDays: [{ id: 'd', date: '2027-01-05', recovery: 25 }] });
const pause = () => act(() => new Promise((r) => { setTimeout(r, 450); })); // Schutz gegen Doppeltippen
const btn = (name) => screen.getByRole('button', { name });
const A = '2027-01-05-strength_a';
const session = (store) => store.get('sessions').find((s) => s.id === A);

test.each(['#/', '#/tag/2027-01-05'])('Übernehmen auf %s ändert die Einheit und merkt sich das', async (hash) => {
  const { store } = open(hash, { store: tired(), now });
  expect(screen.getByText(/schlecht erholt \(Whoop: 25 %\)/)).toBeTruthy();
  const take = btn('Kürzer machen: Kraft A');
  await act(async () => { take.click(); take.click(); });
  expect(session(store).adjust).toBe('all');
  expect(store.get('decisions')).toMatchObject([{ choice: 'taken', sessionId: A, date: '2027-01-05' }]);
  expect(screen.queryByRole('button', { name: 'Kürzer machen: Kraft A' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Geändert' })).toBeTruthy();
});
test('Lassen ändert die Einheit nicht', async () => {
  const { store } = open('#/', { store: tired(), now });
  const before = session(store);
  await userEvent.click(btn('Nichts ändern: Kraft A'));
  expect(session(store)).toEqual(before);
  expect(screen.queryByText(/schlecht erholt \(Whoop: 25 %\)/)).toBeNull();
});
test('an einem anderen Tag steht der Vorschlag nicht', () => {
  open('#/tag/2027-01-07', { store: tired(), now });
  expect(screen.queryByText(/schlecht erholt \(Whoop: 25 %\)/)).toBeNull();
});
test.each(['#/', '#/tag/2027-01-05'])('Rückgängig auf %s stellt die Einheit wieder her und fragt nicht erneut', async (hash) => {
  const { store } = open(hash, { store: tired(), now });
  const before = session(store);
  await userEvent.click(btn('Kürzer machen: Kraft A'));
  await pause();
  await userEvent.click(btn('Rückgängig: Kraft A'));
  expect(session(store)).toEqual({ ...before, adjust: null });
  expect(store.get('decisions')).toMatchObject([{ choice: 'left' }]);
  expect(screen.queryByText(/schlecht erholt \(Whoop: 25 %\)/)).toBeNull();
});
test('ersetzte Einheit ist an ihrem Tag zurückholbar', async () => {
  const monday = () => new Date('2027-01-11T12:00:00+01:00');
  const activities = [{ id: 'a1', date: '2027-01-11', kind: 'sport', name: 'Tennis', minutes: 60, hardMinutes: 20, intensity: null, kcal: null, deleted: false }];
  const { store } = open('#/', { store: makeStore({ activities }), now: monday });
  const take = screen.getAllByRole('button', { name: /^Weglassen: Intervalle/ })[0];
  await userEvent.click(take);
  const gone = store.get('sessions').find((s) => s.status === 'skipped');
  cleanup();
  open(`#/tag/${gone.date}`, { store, now: monday });
  await userEvent.click(btn(`Rückgängig: ${gone.label}`));
  expect(store.get('sessions').find((s) => s.id === gone.id).status).toBe('planned');
});
test('nach dem ersten Satz kein Rückgängig mehr', async () => {
  const { store } = open('#/', { store: tired(), now });
  await userEvent.click(btn('Kürzer machen: Kraft A'));
  await act(async () => { await store.put('sets', { id: 'x', sessionId: A, setNo: 1, exerciseId: 'pushup', exerciseName: 'L', kind: 'work', reps: 5 }); });
  expect(screen.queryByRole('button', { name: 'Rückgängig: Kraft A' })).toBeNull();
});
test('laufende Einheit: kein Vorschlag auf der Übersicht', () => {
  const store = tired();
  store.setRun(A, { startedAt: '2027-01-05T08:00:00Z' });
  open('#/', { store, now });
  expect(screen.queryByText(/schlecht erholt \(Whoop: 25 %\)/)).toBeNull();
});
