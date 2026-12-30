import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { open, makeStore } from './helpers.jsx';

afterEach(cleanup);
const DAY = '#/tag/2027-01-05/essen';
const btn = (name) => screen.getByRole('button', { name });
const click = (name) => userEvent.click(btn(name));
const field = (name) => screen.getByLabelText(name);
const body = { weightKg: 80, heightCm: 180, birthYear: 1987, sex: 'm' };
const skyr = { name: 'Skyr', amount: '200 g', kcal: 126, proteinG: 22, carbsG: 8, fatG: 0.4 };
const found = (more) => ({ title: 'Skyr', items: [skyr], question: null, ...more });
const row = (more) => ({ id: 'm1', date: '2027-01-05', title: 'Skyr', source: 'text', items: [skyr], kcal: 126, proteinG: 22, carbsG: 8, fatG: 0.4, eatenAt: '2027-01-05T08:00:00Z', deleted: false, ...more });
const fails = (code) => Object.assign(new Error(code), { code });
const start = (analyze, more) => open(DAY, { ai: { analyze, ...more } });
const enter = async (text) => {
  await click('Essen eintragen');
  await userEvent.type(field('Was hast du gegessen?'), text);
  await click('Auswerten');
};

test('Vorschlag wird erst nach Speichern übernommen', async () => {
  const analyze = vi.fn(async () => found());
  const { store } = start(analyze);
  await enter('200 g Skyr');
  expect(analyze).toHaveBeenCalledWith({ mode: 'meal', text: '200 g Skyr' });
  expect(store.get('meals')).toEqual([]);
  await click('Speichern');
  expect(store.get('meals')).toHaveLength(1);
  expect(store.get('meals')[0]).toMatchObject({ date: '2027-01-05', title: 'Skyr', source: 'text', kcal: 126, proteinG: 22, deleted: false });
});
test('Doppeltippen speichert einmal', async () => {
  const { store } = start(async () => found());
  await enter('Skyr');
  const save = btn('Speichern');
  await act(async () => { save.click(); save.click(); });
  expect(store.get('meals')).toHaveLength(1);
});
test('geänderte Menge rechnet um, geänderte kcal gelten', async () => {
  const { store } = start(async () => found({ items: [skyr, { ...skyr, name: 'Honig', amount: '20 g', kcal: 60, proteinG: 0 }] }));
  await enter('Skyr mit Honig');
  fireEvent.change(field('Menge Skyr'), { target: { value: '400 g' } });
  expect(field('kcal Skyr').value).toBe('252');
  fireEvent.change(field('kcal Honig'), { target: { value: '80' } });
  await click('Speichern');
  expect(store.get('meals')[0]).toMatchObject({ kcal: 332, proteinG: 44 });
});
test('unlesbare Zahl wird nicht gespeichert', async () => {
  const { store } = start(async () => found());
  await enter('Skyr');
  fireEvent.change(field('kcal Skyr'), { target: { value: 'viel' } });
  await click('Speichern');
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(store.get('meals')).toEqual([]);
});
test('Rückfrage: Antwort geht mit zurück', async () => {
  const analyze = vi.fn(async (b) => found({ question: b.answer ? null : 'Wie viel Skyr?' }));
  start(analyze);
  await enter('Skyr');
  await userEvent.type(field('Wie viel Skyr?'), 'Ein Becher');
  await click('Antworten');
  expect(analyze).toHaveBeenLastCalledWith({ mode: 'meal', text: 'Skyr', question: 'Wie viel Skyr?', answer: 'Ein Becher' });
  expect(btn('Speichern')).toBeTruthy();
});
test('Rückfrage überspringen nimmt die Schätzung', async () => {
  const analyze = vi.fn(async () => found({ question: 'Wie viel Skyr?' }));
  start(analyze);
  await enter('Skyr');
  await click('Schätzung nehmen');
  expect(btn('Speichern')).toBeTruthy();
  expect(analyze).toHaveBeenCalledTimes(1);
});
test('ohne Netz bleiben Text und Foto, noch einmal geht', async () => {
  let net = false;
  const analyze = vi.fn(async () => { if (!net) throw fails('offline'); return found(); });
  start(analyze);
  await click('Essen eintragen');
  await userEvent.upload(field('Foto aufnehmen'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
  await userEvent.type(field('Was hast du gegessen?'), 'mit Honig');
  await click('Auswerten');
  expect(screen.getByRole('alert').textContent).toMatch(/Keine Verbindung/);
  expect(field('Was hast du gegessen?').value).toBe('mit Honig');
  expect(screen.getByText('Foto ist dabei')).toBeTruthy();
  net = true;
  await click('Noch einmal');
  expect(analyze).toHaveBeenLastCalledWith({ mode: 'meal', text: 'mit Honig', image: { mediaType: 'image/jpeg', data: 'AAAA' } });
  expect(btn('Speichern')).toBeTruthy();
});
test('Foto wird als Foto vermerkt', async () => {
  const { store } = start(async () => found());
  await click('Essen eintragen');
  await userEvent.upload(field('Foto wählen'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
  await click('Auswerten');
  await click('Speichern');
  expect(store.get('meals')[0].source).toBe('photo');
});
test('unlesbares Foto', async () => {
  start(vi.fn(), { shrink: async () => { throw new Error('kaputt'); } });
  await click('Essen eintragen');
  await userEvent.upload(field('Foto wählen'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
  expect(screen.getByRole('alert').textContent).toMatch(/Foto/);
});
test('Tagesgrenze', async () => {
  start(async () => { throw fails('limit'); });
  await enter('Skyr');
  expect(screen.getByRole('alert').textContent).toBe('Heute sind alle 30 Analysen verbraucht. Du kannst Werte von Hand eintragen.');
});
test('Einsprechen füllt das Textfeld', async () => {
  let say; let end;
  const speech = { available: true, listen: (t, e) => { say = t; end = e; }, stop: () => end(null) };
  const { store } = start(async () => found(), { speech });
  await click('Essen eintragen');
  await click('Einsprechen');
  act(() => say('200 g Skyr'));
  expect(field('Was hast du gegessen?').value).toBe('200 g Skyr');
  await click('Aufnahme beenden');
  await click('Auswerten');
  await click('Speichern');
  expect(store.get('meals')[0].source).toBe('voice');
});
test('ohne Spracherkennung Hinweis auf die Tastatur', async () => {
  start(vi.fn());
  await click('Essen eintragen');
  expect(screen.queryByRole('button', { name: 'Einsprechen' })).toBeNull();
  expect(screen.getByText(/Mikrofon auf der Tastatur/)).toBeTruthy();
});
test('nach Mitternacht zählt der geöffnete Tag', async () => {
  const { store } = open(DAY, { now: () => new Date('2027-01-06T00:20:00+01:00'), ai: { analyze: async () => found() } });
  await enter('Skyr');
  await click('Speichern');
  expect(store.get('meals')[0].date).toBe('2027-01-05');
});
test('von Hand ohne KI', async () => {
  const { store } = open(DAY);
  await click('Von Hand');
  await userEvent.type(field('Name der Mahlzeit'), 'Shake');
  await userEvent.type(field('kcal 1'), '120');
  await userEvent.type(field('Eiweiß 1'), '24,5');
  await click('Speichern');
  expect(store.get('meals')[0]).toMatchObject({ title: 'Shake', kcal: 120, proteinG: 24.5, carbsG: 0, fatG: 0 });
});
test('häufige Mahlzeit mit einem Tipp', async () => {
  const { store } = open(DAY, { store: makeStore({ meals: [row({ date: '2027-01-03' }), row({ id: 'm2', date: '2027-01-04' })] }) });
  await click('Nochmal: Skyr');
  expect(store.get('meals')).toHaveLength(3);
  expect(store.get('meals')[2]).toMatchObject({ date: '2027-01-05', source: 'repeat', kcal: 126 });
});
test('Löschen und zurückholen', async () => {
  const { store } = open(DAY, { store: makeStore({ settings: body, meals: [row()] }) });
  const bar = () => screen.getByRole('progressbar', { name: 'Eiweiß' }).getAttribute('aria-valuenow');
  expect(bar()).toBe('22');
  await click('Skyr löschen');
  expect(bar()).toBe('0');
  expect(store.get('meals')[0].deleted).toBe(true);
  await click('Rückgängig');
  expect(bar()).toBe('22');
});
test('gespeicherte Mahlzeit ändern behält die Zeile', async () => {
  const { store } = open(DAY, { store: makeStore({ meals: [row()] }) });
  await click('Skyr ändern');
  fireEvent.change(field('kcal Skyr'), { target: { value: '200' } });
  await click('Speichern');
  expect(store.get('meals')).toHaveLength(1);
  expect(store.get('meals')[0]).toMatchObject({ id: 'm1', kcal: 200, eatenAt: '2027-01-05T08:00:00Z' });
});
test('ohne Körperangaben Hinweis statt Balken', () => {
  open(DAY);
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.getByRole('link', { name: 'Für dein Tagesziel fehlt noch: Größe, Gewicht, Geburtsjahr, Rechenformel' }).getAttribute('href')).toBe('#/einstellungen');
});
test('Hinweis nennt nur, was wirklich fehlt', () => {
  open(DAY, { store: makeStore({ settings: { ...body, sex: null } }) });
  expect(screen.getByRole('link', { name: 'Für dein Tagesziel fehlt noch: Rechenformel' })).toBeTruthy();
});
test('Eiweißpulver sagt, was fehlt', () => {
  open('#/tag/2027-01-05/supplements', { store: makeStore({ settings: body, meals: [row({ proteinG: 88 })] }) });
  expect(screen.getByText('heute fehlen noch 40 g Eiweiß')).toBeTruthy();
  cleanup();
  open('#/tag/2027-01-05/supplements', { store: makeStore({ settings: body, meals: [row({ proteinG: 130 })] }) });
  expect(screen.getByText('heute nicht nötig')).toBeTruthy();
});
test('Doppeltippen auf Nochmal speichert eine Mahlzeit', async () => {
  const skyr = (n) => ({ id: `m${n}`, date: '2027-01-04', title: 'Skyr', source: 'text', items: [], kcal: 126, proteinG: 22, carbsG: 8, fatG: 0, eatenAt: `2027-01-04T0${n}:00:00Z`, deleted: false });
  const { store } = open('#/tag/2027-01-05/essen', { store: makeStore({ meals: [skyr(1), skyr(2)] }) });
  // Nach dem ersten Tippen liegt dort ein neuer Knopf, den der zweite Tipp trifft.
  await click('Nochmal: Skyr');
  await click('Nochmal: Skyr');
  expect(store.get('meals')).toHaveLength(3);
});
