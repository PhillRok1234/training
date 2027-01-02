import { act, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const btn = (name) => screen.getByRole('button', { name });

test('Tag mit Kraft A', () => {
  open('#/tag/2027-01-05');
  expect(screen.getByRole('heading', { name: 'Di 5. Januar' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Kraft A' })).toBeTruthy();
});
test('heute richtet sich nach Berlin', () => {
  open('#/tag', { now: () => new Date('2027-01-05T23:30:00Z') });
  expect(screen.getByRole('heading', { name: 'Mi 6. Januar' })).toBeTruthy();
});
test('zu Hause andere Übungen', async () => {
  const { store } = open('#/tag/2027-01-05');
  expect(screen.getByText('Rudern mit Bruststütze')).toBeTruthy();
  await userEvent.click(btn('Zu Hause'));
  expect(screen.queryByText('Rudern mit Bruststütze')).toBeNull();
  expect(screen.getByText('Rudern einarmig, abgestützt')).toBeTruthy();
  expect(store.get('sessions').find((s) => s.id === '2027-01-05-strength_a').place).toBe('home');
});
test('Beinpresse erst nach Freigabe', () => {
  open('#/tag/2027-01-05');
  expect(screen.queryByText('Beinpresse')).toBeNull();
  cleanup();
  open('#/tag/2027-01-05', { store: makeStore({ settings: { backOk: true } }) });
  expect(screen.getByText('Beinpresse')).toBeTruthy();
});
test('Kreatin gesperrt, nach Freigabe abhakbar', async () => {
  open('#/tag/2027-01-05/supplements');
  expect(screen.getByRole('checkbox', { name: /Kreatin.*Erst nach Freigabe in den Einstellungen/ })).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: /Kreatin/ }).disabled).toBe(true);
  cleanup();
  const { store } = open('#/tag/2027-01-05/supplements', { store: makeStore({ settings: { creatineOk: true } }) });
  await userEvent.click(screen.getByRole('checkbox', { name: /Kreatin/ }));
  expect(store.get('supplementLog')).toEqual([{ id: '2027-01-05-creatine', date: '2027-01-05', item: 'creatine', taken: true }]);
  await userEvent.click(screen.getByRole('checkbox', { name: /Kreatin/ }));
  expect(store.get('supplementLog')[0].taken).toBe(false);
});
test('Omega-3 ist sofort abhakbar', async () => {
  const { store } = open('#/tag/2027-01-05/supplements');
  await userEvent.click(screen.getByRole('checkbox', { name: /Omega-3/ }));
  expect(store.get('supplementLog')).toEqual([{ id: '2027-01-05-omega3', date: '2027-01-05', item: 'omega3', taken: true }]);
});
test('Probiotika ist sofort abhakbar', async () => {
  const { store } = open('#/tag/2027-01-05/supplements');
  await userEvent.click(screen.getByRole('checkbox', { name: /Probiotika/ }));
  expect(store.get('supplementLog')).toEqual([{ id: '2027-01-05-probiotics', date: '2027-01-05', item: 'probiotics', taken: true }]);
});
test.each([[/Magnesium/, 'magnesiumOk', 'magnesium'], [/Vitamin D/, 'vitaminDOk', 'vitaminD']])('%s gesperrt bis zur Freigabe nach dem Bluttest', async (name, key, item) => {
  open('#/tag/2027-01-05/supplements');
  expect(screen.getByRole('checkbox', { name }).disabled).toBe(true);
  expect(screen.getByRole('checkbox', { name }).closest('label').textContent).toContain('Erst nach dem Bluttest');
  cleanup();
  open('#/einstellungen/freigaben');
  await userEvent.click(screen.getByRole('checkbox', { name }));
  cleanup();
  const { store } = open('#/tag/2027-01-05/supplements', { store: makeStore({ settings: { [key]: true } }) });
  await userEvent.click(screen.getByRole('checkbox', { name }));
  expect(store.get('supplementLog')[0]).toMatchObject({ item, taken: true });
});
test('Freigabe in den Einstellungen wird gespeichert', async () => {
  const { store } = open('#/einstellungen/freigaben');
  await userEvent.click(screen.getByRole('checkbox', { name: /Magnesium/ }));
  await userEvent.click(screen.getByRole('checkbox', { name: /Vitamin D/ }));
  expect(store.get('settings')[0]).toMatchObject({ magnesiumOk: true, vitaminDOk: true, creatineOk: false });
});
test('Verschieben warnt vor zwei Krafttagen', async () => {
  const { store } = open('#/tag/2027-01-05');
  await userEvent.click(btn('Verschieben'));
  const input = screen.getByLabelText('Neuer Tag');
  await userEvent.clear(input);
  await userEvent.type(input, '2027-01-06');
  await userEvent.click(btn('Übernehmen'));
  expect(screen.getByText('Zwei Krafttage hintereinander. Trotzdem verschieben?')).toBeTruthy();
  const date = () => store.get('sessions').find((s) => s.id === '2027-01-05-strength_a').date;
  expect(date()).toBe('2027-01-05');
  await userEvent.click(btn('Trotzdem verschieben'));
  expect(date()).toBe('2027-01-06');
});
test('nach Mitternacht beendet zählt zum geplanten Tag', async () => {
  const { store } = open('#/tag/2027-01-05', { now: () => new Date('2027-01-06T00:20:00+01:00') });
  await userEvent.click(btn('Als erledigt markieren'));
  expect(store.get('sessions').find((s) => s.id === '2027-01-05-strength_a')).toMatchObject({ date: '2027-01-05', status: 'done' });
  await userEvent.click(screen.getByRole('link', { name: 'Kalender' }));
  expect(screen.getByRole('link', { name: '5. Januar, Kraft A, erledigt' })).toBeTruthy();
  expect(screen.getByRole('link', { name: '6. Januar, Lockeres Cardio, Rückenblock, Dehnen' })).toBeTruthy();
});
test('Kalender: Tag öffnen', async () => {
  open('#/tag/2027-01-05');
  await userEvent.click(screen.getByRole('link', { name: 'Kalender' }));
  await userEvent.click(screen.getByRole('link', { name: '15. Januar, Kraft B, Dehnen' }));
  expect(await screen.findByRole('heading', { name: 'Fr 15. Januar' })).toBeTruthy();
});
test('Dehnen an jedem Tag ergänzbar, aber nur einmal', async () => {
  open('#/tag/2027-01-05');
  await userEvent.click(btn('Dehnen ergänzen'));
  expect(screen.getByRole('heading', { name: 'Dehnen' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Dehnen ergänzen' })).toBeNull();
});
test('freier Tag', () => {
  open('#/tag/2027-01-14', { now: () => new Date('2027-01-14T09:00:00+01:00') });
  expect(screen.getByText('Heute ist nichts geplant.')).toBeTruthy();
  cleanup();
  open('#/tag/2027-01-14');
  expect(screen.getByText('An diesem Tag ist nichts geplant.')).toBeTruthy();
});
test('Einstellungen: Komma beim Gewicht, Freigaben', async () => {
  const { store } = open('#/einstellungen');
  await userEvent.type(screen.getByLabelText('Gewicht in kg'), '81,5');
  await userEvent.tab();
  await userEvent.click(screen.getByRole('link', { name: 'Freigaben' }));
  await userEvent.click(screen.getByRole('checkbox', { name: /Schwere Beinübungen/ }));
  expect(store.get('settings')[0]).toMatchObject({ weightKg: 81.5, backOk: true });
});
test('unlesbares Gewicht wird nicht gespeichert', async () => {
  const { store } = open('#/einstellungen');
  await userEvent.type(screen.getByLabelText('Gewicht in kg'), 'abc');
  await userEvent.tab();
  expect(screen.getByRole('alert').textContent).toBe('Bitte eine Zahl eingeben.');
  expect(store.get('settings')[0].weightKg).toBe(null);
});
test('Abmelden gesperrt, solange etwas nicht übertragen ist', () => {
  const store = makeStore();
  store.pending = () => 2;
  open('#/einstellungen', { store });
  expect(btn('Abmelden').disabled).toBe(true);
  expect(screen.getByText('2 Einträge sind noch nicht übertragen.')).toBeTruthy();
});
test('Einstellungen vor dem Laden geöffnet: Antippen löscht das Gewicht nicht', async () => {
  const { store } = open('#/einstellungen');
  await act(async () => { await store.put('settings', { ...store.get('settings')[0], weightKg: 85 }); });
  expect(screen.getByLabelText('Gewicht in kg').value).toBe('85');
  await userEvent.click(screen.getByLabelText('Gewicht in kg'));
  await userEvent.tab();
  expect(store.get('settings')[0].weightKg).toBe(85);
});

test('Rückenblock steht vor dem Dehnen', () => {
  open('#/tag/2027-01-04');
  const names = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(names.slice(0, 3)).toEqual(['Intervalle', 'Rückenblock', 'Dehnen']);
});
test('Rückenblock läuft mit eigenem Hinweis', () => {
  open('#/einheit/2027-01-04-core');
  expect(screen.getByText(/Zieht es im Rücken oder ins Bein, auslassen/)).toBeTruthy();
  expect(screen.getByText(/Dauer 8 Min/)).toBeTruthy();
});
test('Einstellungen: Geburtsjahr, Formel und eigenes Ziel', async () => {
  const { store } = open('#/einstellungen', { store: makeStore({ settings: { weightKg: 80, heightCm: 180 } }) });
  await userEvent.type(screen.getByLabelText('Geburtsjahr'), '1987');
  await userEvent.click(btn('Mann'));
  const kcal = screen.getByLabelText('Kalorien am Tag');
  expect(kcal.placeholder).toBe('2950');
  await userEvent.type(kcal, '2500');
  await userEvent.tab();
  expect(store.get('settings')[0]).toMatchObject({ birthYear: 1987, sex: 'm', kcalTarget: 2500 });
});
test('Einstellungen: unmögliches Geburtsjahr wird nicht gespeichert', async () => {
  const { store } = open('#/einstellungen');
  await userEvent.type(screen.getByLabelText('Geburtsjahr'), '84');
  await userEvent.tab();
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(store.get('settings')[0].birthYear ?? null).toBeNull();
});
describe('Nacht im Hintergrund', () => {
  const wake = () => act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  const night = (hash) => {
    let time = '2027-01-05T21:00:00+01:00';
    const r = open(hash, { now: () => new Date(time) });
    return { ...r, morning: () => { time = '2027-01-06T08:00:00+01:00'; return wake(); } };
  };
  test('Heute springt auf den neuen Tag', async () => {
    const { morning } = night('#/tag/2027-01-05');
    await morning();
    expect(window.location.hash).toBe('#/tag/2027-01-06');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/6\. Januar/);
  });
  test('bewusst geöffneter Tag bleibt', async () => {
    const { morning } = night('#/tag/2027-01-04');
    await morning();
    expect(window.location.hash).toBe('#/tag/2027-01-04');
    expect(screen.queryByText(/nicht mehr heute/)).toBeNull();
  });
  test('offener Eintrag bleibt stehen, mit Hinweis', async () => {
    const { morning } = night('#/tag/2027-01-05/essen');
    await userEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    await userEvent.type(screen.getByLabelText('Name der Mahlzeit'), 'Suppe');
    await morning();
    expect(screen.getByLabelText('Name der Mahlzeit').value).toBe('Suppe');
    expect(screen.getByText(/nicht mehr heute/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Zu heute' }).getAttribute('href')).toBe('#/tag/2027-01-06');
  });
});
test('ergänztes Dehnen ist freiwillig', async () => {
  const { store } = open('#/tag/2027-01-05');
  await userEvent.click(btn('Dehnen ergänzen'));
  expect(store.get('sessions').find((s) => s.id === '2027-01-05-stretch').optional).toBe(true);
});
