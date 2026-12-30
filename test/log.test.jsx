import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const btn = (name) => screen.getByRole('button', { name });
const click = (name) => userEvent.click(btn(name));
const field = (name) => screen.getByLabelText(name);
const sets = (n, one) => Array.from({ length: n }, () => ({ weightKg: 40, reps: 10, seconds: null, ...one }));
const curl = { type: 'strength', exerciseId: 'leg_curl', name: 'Beinbeuger', sets: sets(3) };
const sauna = { type: 'sauna', rounds: 3, minutes: 12, tempC: 85 };
const speak = async (entries, { hash = '#/tag/2027-01-05', store, button = 'Einheit einsprechen' } = {}) => {
  const analyze = vi.fn(async () => ({ entries, question: null }));
  const r = open(hash, { store: store ?? makeStore(), ai: { analyze } });
  if (button === 'Sätze einsprechen') { await click('Los'); await click('Crosstrainer überspringen'); }
  await click(button);
  await userEvent.type(field('Was hast du gemacht?'), 'egal');
  await click('Auswerten');
  return { ...r, analyze };
};

test('nichts gespeichert vor Speichern, danach drei Sätze', async () => {
  const { store, analyze } = await speak([curl]);
  expect(analyze.mock.calls[0][0]).toMatchObject({ mode: 'log', text: 'egal' });
  expect(analyze.mock.calls[0][0].exercises).toContainEqual(expect.objectContaining({ id: 'leg_curl' }));
  expect(store.get('sets')).toEqual([]);
  await click('Speichern');
  expect(store.get('sets')).toHaveLength(3);
});
test('Doppeltippen speichert einmal', async () => {
  const { store } = await speak([sauna]);
  const save = btn('Speichern');
  await act(async () => { save.click(); save.click(); });
  expect(store.get('activities')).toHaveLength(1);
});
test('Werte lassen sich ändern, Einträge abwählen', async () => {
  const { store } = await speak([curl, sauna]);
  fireEvent.change(field('Gewicht Satz 1'), { target: { value: '42,5' } });
  await userEvent.click(screen.getByRole('checkbox', { name: 'Sauna' }));
  await click('Speichern');
  expect(store.get('sets')[0].weightKg).toBe(42.5);
  expect(store.get('activities')).toEqual([]);
});
test('fehlendes Gewicht wird verlangt', async () => {
  const { store } = await speak([{ ...curl, sets: sets(1, { weightKg: null }) }]);
  await click('Speichern');
  expect(screen.getByRole('alert').textContent).toMatch(/Gewicht/);
  expect(store.get('sets')).toEqual([]);
});
test('eigene Übung geht ohne Gewicht', async () => {
  const { store } = await speak([{ ...curl, exerciseId: null, name: 'Burpees', sets: sets(1, { weightKg: null }) }]);
  await click('Speichern');
  expect(store.get('sets')[0]).toMatchObject({ exerciseName: 'Burpees', weightKg: null, reps: 10 });
});
test('gesperrte Übung: Hinweis, trotzdem gespeichert', async () => {
  const { store } = await speak([{ ...curl, exerciseId: 'leg_press', name: 'Beinpresse' }]);
  expect(screen.getByText('Diese Übung ist noch gesperrt.')).toBeTruthy();
  await click('Speichern');
  expect(store.get('sets')).toHaveLength(3);
});
test('Sauna: Eintrag, Trinkhinweis, löschen und zurückholen', async () => {
  const { store } = await speak([sauna]);
  await click('Speichern');
  expect(screen.getByText('Trink jetzt mindestens einen halben Liter Wasser.')).toBeTruthy();
  expect(screen.getByText('3 Gänge je 12 Min., 85 Grad')).toBeTruthy();
  await click('Sauna löschen');
  expect(store.get('activities')[0].deleted).toBe(true);
  expect(screen.queryByText('3 Gänge je 12 Min., 85 Grad')).toBeNull();
  await click('Rückgängig');
  expect(store.get('activities')[0].deleted).toBe(false);
});
test('Aktivität ohne KI eintragen', async () => {
  const { store } = open('#/tag/2027-01-06');
  await click('Aktivität oder Sauna eintragen');
  await userEvent.type(field('Sportart'), 'Tennis');
  await userEvent.type(field('Minuten'), '60');
  await click('mittel');
  await userEvent.type(field('Davon richtig hart, in Minuten'), '15');
  await click('Speichern');
  expect(store.get('activities')[0]).toMatchObject({ date: '2027-01-06', kind: 'sport', name: 'Tennis', minutes: 60, intensity: 'medium', hardMinutes: 15 });
});
test('mehr harte Minuten als Minuten geht nicht', async () => {
  const { store } = open('#/tag/2027-01-06');
  await click('Aktivität oder Sauna eintragen');
  await userEvent.type(field('Sportart'), 'Tennis');
  await userEvent.type(field('Minuten'), '10');
  await userEvent.type(field('Davon richtig hart, in Minuten'), '15');
  await click('Speichern');
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(store.get('activities')).toEqual([]);
});
test('Sauna ohne KI eintragen', async () => {
  const { store } = open('#/tag/2027-01-06');
  await click('Aktivität oder Sauna eintragen');
  await click('Sauna');
  await userEvent.type(field('Gänge'), '2');
  await userEvent.type(field('Minuten je Gang'), '15');
  await click('Speichern');
  expect(store.get('activities')[0]).toMatchObject({ kind: 'sauna', rounds: 2, minutes: 15, tempC: null });
});
test('in der Krafteinheit: Sätze zählen dort und die Einheit geht weiter', async () => {
  const { store } = await speak([curl], { hash: '#/einheit/2027-01-07-strength_b', button: 'Sätze einsprechen' });
  await click('Speichern');
  expect(store.get('sets').map((s) => s.sessionId)).toEqual(Array(3).fill('2027-01-07-strength_b'));
  expect(screen.getByRole('img', { name: /Übung 1 von 8/ })).toBeTruthy();
});
test('freie Einheit steht erledigt am Tag', async () => {
  await speak([curl], { hash: '#/tag/2027-01-06' });
  await click('Speichern');
  expect(screen.getByRole('heading', { name: 'Krafttraining frei' })).toBeTruthy();
});
test('am geplanten Krafttag: Bestätigung und Sätze sofort sichtbar', async () => {
  await speak([curl]);
  await click('Speichern');
  expect(screen.getByRole('status').textContent).toBe('3 Sätze gespeichert.');
  expect(screen.getByText('40 kg × 10 · 40 kg × 10 · 40 kg × 10')).toBeTruthy();
  expect(btn('Einheit einsprechen')).toBeTruthy();
});
test('ein Satz heißt Satz, Sauna behält den Trinkhinweis', async () => {
  await speak([{ ...curl, sets: sets(1) }, sauna]);
  await click('Speichern');
  expect(screen.getAllByRole('status').map((e) => e.textContent)).toEqual(['1 Satz gespeichert.', 'Trink jetzt mindestens einen halben Liter Wasser.']);
});
test('gesperrte Übung bleibt in der laufenden Einheit sichtbar', async () => {
  await speak([{ ...curl, exerciseId: 'leg_press', name: 'Beinpresse' }], { hash: '#/einheit/2027-01-07-strength_b', button: 'Sätze einsprechen' });
  await click('Speichern');
  expect(screen.getByRole('status').textContent).toBe('3 Sätze gespeichert.');
  expect(screen.getByText('40 kg × 10 · 40 kg × 10 · 40 kg × 10')).toBeTruthy();
});
test('falsch Eingesprochenes am Tag löschen, leere freie Einheit verschwindet', async () => {
  const { store } = await speak([{ ...curl, sets: sets(1) }], { hash: '#/tag/2027-01-06' });
  await click('Speichern');
  await click('Sätze löschen');
  await click('Beinbeuger-Maschine, Satz 1 löschen');
  expect(store.get('sets')).toEqual([]);
  expect(screen.queryByRole('heading', { name: 'Krafttraining frei' })).toBeNull();
});
test('gesperrte Übung ist in der Einheit löschbar', async () => {
  const { store } = await speak([{ ...curl, exerciseId: 'leg_press', name: 'Beinpresse', sets: sets(1) }], { hash: '#/einheit/2027-01-07-strength_b', button: 'Sätze einsprechen' });
  await click('Speichern');
  await click('Sätze löschen');
  await click('Beinpresse, Satz 1 löschen');
  expect(store.get('sets')).toEqual([]);
});
test('Sauna in der Krafteinheit: Trinkhinweis', async () => {
  await speak([sauna], { hash: '#/einheit/2027-01-07-strength_b', button: 'Sätze einsprechen' });
  await click('Speichern');
  expect(screen.getByText('Trink jetzt mindestens einen halben Liter Wasser.')).toBeTruthy();
});
test('Kalorien laut Whoop erhöhen das Tagesziel', async () => {
  const { store } = open('#/tag/2027-01-06/essen', { store: makeStore({ settings: { weightKg: 80, heightCm: 180, birthYear: 1987, sex: 'm' } }) });
  const goal = () => Number(screen.getByRole('progressbar', { name: 'Kalorien' }).getAttribute('aria-valuemax'));
  const tab = (name) => userEvent.click(screen.getByRole('link', { name }));
  const before = goal();
  await tab('Training');
  await click('Aktivität oder Sauna eintragen');
  await userEvent.type(field('Sportart'), 'Tennis');
  await userEvent.type(field('Minuten'), '60');
  await userEvent.type(field('Kalorien laut Whoop'), '600');
  await click('Speichern');
  expect(store.get('activities')[0].kcal).toBe(600);
  await tab('Essen');
  expect(goal() - before).toBe(400);
  expect(screen.getByText('Darin 400 kcal für Sport.')).toBeTruthy();
});
test('Whoop-Aktivität erscheint und lässt sich ausblenden', async () => {
  const { store } = open('#/tag/2027-01-06', { store: makeStore({ whoopWorkouts: [{ id: 'w1', date: '2027-01-06', sport: 'tennis', minutes: 60, hardMinutes: 15, kcal: 600 }] }) });
  expect(screen.getByText('60 Min., davon 15 Min. hart, aus Whoop')).toBeTruthy();
  await click('Tennis ausblenden');
  expect(screen.queryByText('Tennis')).toBeNull();
  expect(store.get('decisions')).toMatchObject([{ id: 'hide:w1', choice: 'left' }]);
});
test('Ausgeblendetes lässt sich zurückholen', async () => {
  open('#/tag/2027-01-06', { store: makeStore({ whoopWorkouts: [{ id: 'w1', date: '2027-01-06', sport: 'tennis', minutes: 60, hardMinutes: 15, kcal: 600 }] }) });
  await click('Tennis ausblenden');
  await click('Rückgängig');
  expect(screen.getByRole('button', { name: 'Tennis ausblenden' })).toBeTruthy();
});
