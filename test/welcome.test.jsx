import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';
import { createStore } from '../src/lib/store.js';
import { catalog } from '../src/data/catalog.js';

afterEach(cleanup);
const btn = (name) => screen.getByRole('button', { name });
/** Neues Konto: Der Übungskatalog ist da, sonst nichts. */
function blank({ online = true } = {}) {
  const m = new Map();
  const net = { online };
  const remote = { upsert: vi.fn(async () => { if (!net.online) throw new Error('offline'); }), fetchAll: async (t) => { if (!net.online) throw new Error('offline'); return t === 'exercises' ? catalog : []; } };
  return { net, store: createStore({ remote, storage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } }) };
}

test('neues Konto: Profil einrichten legt Plan und Einstellungen an', async () => {
  const { store } = blank();
  await store.load();
  open('#/', { store });
  await userEvent.type(screen.getByLabelText('Vorname'), ' Kim ');
  await userEvent.type(screen.getByLabelText('Gewicht in kg'), '72,5');
  await userEvent.type(screen.getByLabelText('Geburtsjahr'), '1990');
  await userEvent.click(btn('Frau'));
  await userEvent.click(btn('Plan anlegen'));
  expect(screen.getByRole('heading', { name: 'Hallo Kim' })).toBeTruthy();
  expect(store.get('settings')).toMatchObject([{ id: 'settings', name: 'Kim', weightKg: 72.5, birthYear: 1990, heightCm: null, sex: 'f', backOk: false }]);
  expect(store.get('sessions')[0].date).toBe('2027-01-05');
  expect(store.get('sessions').some((s) => s.kind === 'core')).toBe(false);
});
test.each([[{}, /Vornamen/], [{ Vorname: 'Kim', Geburtsjahr: '90' }, /vierstellig/], [{ Vorname: 'Kim', 'Gewicht in kg': 'viel' }, /Gewicht in kg/]])('Unvollständiges oder Unsinn wird nicht gespeichert: %o', async (values, text) => {
  const { store } = blank();
  await store.load();
  open('#/', { store });
  for (const [label, value] of Object.entries(values)) await userEvent.type(screen.getByLabelText(label), value);
  await userEvent.click(btn('Plan anlegen'));
  expect(screen.getByRole('alert').textContent).toMatch(text);
  expect([store.get('settings'), store.get('sessions')]).toEqual([[], []]);
});
test('feste Termine: Vorschau der Woche und Plan darum herum', async () => {
  const { store } = blank();
  await store.load();
  open('#/', { store });
  await userEvent.type(screen.getByLabelText('Vorname'), 'Kim');
  await userEvent.click(btn('Festen Termin hinzufügen'));
  await userEvent.click(btn('Plan anlegen'));
  expect(screen.getByRole('alert').textContent).toMatch(/Sportart/);
  await userEvent.type(screen.getByLabelText('Sportart'), 'Tennis');
  await userEvent.selectOptions(screen.getByLabelText('Wochentag'), 'Dienstag');
  const week = screen.getByRole('list', { name: 'Deine Woche' });
  expect(within(week).getByText('Tennis').closest('li').textContent).toMatch(/Di/);
  await userEvent.click(btn('Festen Termin hinzufügen'));
  await userEvent.type(screen.getAllByLabelText('Sportart')[1], 'Kurs');
  await userEvent.selectOptions(screen.getAllByLabelText('Wochentag')[1], 'Dienstag');
  await userEvent.click(btn('Plan anlegen'));
  expect(screen.getByRole('alert').textContent).toMatch(/nur ein fester Termin/);
  await userEvent.selectOptions(screen.getAllByLabelText('Wochentag')[1], 'Samstag');
  await userEvent.click(screen.getAllByLabelText('Nicht jede Woche')[1]);
  await userEvent.click(btn('Plan anlegen'));
  const fixed = store.get('sessions').filter((s) => s.kind === 'sport').slice(0, 2);
  expect(fixed.map((s) => [s.date, s.label, !!s.optional])).toEqual([['2027-01-05', 'Tennis', false], ['2027-01-09', 'Kurs', true]]);
});
test('ohne Netz beim ersten Mal: keine Einrichtung, sondern noch einmal laden', async () => {
  const { store, net } = blank({ online: false });
  await store.load();
  open('#/', { store });
  expect(screen.queryByLabelText('Vorname')).toBeNull();
  await userEvent.click(btn('Noch einmal laden'));
  expect(await screen.findByText(/hat nicht geklappt/)).toBeTruthy();
  net.online = true;
  await userEvent.click(btn('Noch einmal laden'));
  expect(await screen.findByLabelText('Vorname')).toBeTruthy();
});
test('Name in den Einstellungen ändern', async () => {
  const { store } = open('#/einstellungen');
  await userEvent.type(screen.getByLabelText('Vorname'), 'Kim');
  await userEvent.tab();
  expect(store.get('settings')[0].name).toBe('Kim');
});
describe('Plus-Knopf', () => {
  const add = async (name) => {
    await userEvent.click(btn('Eintragen'));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
  };
  test('Essen von Hand, auch zweimal hintereinander', async () => {
    const { store } = open('#/');
    for (const title of ['Suppe', 'Brot']) {
      await add(/Essen von Hand/);
      await userEvent.type(screen.getByLabelText('Name der Mahlzeit'), title);
      await userEvent.click(btn('Speichern'));
      expect(screen.queryByLabelText('Name der Mahlzeit')).toBeNull();
    }
    expect(store.get('meals').map((m) => [m.title, m.date])).toEqual([['Suppe', '2027-01-05'], ['Brot', '2027-01-05']]);
  });
  test('Essen sprechen oder Foto öffnet das Formular, Abbrechen schließt es', async () => {
    open('#/kalender');
    await add(/sprechen, Foto/);
    expect(screen.getByLabelText('Was hast du gegessen?')).toBeTruthy();
    await userEvent.click(btn('Abbrechen'));
    expect(window.location.hash).toBe('#/tag/2027-01-05/essen');
    expect(screen.queryByLabelText('Was hast du gegessen?')).toBeNull();
  });
  test('Sport und Einheit einsprechen', async () => {
    open('#/');
    await add(/Sport oder Sauna/);
    expect(screen.getByLabelText('Sportart')).toBeTruthy();
    await add(/Einheit einsprechen/);
    expect(screen.getByLabelText('Was hast du gemacht?')).toBeTruthy();
  });
  test('Sport speichern: erst nur das Formular, danach wieder der ganze Tag', async () => {
    const { store } = open('#/');
    await add(/Sport oder Sauna/);
    expect(screen.queryByRole('heading', { name: 'Kraft A' })).toBeNull();
    await userEvent.type(screen.getByLabelText('Sportart'), 'Tennis');
    await userEvent.type(screen.getByLabelText('Minuten'), '60');
    await userEvent.click(btn('Speichern'));
    expect(store.get('activities')).toMatchObject([{ name: 'Tennis', minutes: 60, date: '2027-01-05' }]);
    expect(screen.getByRole('heading', { name: 'Kraft A' })).toBeTruthy();
    expect(screen.getByText('Tennis')).toBeTruthy();
  });
  test('schließt mit Escape', async () => {
    open('#/');
    await userEvent.click(btn('Eintragen'));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
describe('Plus und Minus beim Satz', () => {
  const begin = async (exerciseId, sets = []) => {
    const id = '2027-01-05-strength_a';
    const store = makeStore({ sessions: [{ id, date: '2027-01-05', kind: 'strength_a', label: 'Kraft A', place: 'gym', items: [{ exerciseId, sets: 3 }], status: 'planned' }], sets });
    open(`#/einheit/${id}`, { store });
    await userEvent.click(btn('Los'));
    await userEvent.click(btn('Crosstrainer überspringen'));
    return store;
  };
  test('Gewicht in Schritten der Übung, nie unter 0', async () => {
    await begin('chest_press');
    const field = screen.getByLabelText('Gewicht in kg');
    const step = catalog.find((e) => e.id === 'chest_press').stepKg;
    await userEvent.click(btn('Gewicht mehr'));
    expect(field.value).toBe(String(step).replace('.', ','));
    await userEvent.click(btn('Gewicht weniger'));
    await userEvent.click(btn('Gewicht weniger'));
    expect(field.value).toBe('0');
  });
  test('Wiederholungen einzeln', async () => {
    const store = await begin('pushup');
    const field = screen.getByLabelText('Wiederholungen');
    const before = Number(field.value);
    await userEvent.click(btn('Anzahl mehr'));
    await userEvent.click(btn('Satz fertig'));
    expect(store.get('sets')[0].reps).toBe(before + 1);
  });
});
