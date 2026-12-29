import { act, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open } from './helpers.jsx';

let time;
const now = () => new Date(time);
const btn = (name) => screen.getByRole('button', { name });
const later = async (ms) => { time += ms; await act(async () => { vi.advanceTimersByTime(500); }); };
beforeEach(() => { time = Date.parse('2027-01-04T09:00:00+01:00'); vi.useFakeTimers({ shouldAdvanceTime: true }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

test('Intervalle: Uhr stimmt nach langer Unterbrechung', async () => {
  const { beep } = open('#/einheit/2027-01-04-intervals', { now });
  await userEvent.click(btn('Los'));
  expect(screen.getByText('Einrollen')).toBeTruthy();
  expect(beep.schedule.mock.lastCall[0]()[3]).toEqual({ inMs: 480000, type: 'long' });
  await later(9 * 60e3);
  expect(screen.getByText('Hart 1 von 3')).toBeTruthy();
  expect(screen.getByText('3:00')).toBeTruthy();
});
test('Anhalten und Weiter', async () => {
  const { beep } = open('#/einheit/2027-01-04-intervals', { now });
  await userEvent.click(btn('Los'));
  await later(60e3);
  await userEvent.click(btn('Anhalten'));
  expect(beep.cancel).toHaveBeenCalled();
  await later(600e3);
  expect(screen.getByText('7:00')).toBeTruthy();
  await userEvent.click(btn('Weiter'));
  await later(60e3);
  expect(screen.getByText('6:00')).toBeTruthy();
});
test('Dehnen bis zum Ende', async () => {
  const { store } = open('#/einheit/2027-01-04-stretch', { now });
  await userEvent.click(btn('Los'));
  expect(screen.getByText('Katze-Kuh')).toBeTruthy();
  await later(61e3);
  expect(screen.getByText('Gleich: Kindhaltung')).toBeTruthy();
  await later(20 * 60e3);
  expect(store.get('sessions').find((s) => s.id === '2027-01-04-stretch').status).toBe('planned');
  await userEvent.click(btn('Fertig, eintragen'));
  expect(store.get('sessions').find((s) => s.id === '2027-01-04-stretch').status).toBe('done');
});
test('unbekannte Einheit führt zum Tag', () => {
  open('#/einheit/gibtsnicht', { now });
  expect(screen.getByRole('heading', { name: 'Mo 4. Januar' })).toBeTruthy();
});
