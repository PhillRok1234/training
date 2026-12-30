// @vitest-environment node
import { createHandler } from '../supabase/functions/analyze/handler.js';
import { createHttp, createTakeCall } from '../supabase/functions/analyze/http.js';
import { buildRequest } from '../supabase/functions/analyze/prompt.js';

const skyr = { name: 'Skyr', amount: '200 g', kcal: 126, proteinG: 22, carbsG: 8, fatG: 0.4 };
const meal = { title: 'Skyr', items: [skyr], question: null };
const press = { type: 'strength', exerciseId: 'leg_curl', name: 'Beinbeuger', sets: [{ weightKg: 40, reps: 10, seconds: null }] };
const says = (value, stop = 'end_turn') => ({ stop_reason: stop, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }] });
const setup = (answer = says(meal), allowed = true) => {
  const takeCall = vi.fn(async () => allowed);
  const askClaude = vi.fn(async () => { if (answer instanceof Error) throw answer; return answer; });
  return { takeCall, askClaude, run: createHandler({ takeCall, askClaude }) };
};
const text = { mode: 'meal', text: '200 g Skyr' };
beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test('liefert den Vorschlag', async () => expect(await setup().run(text)).toEqual({ status: 200, body: meal }));

test.each([
  ['leer', { mode: 'meal' }], ['nur Leerzeichen', { mode: 'meal', text: '  ' }], ['zu lang', { mode: 'meal', text: 'x'.repeat(2001) }],
  ['falsche Art', { mode: 'x', text: 'a' }], ['kein Objekt', null],
  ['Bild zu groß', { mode: 'meal', image: { mediaType: 'image/jpeg', data: 'A'.repeat(2_000_001) } }],
  ['Bild kein JPEG', { mode: 'meal', image: { mediaType: 'image/svg+xml', data: 'AAAA' } }],
  ['Bild kein Base64', { mode: 'meal', image: { mediaType: 'image/jpeg', data: '<x>' } }],
  ['Übungen kaputt', { mode: 'log', text: 'a', exercises: 'alle' }],
  ['Antwort zu lang', { ...text, question: 'Wie viel?', answer: 'x'.repeat(501) }],
])('ungültige Eingabe (%s) kostet nichts', async (_, body) => {
  const s = setup();
  expect(await s.run(body)).toEqual({ status: 400, body: { error: 'input' } });
  expect(s.takeCall).not.toHaveBeenCalled();
});
test('Tagesgrenze erreicht: Claude wird nicht gefragt', async () => {
  const s = setup(says(meal), false);
  expect(await s.run(text)).toEqual({ status: 429, body: { error: 'limit' } });
  expect(s.askClaude).not.toHaveBeenCalled();
});
test.each([
  ['Ablehnung', says(meal, 'refusal')], ['abgeschnitten', says(meal, 'max_tokens')], ['kein JSON', says('hallo')], ['falsche Form', says({ title: 'x' })],
  ['negative Werte', says({ ...meal, items: [{ ...skyr, kcal: -1 }] })], ['unmöglich viel', says({ ...meal, items: [{ ...skyr, kcal: 5001 }] })],
  ['Ausnahme', new Error('geheimer Text')],
])('%s ergibt 502 ohne Einzelheiten', async (_, answer) =>
  expect(await setup(answer).run(text)).toEqual({ status: 502, body: { error: 'ai' } }));
test('nichts erkannt', async () =>
  expect(await setup(says({ title: '', items: [], question: null })).run(text)).toEqual({ status: 422, body: { error: 'nothing_found' } }));
test('nichts erkannt, aber Rückfrage: weiter', async () =>
  expect((await setup(says({ title: '', items: [], question: 'Wie viel?' })).run(text)).status).toBe(200));
test('nach einer Antwort nie eine zweite Rückfrage', async () => {
  const r = await setup(says({ ...meal, question: 'Und noch?' })).run({ ...text, question: 'Wie viel?', answer: '200 g' });
  expect(r.body.question).toBeNull();
});

const log = { mode: 'log', text: 'Beinbeuger dreimal zehn mit 40', exercises: [{ id: 'leg_curl', name: 'Beinbeuger-Maschine', perHand: false }] };
const logged = (...entries) => setup(says({ entries, question: null })).run(log);
test('Einsprechen: bekannte Übung bleibt zugeordnet', async () => expect((await logged(press)).body.entries[0].exerciseId).toBe('leg_curl'));
test('Einsprechen: erfundene Zuordnung fällt weg, Name bleibt', async () =>
  expect((await logged({ ...press, exerciseId: 'gibtsnicht' })).body.entries[0]).toMatchObject({ exerciseId: null, name: 'Beinbeuger' }));
test('Einsprechen: Sauna und Sport', async () => {
  const sauna = { type: 'sauna', rounds: 3, minutes: 12, tempC: 85 };
  const sport = { type: 'sport', name: 'Tennis', minutes: null, intensity: null, hardMinutes: null };
  expect((await logged(sauna, sport)).body.entries).toEqual([sauna, sport]);
});
test.each([[{ ...press, sets: [{ weightKg: 900, reps: 10, seconds: null }] }], [{ type: 'sauna', rounds: 99, minutes: 12, tempC: 85 }], [{ type: 'yoga' }]])(
  'Einsprechen: Unsinn ergibt 502 (%#)', async (entry) => expect((await logged(entry)).status).toBe(502));
test('Einsprechen: Übung ohne Sätze wird zur Nachfrage im Formular', async () => {
  const r = await logged(press, { ...press, exerciseId: null, name: 'Rudern', sets: [] });
  expect(r.status).toBe(200);
  expect(r.body.entries[0].sets).toEqual(press.sets);
  expect(r.body.entries[1].sets).toEqual([{ weightKg: null, reps: null, seconds: null }]);
});

test('Anfrage an Claude: Modell, Aufwand, festes Format, Bild vor Text', () => {
  const r = buildRequest({ mode: 'meal', text: 'mit Honig', image: { mediaType: 'image/jpeg', data: 'AAAA' } });
  expect(r).toMatchObject({ model: 'claude-opus-5-5', max_tokens: 16000, fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'], output_config: { effort: 'low', format: { type: 'json_schema' } } });
  expect(r.messages[0].content.map((c) => c.type)).toEqual(['image', 'text']);
  expect(r).not.toHaveProperty('temperature');
});
test('alle Objekte im Format sind geschlossen und vollständig', () => {
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'object') {
      expect(n.additionalProperties).toBe(false);
      expect(n.required).toEqual(Object.keys(n.properties));
    }
    Object.values(n).forEach(walk);
  };
  for (const mode of ['meal', 'log']) walk(buildRequest({ mode, text: 'a' }).output_config.format.schema);
});
test('Antwort auf die Rückfrage steht in der Anfrage', () => {
  const t = buildRequest({ ...text, question: 'Wie viel?', answer: 'Einen Becher' }).messages[0].content.at(-1).text;
  expect(t).toContain('Wie viel?');
  expect(t).toContain('Einen Becher');
});

const ORIGIN = 'https://phillrok1234.github.io';
const req = (more = {}, headers = {}) => new Request('https://x/analyze', { method: 'POST', body: JSON.stringify(text), headers: { origin: ORIGIN, authorization: 'Bearer t', ...headers }, ...more });
const http = (handler = async () => ({ status: 200, body: meal })) => createHttp(() => handler);
test('Vorabfrage des Browsers', async () => {
  const r = await http()(new Request('https://x', { method: 'OPTIONS', headers: { origin: ORIGIN } }));
  expect(r.status).toBe(204);
  expect(r.headers.get('access-control-allow-origin')).toBe(ORIGIN);
  expect(r.headers.get('access-control-allow-headers')).toMatch(/authorization.*apikey.*content-type/);
});
test('fremde Seite bekommt keine Freigabe', async () =>
  expect((await http()(req({}, { origin: 'https://boese.example' }))).headers.get('access-control-allow-origin')).toBeNull());
test('ohne Anmeldung 401', async () => {
  const handler = vi.fn();
  const r = new Request('https://x', { method: 'POST', body: '{}' });
  expect((await http(handler)(r)).status).toBe(401);
  expect(handler).not.toHaveBeenCalled();
});
test('kaputtes JSON 400, GET 405', async () => {
  expect((await http()(req({ body: '{' }))).status).toBe(400);
  expect((await http()(new Request('https://x', { headers: { authorization: 'Bearer t' } }))).status).toBe(405);
});
test('Antwort kommt als JSON durch', async () => expect(await (await http()(req())).json()).toEqual(meal));
test('Zähler reicht die Anmeldung weiter', async () => {
  const fetch = vi.fn(async () => new Response('true', { status: 200 }));
  expect(await createTakeCall({ fetch, url: 'https://db', key: 'pk' })('Bearer t')()).toBe(true);
  expect(fetch).toHaveBeenCalledWith('https://db/rest/v1/rpc/take_ai_call', expect.objectContaining({ headers: expect.objectContaining({ authorization: 'Bearer t', apikey: 'pk' }) }));
});
test.each([[401, 401, 'auth'], [403, 401, 'auth'], [500, 502, 'ai']])('Datenbank meldet %i: Antwort %i', async (db, status, error) => {
  const takeCall = createTakeCall({ fetch: async () => new Response('{}', { status: db }), url: 'u', key: 'k' })('Bearer t');
  expect(await createHandler({ takeCall, askClaude: vi.fn() })(text)).toEqual({ status, body: { error } });
});
test('zu große Anfrage wird gar nicht erst gelesen', async () => {
  const handler = vi.fn();
  const big = req({}, { 'content-length': '3000001' });
  expect((await http(handler)(big)).status).toBe(413);
  expect(handler).not.toHaveBeenCalled();
  expect(big.bodyUsed).toBe(false);
});
