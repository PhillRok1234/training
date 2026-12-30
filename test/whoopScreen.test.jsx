import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const fake = (sync = { connected: false }, more) => ({ sync: vi.fn(async () => sync), connect: vi.fn(async () => ({ url: 'https://whoop.example/auth' })), disconnect: vi.fn(async () => ({ connected: false })), leave: vi.fn(), ...more });
const broken = (code) => vi.fn(async () => { throw Object.assign(new Error(code), { code }); });
const btn = (name) => screen.findByRole('button', { name });
const day = { id: '2027-01-05', date: '2027-01-05', recovery: 62, restingHr: 51, hrvMs: 48.2, sleepMin: 437, steps: 8123, kcal: 2100 };

test('verbinden führt zu Whoop', async () => {
  const whoop = fake();
  open('#/einstellungen/whoop', { whoop });
  await userEvent.click(await btn('Mit Whoop verbinden'));
  expect(whoop.leave).toHaveBeenCalledWith('https://whoop.example/auth');
});
test('noch nicht eingerichtet', async () => {
  open('#/einstellungen/whoop', { whoop: fake(undefined, { connect: broken('setup') }) });
  await userEvent.click(await btn('Mit Whoop verbinden'));
  expect(await screen.findByText('Whoop ist noch nicht eingerichtet. Es fehlen die beiden Schlüssel in Supabase.')).toBeTruthy();
});
test('verbunden: trennen erst nach Rückfrage', async () => {
  const whoop = fake({ connected: true, days: 0, workouts: 0 });
  open('#/einstellungen/whoop', { whoop });
  await userEvent.click(await btn('Whoop trennen'));
  expect(whoop.disconnect).not.toHaveBeenCalled();
  await userEvent.click(await btn('Ja, trennen'));
  expect(whoop.disconnect).toHaveBeenCalled();
  expect(await btn('Mit Whoop verbinden')).toBeTruthy();
});
test('neue Werte laden die App nach', async () => {
  const store = makeStore();
  store.load = vi.fn(async () => true);
  open('#/einstellungen/whoop', { store, whoop: fake({ connected: true, days: 3, workouts: 1 }) });
  await btn('Whoop trennen');
  expect(store.load).toHaveBeenCalledTimes(1);
});
test('ohne Netz ein Satz statt falschem Stand', async () => {
  open('#/einstellungen/whoop', { whoop: fake(undefined, { sync: broken('offline') }) });
  expect(await screen.findByText('Whoop ist gerade nicht erreichbar.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Mit Whoop verbinden' })).toBeNull();
});
test('Rücksprung mit Fehler', async () => {
  open('#/einstellungen/fehler', { whoop: fake() });
  expect(await screen.findByText('Die Verbindung mit Whoop hat nicht geklappt. Bitte noch einmal versuchen.')).toBeTruthy();
});
test('Verlauf zeigt Whoop-Werte von heute', () => {
  open('#/fortschritt/koerper', { store: makeStore({ whoopDays: [day] }) });
  for (const text of ['62 %', '7 Std. 17 Min.', '51', '8.123']) expect(screen.getByText(text)).toBeTruthy();
});
test('fehlende Werte fallen weg, ohne Whoop kein Block', () => {
  open('#/fortschritt/koerper', { store: makeStore({ whoopDays: [{ ...day, recovery: null, sleepMin: null, restingHr: null, hrvMs: null }] }) });
  expect(screen.getByText('8.123')).toBeTruthy();
  expect(screen.queryByText('Erholung')).toBeNull();
  cleanup();
  open('#/fortschritt/koerper', { store: makeStore({ whoopDays: [{ ...day, date: '2027-01-04' }] }) });
  expect(screen.queryByRole('heading', { name: 'Whoop heute' })).toBeNull();
});
test('Startseite: Erholung und Schlaf kurz, Fehlendes fällt weg', () => {
  open('#/', { store: makeStore({ whoopDays: [day] }) });
  for (const text of ['62 %', '7:17 h', '0 von 12']) expect(screen.getByText(text)).toBeTruthy();
  cleanup();
  open('#/', { store: makeStore({ whoopDays: [{ ...day, recovery: null, sleepMin: null }] }) });
  expect(screen.queryByText('Erholung')).toBeNull();
});
