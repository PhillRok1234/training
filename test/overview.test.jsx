import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const link = (name) => screen.getByRole('link', { name });
const nav = () => screen.queryByRole('navigation');

test('Start zeigt die Übersicht', () => {
  open('#/');
  expect(screen.getByRole('heading', { name: 'Hallo' })).toBeTruthy();
  expect(link('Kraft A starten').getAttribute('href')).toBe('#/einheit/2027-01-05-strength_a');
});
test('Leiste führt zu heute und zum Kalender', async () => {
  open('#/');
  await userEvent.click(within(nav()).getByRole('link', { name: 'Heute' }));
  expect(window.location.hash).toBe('#/tag/2027-01-05');
  await userEvent.click(within(nav()).getByRole('link', { name: 'Kalender' }));
  expect(window.location.hash).toBe('#/kalender');
});
test('während einer Einheit keine Leiste', () => {
  open('#/einheit/2027-01-05-strength_a');
  expect(nav()).toBeNull();
});
test('erledigte Einheit hat keinen Start', async () => {
  const store = makeStore();
  await store.put('sessions', { ...store.get('sessions').find((s) => s.id === '2027-01-05-strength_a'), status: 'done' });
  open('#/', { store });
  expect(screen.queryByRole('link', { name: 'Kraft A starten' })).toBeNull();
  expect(screen.getByText('erledigt')).toBeTruthy();
});
test('Woche und Verlauf in Worten', () => {
  open('#/fortschritt/wochen');
  expect(screen.getByText('Krafttraining').closest('tr').textContent).toBe('Krafttraining0 von 3');
  expect(screen.getByRole('rowheader', { name: '4.1.' }).closest('tr').textContent).toBe('4.1.0 von 1200');
});
test('vor dem Start: nächste Einheit, keine leere Woche', () => {
  open('#/', { now: () => new Date('2026-12-30T09:00:00+01:00') });
  expect(screen.getByText('Heute ist nichts geplant.')).toBeTruthy();
  expect(link(/Als Nächstes: Intervalle am 4. Januar/)).toBeTruthy();
  cleanup();
  open('#/fortschritt/wochen', { now: () => new Date('2026-12-30T09:00:00+01:00') });
  expect(screen.getByText('Diese Woche ist nichts geplant.')).toBeTruthy();
});
test('Supplements lassen sich hier abhaken', async () => {
  const { store } = open('#/');
  await userEvent.click(screen.getByRole('checkbox', { name: /Eiweißpulver/ }));
  expect(store.get('supplementLog')[0]).toMatchObject({ date: '2027-01-05', item: 'protein', taken: true });
});
