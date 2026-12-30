import { act, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

const ID = '2027-01-07-strength_b';
let time;
const now = () => new Date(time);
const btn = (name) => screen.getByRole('button', { name });
const work = (sessionId, exerciseId, exerciseName, setNo, over) => ({ id: `${sessionId}-${exerciseId}-${setNo}`, sessionId, exerciseId, exerciseName, setNo, kind: 'work', weightKg: 40, reps: 10, seconds: null, reserve: null, backPain: false, doneAt: '2027-01-05T10:00:00Z', ...over });
beforeEach(() => { time = Date.parse('2027-01-07T09:00:00+01:00'); });
afterEach(cleanup);

// Kraft B beginnt mit der Brustpresse als erster Gewichtsübung, wenn der Rücken gesperrt ist
const items = (...ids) => ids.map((exerciseId) => ({ exerciseId, sets: 3 }));
const session = (list, over) => [{ id: ID, date: '2027-01-07', kind: 'strength_b', label: 'Kraft B', place: 'gym', slots: [], items: list, status: 'planned', finishedAt: null, ...over }];
async function begin(list, sets = [], settings) {
  const r = open(`#/einheit/${ID}`, { now, store: makeStore({ sessions: session(list), sets, settings }) });
  await userEvent.click(btn('Los'));
  await userEvent.click(btn('Crosstrainer überspringen'));
  return r;
}
const fill = async (label, value) => { const f = screen.getByLabelText(label); await userEvent.clear(f); await userEvent.type(f, value); };
const known = [1, 2, 3].map((n) => work('alt', 'chest_press', 'Brustpresse', n));
const mine = (store, kind) => store.get('sets').filter((s) => s.sessionId === ID && (!kind || s.kind === kind));

test('Los startet den Ton im Tippen, dann 5 Min. Crosstrainer', async () => {
  const { beep } = open(`#/einheit/${ID}`, { now, store: makeStore({ sessions: session(items('chest_press')) }) });
  expect(beep.start).not.toHaveBeenCalled();
  await userEvent.click(btn('Los'));
  expect(beep.start).toHaveBeenCalled();
  expect(screen.getByText('5:00')).toBeTruthy();
});
test('Startwert-Test: 40 kg × 8 mit 2 Reserve ergibt 35 kg', async () => {
  const { store } = await begin(items('chest_press'));
  expect(screen.getByText('Wie viele hättest du noch geschafft?')).toBeTruthy();
  await fill('Gewicht in kg', '40');
  await fill('Wiederholungen', '8');
  await userEvent.click(btn('2'));
  expect(mine(store)).toEqual([expect.objectContaining({ kind: 'test', weightKg: 40, reps: 8, reserve: 2 })]);
  await userEvent.click(btn('Pause beenden'));
  // Aufwärmsätze sind nach dem Test nicht mehr nötig
  expect(screen.getByLabelText('Gewicht in kg').value).toBe('35');
  expect(screen.getByText('Satz 1 von 3')).toBeTruthy();
});
test('zwei Aufwärmsätze mit 50 und 75 %, nur bei den ersten zwei Übungen', async () => {
  const sets = [...known, ...[1, 2, 3].map((n) => work('alt', 'lat_pulldown', 'Latzug', n)), ...[1, 2, 3].map((n) => work('alt', 'leg_curl', 'Beinbeuger-Maschine', n))];
  const { store } = await begin(items('chest_press', 'lat_pulldown', 'leg_curl'), sets);
  const step = async () => { await userEvent.click(btn('Satz fertig')); if (screen.queryByRole('button', { name: 'Pause beenden' })) await userEvent.click(btn('Pause beenden')); };
  expect(screen.getByText('Aufwärmsatz 1 von 2')).toBeTruthy();
  expect(screen.getByLabelText('Gewicht in kg').value).toBe('20');
  await step();
  expect(screen.getByLabelText('Gewicht in kg').value).toBe('30');
  for (let i = 0; i < 9; i++) await step();
  expect(screen.getByRole('heading', { name: 'Beinbeuger-Maschine' })).toBeTruthy();
  expect(screen.getByText('Satz 1 von 3')).toBeTruthy();
  expect(mine(store, 'warmup')).toHaveLength(4);
});
test('Komma, Pause von selbst, Töne geplant', async () => {
  const { store, beep } = await begin(items('leg_curl', 'chest_press', 'lat_pulldown'), [], undefined);
  await fill('Gewicht in kg', '12,5');
  await fill('Wiederholungen', '8');
  beep.schedule.mockClear();
  await userEvent.click(btn('2'));
  expect(mine(store)[0].weightKg).toBe(12.5);
  expect(screen.getByText('1:30')).toBeTruthy();
  expect(beep.schedule.mock.lastCall[0]().at(-1)).toEqual({ inMs: 90000, type: 'long' });
  time += 30000;
  expect(beep.schedule.mock.lastCall[0]().at(-1)).toEqual({ inMs: 60000, type: 'long' });
});
test('Pause läuft ab: nächster Satz erscheint von selbst', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const { store } = await begin(items('pushup'), []);
    await userEvent.click(btn('Satz fertig'));
    expect(screen.queryByRole('button', { name: 'Satz fertig' })).toBeNull();
    time += 90001;
    await act(async () => { vi.advanceTimersByTime(500); });
    expect(screen.getByText('Satz 2 von 3')).toBeTruthy();
    expect(mine(store)).toHaveLength(1);
  } finally { vi.useRealTimers(); }
});
test('Doppeltippen speichert einen Satz', async () => {
  const { store } = await begin(items('pushup'));
  await userEvent.dblClick(btn('Satz fertig'));
  expect(mine(store)).toHaveLength(1);
});
test('ohne Wiederholungen wird nichts gespeichert', async () => {
  const { store } = await begin(items('pushup'));
  await fill('Wiederholungen', '8,5');
  await userEvent.click(btn('Satz fertig'));
  expect(mine(store)).toEqual([]);
  expect(screen.getByRole('alert').textContent).toBe('Bitte ganze Wiederholungen eintragen.');
});
test('Zieht im Rücken: Übung endet, Alternative', async () => {
  const { store } = await begin(items('chest_press', 'lat_pulldown'), known);
  await userEvent.click(btn('Zieht im Rücken'));
  expect(mine(store)).toEqual([expect.objectContaining({ exerciseId: 'chest_press', backPain: true, reps: null, weightKg: 40 })]);
  await userEvent.click(btn('Liegestütz machen'));
  expect(screen.getByRole('heading', { name: 'Liegestütz' })).toBeTruthy();
  expect(store.get('sessions')[0].items.map((i) => i.exerciseId)).toEqual(['chest_press', 'pushup', 'lat_pulldown']);
});
test('Alternative, die schon im Plan steht oder zu Hause fehlt, wird nicht angeboten', async () => {
  await begin(items('row_chest_supported', 'lat_pulldown'));
  await userEvent.click(btn('Zieht im Rücken'));
  expect(screen.queryByRole('button', { name: /machen$/ })).toBeNull();
  await userEvent.click(btn('Ohne Ersatz weiter'));
  expect(screen.getByRole('heading', { name: 'Latzug' })).toBeTruthy();
});
test('Andere Übung: tauschen, gesperrte fehlen in der Liste', async () => {
  const { store } = await begin(items('chest_press'));
  await userEvent.click(btn('Andere Übung'));
  expect(screen.queryByRole('button', { name: 'Beinpresse' })).toBeNull();
  await userEvent.click(btn('Latzug'));
  expect(screen.getByRole('heading', { name: 'Latzug' })).toBeTruthy();
  expect(store.get('sessions')[0].items).toEqual([{ exerciseId: 'lat_pulldown', sets: 3 }]);
});
test('freier Name', async () => {
  const { store } = await begin(items('chest_press'));
  await userEvent.click(btn('Andere Übung'));
  await userEvent.type(screen.getByLabelText('Eigene Übung'), 'Schlitten schieben');
  await userEvent.click(btn('Übernehmen'));
  await fill('Wiederholungen', '10');
  await userEvent.click(btn('Satz fertig'));
  expect(mine(store)).toEqual([expect.objectContaining({ exerciseId: null, exerciseName: 'Schlitten schieben', reps: 10, weightKg: null })]);
});
test('Satz nachträglich korrigieren', async () => {
  const { store } = await begin(items('pushup'));
  await userEvent.click(btn('Satz fertig'));
  await userEvent.click(btn('Pause beenden'));
  await userEvent.click(btn('Satz 1 ändern: 10'));
  await fill('Wiederholungen', '7');
  await userEvent.click(btn('Änderung speichern'));
  expect(mine(store).map((s) => s.reps)).toEqual([7]);
  expect(screen.getByText('Satz 2 von 3')).toBeTruthy();
});
test('App neu geöffnet: gleiche Stelle, Pausenuhr stimmt', async () => {
  const { store } = await begin(items('pushup'));
  await userEvent.click(btn('Satz fertig'));
  cleanup();
  time += 30000;
  const beep = { ...(await import('./helpers.jsx')).beeper(), running: () => false };
  open(`#/einheit/${ID}`, { now, store, beep });
  expect(screen.getByText('1:00')).toBeTruthy();
  await userEvent.click(btn('Ton einschalten'));
  expect(beep.start).toHaveBeenCalled();
});
test('letzter Satz, dann beenden: geplanter Tag bleibt', async () => {
  const { store, beep } = await begin([{ exerciseId: 'pushup', sets: 1 }]);
  await userEvent.click(btn('Satz fertig'));
  time = Date.parse('2027-01-08T00:20:00+01:00');
  await userEvent.click(btn('Einheit beenden'));
  expect(store.get('sessions')[0]).toMatchObject({ date: '2027-01-07', status: 'done' });
  expect(beep.stop).toHaveBeenCalled();
  expect(await screen.findByRole('heading', { name: 'Do 7. Januar' })).toBeTruthy();
});
test('Rücken meldet sich in der Pause: zählt zur Übung davor', async () => {
  const { store } = await begin([{ exerciseId: 'pushup', sets: 1 }, { exerciseId: 'glute_bridge', sets: 3 }]);
  await userEvent.click(btn('Satz fertig'));
  await userEvent.click(btn('Zieht im Rücken'));
  expect(mine(store).filter((s) => s.backPain).map((s) => s.exerciseId)).toEqual(['pushup']);
  expect(screen.getByText('Liegestütz ist für heute beendet')).toBeTruthy();
  await userEvent.click(btn('Ohne Ersatz weiter'));
  expect(screen.getByRole('heading', { name: 'Hüftheben am Boden' })).toBeTruthy();
});
test('Rücken nach dem allerletzten Satz: über den Satz meldbar', async () => {
  const { store } = await begin([{ exerciseId: 'pushup', sets: 1 }]);
  await userEvent.click(btn('Satz fertig'));
  await userEvent.click(btn('Satz 1 ändern: 10'));
  await userEvent.click(btn('Zieht im Rücken'));
  expect(mine(store).filter((s) => s.backPain)).toHaveLength(1);
});
test('Seitstütz: Uhr nimmt die eingetragenen Sekunden und behält sie', async () => {
  const { beep, store } = await begin(items('side_plank'));
  await fill('Sekunden', '35');
  await userEvent.click(btn('Uhr starten'));
  expect(beep.schedule.mock.lastCall[0]().at(-1).inMs).toBe(80000);
  await userEvent.click(btn('Uhr beenden'));
  await userEvent.click(btn('Satz fertig'));
  expect(mine(store)[0].seconds).toBe(35);
});
test('gesperrte Übung lässt sich nicht eintippen, bekannte wird erkannt', async () => {
  const { store } = await begin(items('chest_press'));
  await userEvent.click(btn('Andere Übung'));
  const field = screen.getByLabelText('Eigene Übung');
  await userEvent.type(field, 'beinpresse');
  expect(btn('Übernehmen').disabled).toBe(true);
  expect(screen.getByRole('alert').textContent).toBe('Diese Übung ist gesperrt oder hier nicht möglich.');
  await userEvent.clear(field);
  await userEvent.type(field, 'latzug');
  await userEvent.click(btn('Übernehmen'));
  expect(store.get('sessions')[0].items).toEqual([{ exerciseId: 'lat_pulldown', sets: 3 }]);
});
test('Satz löschen, der nächste überschreibt keinen', async () => {
  const { store } = open(`#/einheit/${ID}`, { now, store: makeStore({ sessions: session(items('chest_press')), sets: [...known, work(ID, 'chest_press', 'Brustpresse', 1), work(ID, 'chest_press', 'Brustpresse', 2)] }) });
  await userEvent.click(btn('Los'));
  await userEvent.click(btn('Satz 1 ändern: 10'));
  await userEvent.click(btn('Satz löschen'));
  expect(mine(store).map((s) => s.setNo)).toEqual([2]);
  expect(screen.getByText('Satz 2 von 3')).toBeTruthy();
  await userEvent.click(btn('Satz fertig'));
  expect(mine(store).map((s) => s.setNo)).toEqual([2, 3]);
});
