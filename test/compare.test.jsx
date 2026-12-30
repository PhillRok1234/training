import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createCompare } from '../src/lib/compare.js';
import { compareWeek } from '../src/logic/compare.js';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const row = (over) => ({ id: '2027-01-04', userId: 'b', name: 'Robin', units: 5, unitsTarget: 12, hardMinutes: 20, hardTarget: 32, proteinDays: 3, proteinTarget: 7, stretch: 2, stretchTarget: 3, ...over });
const fake = (rows = []) => ({ load: vi.fn(async () => rows), publish: vi.fn(async () => {}) });
const on = (settings) => makeStore({ settings: { name: 'Kim', compare: true, ...settings } });
const card = (name) => within(screen.getByRole('heading', { name }).closest('section'));

describe('compareWeek', () => {
  const sessions = [
    { id: '1', date: '2027-01-04', kind: 'intervals', rounds: 4, status: 'done' }, { id: '2', date: '2027-01-05', kind: 'strength_a', status: 'planned' },
    { id: '3', date: '2027-01-06', kind: 'stretch', status: 'done' }, { id: '4', date: '2027-01-07', kind: 'stretch', status: 'skipped' },
    { id: '5', date: '2027-01-08', kind: 'core', optional: true, status: 'done' }, { id: '6', date: '2027-01-11', kind: 'stretch', status: 'done' },
  ];
  const activities = [{ id: 'a', date: '2027-01-09', kind: 'sport', name: 'Tennis', minutes: 60, hardMinutes: 10.4 }];
  test('vier Werte mit Zielen, nur aus dieser Woche', () =>
    expect(compareWeek({ sessions, activities, meals: [], settings: { name: 'Kim', weightKg: 80 } }, '2027-01-04')).toEqual({
      id: '2027-01-04', name: 'Kim', units: 2, unitsTarget: 3, hardMinutes: 26, hardTarget: 16, proteinDays: 0, proteinTarget: null, stretch: 1, stretchTarget: 1,
    }));
  test('ohne Plan und Namen: Nullen, keine Ziele', () =>
    expect(compareWeek({ sessions: [], activities: [], meals: [], settings: {} }, '2027-01-04')).toMatchObject({ name: null, units: 0, unitsTarget: null, stretchTarget: null }));
});

describe('Reiter Vergleich', () => {
  test('aus: erklärt, was sichtbar wird, und lädt und sendet nichts', async () => {
    const compare = fake();
    const { store } = open('#/fortschritt/vergleich', { compare });
    expect(screen.getByText(/Vornamen/)).toBeTruthy();
    expect(compare.load).not.toHaveBeenCalled();
    await click('Vergleich einschalten');
    expect(store.get('settings')[0].compare).toBe(true);
    await waitFor(() => expect(compare.load).toHaveBeenCalledWith(['2026-12-28', '2027-01-04']));
  });
  test('zeigt je Wert beide Personen, die eigene zuerst', async () => {
    open('#/fortschritt/vergleich', { store: on(), compare: fake([row()]) });
    await screen.findAllByText('Robin');
    expect(card('Einheiten').getAllByRole('listitem').map((x) => x.textContent)).toEqual([expect.stringMatching(/^Kim0 von \d+$/), 'Robin5 von 12']);
    expect(card('Harte Minuten').getByText('20 von 32')).toBeTruthy();
    expect(card('Eiweißtage').getByText('3 von 7')).toBeTruthy();
    expect(card('Dehnen').getByText('2 von 3')).toBeTruthy();
  });
  test('letzte Woche; wer dort nichts hat, steht als leer da', async () => {
    open('#/fortschritt/vergleich', { store: on(), compare: fake([row(), row({ id: '2026-12-28', userId: 'c', name: 'Sam', units: 9 })]) });
    await screen.findAllByText('Robin');
    await click('Letzte Woche');
    expect(card('Einheiten').getByText('9 von 12')).toBeTruthy();
    expect(card('Einheiten').getByText('noch keine Werte')).toBeTruthy();
  });
  test('allein: sagt, wie jemand dazukommt', async () => {
    open('#/fortschritt/vergleich', { store: on(), compare: fake() });
    expect(await screen.findByText(/Noch macht niemand mit/)).toBeTruthy();
  });
  test('kein Netz: Hinweis und neuer Versuch', async () => {
    const compare = fake([row()]);
    compare.load.mockRejectedValueOnce(new Error('offline'));
    open('#/fortschritt/vergleich', { store: on(), compare });
    await screen.findByRole('alert');
    await click('Noch einmal versuchen');
    expect((await screen.findAllByText('Robin')).length).toBe(4);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  test('ausschalten blendet die anderen sofort aus', async () => {
    const { store } = open('#/fortschritt/vergleich', { store: on(), compare: fake([row()]) });
    await screen.findAllByText('Robin');
    await click('Vergleich ausschalten');
    expect(store.get('settings')[0].compare).toBe(false);
    expect(screen.queryByText('Robin')).toBeNull();
  });
});

describe('eigene Werte senden', () => {
  test('diese und letzte Woche, nach Änderungen erneut, sonst nicht', async () => {
    const compare = fake();
    const { store } = open('#/', { store: on(), compare });
    await waitFor(() => expect(compare.publish).toHaveBeenCalledTimes(1), { timeout: 4000 });
    expect(compare.publish.mock.calls[0][0].map((r) => r.id)).toEqual(['2026-12-28', '2027-01-04']);
    await store.put('supplementLog', { id: 'x', date: '2027-01-05', item: 'omega3', taken: true });
    await new Promise((r) => setTimeout(r, 1800));
    expect(compare.publish).toHaveBeenCalledTimes(1);
    const s = store.get('sessions').find((x) => x.kind === 'intervals' && x.date === '2027-01-04');
    await store.put('sessions', { ...s, status: 'done' });
    await waitFor(() => expect(compare.publish).toHaveBeenCalledTimes(2), { timeout: 4000 });
    expect(compare.publish.mock.calls[1][0][1].units).toBe(1);
  }, 12000);
  test('ausgeschaltet geht nichts raus', async () => {
    const compare = fake();
    open('#/', { compare });
    await new Promise((r) => setTimeout(r, 1800));
    expect(compare.publish).not.toHaveBeenCalled();
  });
});

describe('createCompare', () => {
  test('lädt nur andere Konten und schreibt unter dem eigenen', async () => {
    const calls = [];
    const q = { select: (x) => (calls.push(['select', x]), q), in: (...x) => (calls.push(['in', ...x]), q), neq: async (...x) => { calls.push(['neq', ...x]); return { data: [{ id: 'w', user_id: 'b', hard_minutes: 4 }], error: null }; },
      upsert: async (x) => { calls.push(['upsert', x]); return { error: null }; } };
    const compare = createCompare({ from: () => q }, 'a');
    expect(await compare.load(['w'])).toEqual([{ id: 'w', userId: 'b', hardMinutes: 4 }]);
    await compare.publish([{ id: 'w', hardMinutes: 1 }]);
    expect(calls).toEqual([['select', '*'], ['in', 'id', ['w']], ['neq', 'user_id', 'a'], ['upsert', [{ id: 'w', hard_minutes: 1, user_id: 'a' }]]]);
  });
  test('Fehler der Datenbank kommen an', async () => {
    const bad = { error: { message: 'nein' } };
    const q = { select: () => q, in: () => q, neq: async () => bad, upsert: async () => bad };
    const compare = createCompare({ from: () => q }, 'a');
    await expect(compare.load([])).rejects.toThrow('nein');
    await expect(compare.publish([])).rejects.toThrow('nein');
  });
});
