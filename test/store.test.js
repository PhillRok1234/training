import { createStore } from '../src/lib/store.js';

const row = { id: 'a', reps: 8 };
let net, remote, storage, store;
beforeEach(() => {
  net = true;
  const db = new Map();
  remote = {
    upsert: vi.fn(async (t, r) => { if (!net) throw new TypeError('Failed to fetch'); db.set(`${t}/${r.id}`, r); }),
    fetchAll: async (t) => { if (!net) throw new TypeError('Failed to fetch'); return [...db].filter(([k]) => k.startsWith(`${t}/`)).map(([, v]) => v); },
    rows: (t) => [...db].filter(([k]) => k.startsWith(`${t}/`)).map(([, v]) => v),
  };
  const m = new Map();
  storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  store = createStore({ remote, storage });
});

test('ohne Netz sofort sichtbar und vorgemerkt', async () => {
  net = false;
  await store.put('sets', row);
  expect(store.get('sets')).toContainEqual(row);
  expect(store.pending()).toBe(1);
});
test('überlebt Neustart und wird dann gesendet', async () => {
  net = false;
  await store.put('sets', row);
  const again = createStore({ remote, storage });
  expect(again.pending()).toBe(1);
  expect(again.get('sets')).toEqual([row]);
  net = true;
  await again.flush();
  expect(again.pending()).toBe(0);
  expect(remote.rows('sets')).toEqual([row]);
});
test('zweimal senden, eine Zeile', async () => {
  await store.put('sets', row);
  await store.put('sets', row);
  await store.flush();
  expect(remote.rows('sets')).toHaveLength(1);
});
test('Laden überschreibt Vorgemerktes nicht', async () => {
  await store.put('sets', row);
  await store.flush();
  net = false;
  await store.put('sets', { ...row, reps: 9 });
  await store.load();
  expect(store.get('sets')[0].reps).toBe(9);
  net = true;
  await store.load();
  expect(store.get('sets')[0].reps).toBe(9);
  expect(remote.rows('sets')[0].reps).toBe(9);
});
test('Änderung während des Sendens geht nicht verloren', async () => {
  let release;
  const real = remote.upsert.getMockImplementation();
  remote.upsert.mockImplementationOnce(async (t, r) => { await new Promise((ok) => { release = ok; }); return real(t, r); });
  const first = store.put('sets', row);
  const second = store.put('sets', { ...row, reps: 10 });
  release();
  await Promise.all([first, second]);
  await store.flush();
  expect(remote.rows('sets')[0].reps).toBe(10);
  expect(store.pending()).toBe(0);
});
test('eine abgelehnte Zeile blockiert die anderen nicht und bleibt erhalten', async () => {
  const real = remote.upsert.getMockImplementation();
  remote.upsert.mockImplementation(async (t, r) => { if (r.id === 'bad') throw Object.assign(new Error('nein'), { rejected: true }); return real(t, r); });
  await store.put('sets', { id: 'bad' });
  await store.put('sets', row);
  await store.flush();
  expect(remote.rows('sets')).toEqual([row]);
  expect(store.pending()).toBe(1);
});
test('Reihenfolge: Einheit vor ihren Sätzen', async () => {
  net = false;
  await store.put('sessions', { id: 's' });
  await store.put('sets', row);
  net = true;
  remote.upsert.mockClear();
  await store.flush();
  expect(remote.upsert.mock.calls.map((c) => c[0])).toEqual(['sessions', 'sets']);
});
test('Beobachter erfahren Änderungen', async () => {
  const fn = vi.fn();
  const off = store.subscribe(fn);
  await store.put('sets', row);
  expect(fn).toHaveBeenCalled();
  off(); fn.mockClear();
  await store.put('sets', { ...row, reps: 1 });
  expect(fn).not.toHaveBeenCalled();
});
test('Laden holt auch Essen und Aktivitäten', async () => {
  await remote.upsert('meals', { id: 'm' });
  await remote.upsert('activities', { id: 'x' });
  await store.load();
  expect([store.get('meals'), store.get('activities')]).toEqual([[{ id: 'm' }], [{ id: 'x' }]]);
});
test('Abmelden leert den lokalen Speicher', async () => {
  await store.put('sets', row);
  store.clear();
  expect(store.get('sets')).toEqual([]);
  expect(createStore({ remote, storage }).get('sets')).toEqual([]);
});
test('Satz, der während des Ladens entsteht, bleibt sichtbar', async () => {
  const real = remote.fetchAll;
  remote.fetchAll = async (t) => { const rows = await real(t); if (t === 'sets') await store.put('sets', row); return rows; };
  await store.load();
  expect(store.get('sets')).toEqual([row]);
});
test('laufende Einheit überlebt Neustart, Speichern und Laden, wird aber nicht gesendet', async () => {
  store.setRun('s1', { startedAt: 5 });
  await store.put('sets', row);
  await store.load();
  expect(createStore({ remote, storage }).run('s1')).toEqual({ startedAt: 5 });
  expect(store.pending()).toBe(0);
  store.setRun('s1', null);
  expect(createStore({ remote, storage }).run('s1')).toEqual({});
});
test('voller Gerätespeicher: Satz wird trotzdem gesendet', async () => {
  storage.setItem = () => { throw new Error('voll'); };
  await store.put('sets', row);
  expect(remote.rows('sets')).toEqual([row]);
});
test('zwei gleichzeitige Ladevorgänge verlieren keinen neuen Satz', async () => {
  const real = remote.fetchAll;
  const gates = [];
  remote.fetchAll = async (t) => { const rows = await real(t); if (t === 'sets') await new Promise((ok) => gates.push(ok)); return rows; };
  const first = store.load();
  await new Promise((ok) => setTimeout(ok));
  const second = store.load();
  await new Promise((ok) => setTimeout(ok));
  await store.put('sets', row);
  gates.reverse().forEach((ok) => ok());
  await Promise.all([first, second]);
  expect(store.get('sets')).toEqual([row]);
});
test('gelöschte Sätze sind weg, gehen aber hinaus', async () => {
  await store.put('sets', row);
  await store.put('sets', { ...row, deleted: true });
  expect(store.get('sets')).toEqual([]);
  expect(remote.rows('sets')).toEqual([{ ...row, deleted: true }]);
});
test('eine geänderte Einheit bleibt im Ausgangskorb vor ihren Sätzen', async () => {
  net = false;
  await store.put('sessions', { id: 's', status: 'planned' });
  await store.put('sets', row);
  await store.put('sessions', { id: 's', status: 'done' });
  net = true;
  remote.upsert.mockClear();
  await store.flush();
  expect(remote.upsert.mock.calls.map(([t, r]) => [t, r.status])).toEqual([['sessions', 'done'], ['sets', undefined]]);
});

test('jedes Konto hat auf dem Gerät seinen eigenen Bestand, Vorgemerktes bleibt beim Besitzer', async () => {
  store.claim('anna');
  net = false;
  await store.put('sets', row);
  store.claim('ben');
  expect(store.get('sets')).toEqual([]);
  net = true;
  await store.flush();
  expect(remote.upsert.mock.calls.filter(([, r]) => r.userId === 'ben')).toEqual([]);
  store.claim('anna');
  expect(store.get('sets')).toEqual([row]);
  await store.flush();
  expect(remote.rows('sets')).toEqual([{ ...row, userId: 'anna' }]);
});
test('der Bestand von vor den Konten geht an das erste angemeldete Konto', async () => {
  await store.put('sets', row);
  store.claim('anna');
  expect(store.get('sets')).toEqual([row]);
  store.claim('ben');
  expect(store.get('sets')).toEqual([]);
});
test('dasselbe Konto erneut: nichts ändert sich, auch nach einem Neustart', async () => {
  store.claim('anna');
  await store.put('sets', row);
  const again = createStore({ remote, storage });
  again.claim('anna');
  expect(again.get('sets')).toEqual([row]);
});
test('Laden, das beim Kontowechsel noch läuft, landet nicht im anderen Konto', async () => {
  store.claim('anna');
  await store.put('sets', row);
  const real = remote.fetchAll;
  const gates = [];
  remote.fetchAll = async (t) => { const rows = await real(t); await new Promise((ok) => gates.push(ok)); return rows; };
  const slow = store.load();
  await new Promise((ok) => setTimeout(ok));
  store.claim('ben');
  gates.forEach((ok) => ok());
  expect(await slow).toBe(false);
  expect(store.get('sets')).toEqual([]);
  expect(store.loaded()).toBe(false);
});
test('nach dem Kontowechsel startet sofort ein eigenes Laden', async () => {
  store.claim('anna');
  remote.fetchAll = () => new Promise(() => {});
  store.load();
  await new Promise((ok) => setTimeout(ok));
  store.claim('ben');
  remote.fetchAll = async () => [];
  expect(await store.load()).toBe(true);
});
test('weiß, ob schon einmal vollständig geladen wurde', async () => {
  net = false;
  await store.load();
  expect(store.loaded()).toBe(false);
  net = true;
  await store.load();
  expect(createStore({ remote, storage }).loaded()).toBe(true);
});
