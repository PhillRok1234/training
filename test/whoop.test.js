// @vitest-environment node
import { toDays, toWorkouts } from '../supabase/functions/whoop/map.js';
import { createDb } from '../supabase/functions/whoop/db.js';
import { createWhoopApi } from '../supabase/functions/whoop/api.js';
import { createHandler } from '../supabase/functions/whoop/handler.js';
import { createWhoop } from '../src/lib/whoop.js';

const cycle = (over) => ({ id: 93845, start: '2027-01-04T22:30:00.000Z', end: null, score_state: 'SCORED', step_count: 8123, score: { strain: 5.3, kilojoule: 8368 }, ...over });
const recovery = (over) => ({ cycle_id: 93845, sleep_id: 'sl1', score_state: 'SCORED', score: { recovery_score: 44, resting_heart_rate: 64, hrv_rmssd_milli: 31.813562 }, ...over });
const sleep = (over) => ({ id: 'sl1', cycle_id: 93845, nap: false, start: '2027-01-04T22:30:00.000Z', end: '2027-01-05T06:00:00.000Z', score_state: 'SCORED', score: { stage_summary: { total_light_sleep_time_milli: 14905851, total_slow_wave_sleep_time_milli: 6630370, total_rem_sleep_time_milli: 5879573 } }, ...over });
const workout = (over) => ({ id: 'ecfc6a15', sport_name: 'tennis', start: '2027-01-05T23:30:00.000Z', end: '2027-01-06T00:30:00.000Z', score_state: 'SCORED', score: { strain: 8.2, kilojoule: 1569.34, zone_durations: { zone_three_milli: 900000, zone_four_milli: 480000, zone_five_milli: 120000 } }, ...over });

describe('Umrechnung', () => {
  test('Tag ist der Tag des Aufwachens', () =>
    expect(toDays({ cycles: [cycle()], recoveries: [recovery()], sleeps: [sleep()] })).toEqual([
      { id: '2027-01-05', date: '2027-01-05', recovery: 44, resting_hr: 64, hrv_ms: 31.8, sleep_min: 457, steps: 8123, kcal: 2000 }]));
  test('noch nicht ausgewertet: leer statt falsch', () =>
    expect(toDays({ cycles: [cycle({ score_state: 'PENDING_SCORE', score: null, step_count: null })], recoveries: [recovery({ score_state: 'PENDING_SCORE', score: undefined })], sleeps: [sleep({ score_state: 'PENDING_SCORE', score: undefined })] })[0])
      .toEqual({ id: '2027-01-05', date: '2027-01-05', recovery: null, resting_hr: null, hrv_ms: null, sleep_min: null, steps: null, kcal: null }));
  test('ohne Schlaf zählt der Morgen nach dem Beginn, Mittagsschlaf nie', () =>
    expect(toDays({ cycles: [cycle()], recoveries: [], sleeps: [sleep({ nap: true, end: '2027-01-06T13:00:00Z' })] })[0]).toMatchObject({ date: '2027-01-05', sleep_min: null }));
  test('zwei Zyklen am selben Tag: der mit Erholung bleibt', () => {
    const days = toDays({ cycles: [cycle({ id: 2, start: '2027-01-05T05:00:00Z' }), cycle()], recoveries: [recovery()], sleeps: [sleep()] });
    expect(days).toHaveLength(1);
    expect(days[0].recovery).toBe(44);
  });
  test('Aktivität: Datum in Berlin, Zone 4 und 5, Kalorien', () =>
    expect(toWorkouts([workout()])).toEqual([{ id: 'ecfc6a15', date: '2027-01-06', start_at: '2027-01-05T23:30:00.000Z', end_at: '2027-01-06T00:30:00.000Z', sport: 'tennis', minutes: 60, hard_minutes: 10, kcal: 375, strain: 8.2 }]));
  test('nicht ausgewertete Aktivität fehlt, ohne Zonen bleibt hart leer', () => {
    expect(toWorkouts([workout({ score_state: 'PENDING_SCORE', score: null })])).toEqual([]);
    expect(toWorkouts([workout({ score: { strain: 1, kilojoule: 100 } })])[0].hard_minutes).toBeNull();
  });
});

const T0 = new Date('2027-01-05T09:00:00Z').getTime();
const MIN = 60_000;
const reply = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });

/** Nachgebautes Whoop: Tokens gelten wie im Original nur einmal. */
function fakeWhoop({ pages = 1, dead = false, tokenStatus = 200, tokenError = 'invalid_grant' } = {}) {
  let n = 0;
  const whoop = { access: 'a0', refresh: 'r0', calls: [], tokenCalls: [] };
  whoop.fetch = vi.fn(async (input, init = {}) => {
    const url = new URL(input);
    if (url.pathname === '/oauth/oauth2/token') {
      const body = Object.fromEntries(new URLSearchParams(init.body));
      whoop.tokenCalls.push(body);
      if (tokenStatus !== 200) return reply({ error: tokenError }, tokenStatus);
      if (body.grant_type === 'refresh_token' && body.refresh_token !== whoop.refresh) return reply({ error: 'invalid_grant' }, 400);
      n++;
      whoop.access = `a${n}`;
      whoop.refresh = `r${n}`;
      return reply({ access_token: whoop.access, refresh_token: whoop.refresh, expires_in: 3600 });
    }
    whoop.calls.push(`${init.method ?? 'GET'} ${url.pathname}${url.search}`);
    if (dead || init.headers.authorization !== `Bearer ${whoop.access}`) return reply({}, 401);
    if (init.method === 'DELETE') return reply(null, 204);
    const page = Number(url.searchParams.get('nextToken') ?? 1);
    const make = { '/developer/v2/cycle': cycle, '/developer/v2/recovery': recovery, '/developer/v2/activity/sleep': sleep, '/developer/v2/activity/workout': () => workout({ id: `w${page}` }) }[url.pathname];
    return reply({ records: [make()], next_token: page < pages ? String(page + 1) : null });
  });
  return whoop;
}
function setup({ token, whoop = fakeWhoop(), locked = false, secrets = true, user = 'u1' } = {}) {
  let time = T0;
  const db = {
    token: token === undefined ? { user_id: 'u1', access_token: 'a0', refresh_token: 'r0', expires_at: new Date(T0 + 60 * MIN).toISOString(), synced_at: null } : token,
    states: new Map(), rows: {},
    getToken: vi.fn(async () => db.token && { ...db.token }),
    saveToken: vi.fn(async (row) => { db.token = row; }),
    patchToken: vi.fn(async (uid, patch) => { db.token = { ...db.token, ...patch }; }),
    deleteToken: vi.fn(async () => { db.token = null; }),
    claimRefresh: vi.fn(async () => !locked),
    addState: async (state, uid) => { db.states.set(state, { user_id: uid, created_at: new Date(time).toISOString() }); },
    takeState: async (state) => { const s = db.states.get(state); db.states.delete(state); return s ?? null; },
    upsert: vi.fn(async (table, rows) => { db.rows[table] = rows; }),
  };
  const api = createWhoopApi({ fetch: whoop.fetch, clientId: secrets ? 'cid' : undefined, clientSecret: secrets ? 'geheim' : undefined, redirectUri: 'https://x.supabase.co/functions/v1/whoop' });
  const run = createHandler({ api, db, getUser: async (auth) => (auth === 'Bearer gut' ? user : null), now: () => time, app: 'https://phillrok1234.github.io/training/' });
  const post = async (action, auth = 'Bearer gut') => {
    const r = await run(new Request('https://x.supabase.co/functions/v1/whoop', { method: 'POST', headers: { ...(auth && { authorization: auth }), origin: 'https://phillrok1234.github.io' }, body: JSON.stringify({ action }) }));
    return { status: r.status, body: await r.json(), headers: r.headers };
  };
  const back = async (query) => (await run(new Request(`https://x.supabase.co/functions/v1/whoop?${query}`))).headers.get('location');
  return { db, whoop, run, post, back, later: (ms) => { time += ms; } };
}
let logged;
beforeEach(() => {
  logged = [];
  for (const m of ['log', 'error', 'warn']) vi.spyOn(console, m).mockImplementation((...a) => { logged.push(a.map(String).join(' ')); });
});
afterEach(() => vi.restoreAllMocks());

describe('Verbinden', () => {
  test('ohne oder mit falscher Anmeldung nichts', async () => {
    const s = setup();
    expect((await s.post('sync', null)).status).toBe(401);
    expect((await s.post('connect', 'Bearer falsch')).status).toBe(401);
    expect(s.whoop.fetch).not.toHaveBeenCalled();
  });
  test('Adresse mit Rechten und neuem state', async () => {
    const s = setup({ token: null });
    const url = new URL((await s.post('connect')).body.url);
    expect(url.origin + url.pathname).toBe('https://api.prod.whoop.com/oauth/oauth2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ client_id: 'cid', response_type: 'code', redirect_uri: 'https://x.supabase.co/functions/v1/whoop', scope: 'offline read:cycles read:recovery read:sleep read:workout' });
    expect(url.searchParams.get('state').length).toBeGreaterThanOrEqual(8);
    expect(url.href).not.toContain('geheim');
  });
  test('Schlüssel fehlen: klare Meldung', async () =>
    expect(await setup({ secrets: false }).post('connect')).toMatchObject({ status: 503, body: { error: 'setup' } }));
  const stateOf = async (s) => new URL((await s.post('connect')).body.url).searchParams.get('state');
  test('Rücksprung speichert das Tokenpaar und führt zur App', async () => {
    const s = setup({ token: null });
    const state = await stateOf(s);
    expect(await s.back(`code=abc&state=${state}`)).toBe('https://phillrok1234.github.io/training/#/einstellungen/verbunden');
    expect(s.db.token).toMatchObject({ user_id: 'u1', access_token: 'a1', refresh_token: 'r1', synced_at: null, expires_at: new Date(T0 + 60 * MIN).toISOString() });
    expect(s.whoop.tokenCalls[0]).toMatchObject({ grant_type: 'authorization_code', code: 'abc', client_id: 'cid', client_secret: 'geheim', redirect_uri: 'https://x.supabase.co/functions/v1/whoop' });
  });
  const failed = 'https://phillrok1234.github.io/training/#/einstellungen/fehler';
  test('state gilt nur einmal', async () => {
    const s = setup({ token: null });
    const state = await stateOf(s);
    await s.back(`code=abc&state=${state}`);
    expect(await s.back(`code=abc&state=${state}`)).toBe(failed);
    expect(s.whoop.tokenCalls).toHaveLength(1);
  });
  test('state nach 10 Minuten ungültig', async () => {
    const s = setup({ token: null });
    const state = await stateOf(s);
    s.later(10 * MIN + 1);
    expect(await s.back(`code=abc&state=${state}`)).toBe(failed);
    expect(s.db.token).toBeNull();
  });
  test.each(['code=abc&state=fremd1234', 'code=abc', 'error=access_denied', ''])('Rücksprung „%s“ wird abgelehnt', async (query) => {
    const s = setup({ token: null });
    expect(await s.back(query)).toBe(failed);
    expect(s.whoop.fetch).not.toHaveBeenCalled();
  });
  test('Whoop lehnt den Code ab', async () => {
    const s = setup({ token: null, whoop: fakeWhoop({ tokenStatus: 400 }) });
    expect(await s.back(`code=abc&state=${await stateOf(s)}`)).toBe(failed);
    expect(s.db.token).toBeNull();
  });
});

describe('Abgleich', () => {
  test('nicht verbunden', async () => expect(await setup({ token: null }).post('sync')).toMatchObject({ status: 200, body: { connected: false } }));
  test('holt alle Seiten und speichert für den Nutzer', async () => {
    const s = setup({ whoop: fakeWhoop({ pages: 3 }) });
    expect((await s.post('sync')).body).toEqual({ connected: true, days: 1, workouts: 3 });
    expect(s.db.rows.whoop_workouts.map((w) => [w.id, w.user_id])).toEqual([['w1', 'u1'], ['w2', 'u1'], ['w3', 'u1']]);
    expect(s.db.rows.whoop_days[0]).toMatchObject({ user_id: 'u1', recovery: 44 });
    expect(s.whoop.calls[0]).toContain('limit=25');
  });
  test('beim ersten Mal 30 Tage, danach 14', async () => {
    const s = setup();
    await s.post('sync');
    expect(s.whoop.calls[0]).toContain(encodeURIComponent('2026-12-06T09:00:00.000Z'));
    s.later(16 * MIN);
    await s.post('sync');
    expect(s.whoop.calls.at(-1)).toContain(encodeURIComponent('2026-12-22T09:16:00.000Z'));
  });
  test('angeschnittener Zyklus am Rand überschreibt keinen gespeicherten Tag', async () => {
    const s = setup({ token: { user_id: 'u1', access_token: 'a0', refresh_token: 'r0', expires_at: new Date(T0 + 60 * MIN).toISOString(), synced_at: new Date(T0 - 60 * MIN).toISOString() } });
    // Whoop liefert auch Zyklen, die zu Beginn des Zeitraums schon liefen, aber nicht mehr deren Schlaf.
    const plain = s.whoop.fetch.getMockImplementation();
    s.whoop.fetch.mockImplementation(async (url, init) => (String(url).includes('/v2/cycle')
      ? reply({ records: [cycle(), cycle({ id: 1, start: '2026-12-21T22:00:00Z', end: '2026-12-22T22:00:00Z' })], next_token: null }) : plain(url, init)));
    await s.post('sync');
    expect(s.db.rows.whoop_days.map((d) => d.date)).toEqual(['2027-01-05']);
  });
  test('höchstens alle 15 Minuten', async () => {
    const s = setup();
    await s.post('sync');
    const before = s.whoop.fetch.mock.calls.length;
    s.later(14 * MIN);
    expect((await s.post('sync')).body).toEqual({ connected: true, days: 0, workouts: 0 });
    expect(s.whoop.fetch.mock.calls.length).toBe(before);
    s.later(2 * MIN);
    await s.post('sync');
    expect(s.whoop.fetch.mock.calls.length).toBeGreaterThan(before);
  });
  test('abgelaufenes Token wird einmal erneuert, das neue Paar gespeichert', async () => {
    const s = setup();
    s.later(61 * MIN);
    expect((await s.post('sync')).body.connected).toBe(true);
    expect(s.whoop.tokenCalls).toEqual([{ grant_type: 'refresh_token', refresh_token: 'r0', client_id: 'cid', client_secret: 'geheim', scope: 'offline' }]);
    expect(s.db.token).toMatchObject({ access_token: 'a1', refresh_token: 'r1', locked_until: null });
  });
  test('Sperre belegt: kein zweites Erneuern', async () => {
    const s = setup({ locked: true });
    s.later(61 * MIN);
    expect(await s.post('sync')).toMatchObject({ status: 200, body: { connected: true, days: 0, workouts: 0 } });
    expect(s.whoop.tokenCalls).toEqual([]);
  });
  test('hat ein anderer gerade erneuert, gilt dessen Token', async () => {
    const s = setup();
    s.later(61 * MIN);
    s.db.claimRefresh.mockImplementation(async () => {
      Object.assign(s.whoop, { access: 'neu', refresh: 'rneu' });
      s.db.token = { ...s.db.token, access_token: 'neu', refresh_token: 'rneu', expires_at: new Date(T0 + 120 * MIN).toISOString() };
      return true;
    });
    expect((await s.post('sync')).body.connected).toBe(true);
    expect(s.whoop.tokenCalls).toEqual([]);
    expect(s.db.token.locked_until).toBeNull();
  });
  test('401 trotz Erneuern: getrennt', async () => {
    const s = setup({ whoop: fakeWhoop({ dead: true }) });
    expect(await s.post('sync')).toMatchObject({ status: 200, body: { connected: false } });
    expect(s.whoop.tokenCalls).toHaveLength(1);
    expect(s.db.token).toBeNull();
  });
  test('Erneuerungstoken ungültig: getrennt', async () => {
    const s = setup({ whoop: fakeWhoop({ tokenStatus: 400 }) });
    s.later(61 * MIN);
    expect((await s.post('sync')).body).toEqual({ connected: false });
  });
  test.each([[401, 'invalid_client'], [500, 'x'], [429, 'x']])('Token-Fehler %i %s löscht die Verbindung nicht', async (tokenStatus, tokenError) => {
    const s = setup({ whoop: fakeWhoop({ tokenStatus, tokenError }) });
    s.later(61 * MIN);
    expect(await s.post('sync')).toMatchObject({ status: 502, body: { error: 'whoop' } });
    expect(s.db.token.refresh_token).toBe('r0');
  });
  test('Fehler beim Holen: nächster Versuch sofort möglich', async () => {
    const s = setup();
    s.whoop.fetch.mockImplementationOnce(async () => reply({}, 500));
    expect((await s.post('sync')).status).toBe(502);
    expect(s.db.token.synced_at).toBeNull();
  });
  test('keine Token in Antwort oder Log', async () => {
    const s = setup({ token: { user_id: 'u1', access_token: 'GEHEIM-A', refresh_token: 'GEHEIM-R', expires_at: new Date(0).toISOString(), synced_at: null } });
    const answer = await s.post('sync');
    expect(JSON.stringify(answer.body) + logged.join()).not.toMatch(/GEHEIM|geheim|abc/);
  });
});

test('Trennen widerruft bei Whoop und löscht das Token', async () => {
  const s = setup();
  expect((await s.post('disconnect')).body).toEqual({ connected: false });
  expect(s.whoop.calls).toEqual(['DELETE /developer/v2/user/access']);
  expect(s.db.token).toBeNull();
});
test('Trennen klappt auch, wenn Whoop nicht antwortet', async () => {
  const s = setup();
  s.whoop.fetch.mockRejectedValueOnce(new Error('netz'));
  expect((await s.post('disconnect')).body).toEqual({ connected: false });
  expect(s.db.token).toBeNull();
});
test('andere Aktion, kaputter Inhalt, OPTIONS', async () => {
  const s = setup();
  expect((await s.post('x')).status).toBe(400);
  const o = await s.run(new Request('https://x/', { method: 'OPTIONS', headers: { origin: 'https://phillrok1234.github.io' } }));
  expect([o.status, o.headers.get('access-control-allow-origin')]).toEqual([204, 'https://phillrok1234.github.io']);
  const bad = await s.run(new Request('https://x/', { method: 'POST', headers: { authorization: 'Bearer gut' }, body: '{' }));
  expect(bad.status).toBe(400);
});

describe('Datenbankzugriff', () => {
  const rec = (body = [], status = 200) => vi.fn(async () => reply(body, status));
  const make = (fetch) => createDb({ fetch, url: 'https://x.supabase.co', key: 'dienst' });
  test('state wird beim Lesen gelöscht', async () => {
    const fetch = rec([{ user_id: 'u1', created_at: 'z' }]);
    expect(await make(fetch).takeState('a&b')).toEqual({ user_id: 'u1', created_at: 'z' });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://x.supabase.co/rest/v1/whoop_states?state=eq.a%26b');
    expect(init).toMatchObject({ method: 'DELETE', headers: { apikey: 'dienst', authorization: 'Bearer dienst', prefer: 'return=representation' } });
  });
  test('Zeilen werden zusammengeführt, leere Liste fragt nicht', async () => {
    const fetch = rec();
    await make(fetch).upsert('whoop_days', []);
    expect(fetch).not.toHaveBeenCalled();
    await make(fetch).upsert('whoop_days', [{ id: 'x' }]);
    expect(fetch.mock.calls[0][1].headers.prefer).toBe('resolution=merge-duplicates,return=minimal');
  });
  test('Fehler fällt auf, ohne Inhalt zu verraten', () =>
    expect(make(rec({ message: 'GEHEIM' }, 500)).getToken('u1')).rejects.toThrow(/^db whoop_tokens 500$/));
});

describe('App-Seite', () => {
  const client = (answer) => ({ functions: { invoke: vi.fn(async () => answer) } });
  test('ruft die Funktion mit der Aktion', async () => {
    const c = client({ data: { connected: true, days: 1, workouts: 0 }, error: null });
    expect(await createWhoop(c).sync()).toEqual({ connected: true, days: 1, workouts: 0 });
    expect(c.functions.invoke).toHaveBeenCalledWith('whoop', { body: { action: 'sync' } });
  });
  test('nicht eingerichtet ist ein eigener Fehler', async () => {
    const error = { context: reply({ error: 'setup' }, 503) };
    await expect(createWhoop(client({ data: null, error })).connect()).rejects.toMatchObject({ code: 'setup' });
    await expect(createWhoop(client({ data: null, error: { context: new Error('netz') } })).sync()).rejects.toMatchObject({ code: 'offline' });
  });
});

test('Zeilenumbruch und Leerzeichen an eingefügten Schlüsseln stören nicht', async () => {
  const fetch = vi.fn(async () => Response.json({ access_token: 'a', refresh_token: 'r', expires_in: 3600 }));
  const api = createWhoopApi({ fetch, clientId: 'cid\n', clientSecret: ' geheim\r\n', redirectUri: 'https://x/whoop' });
  expect(new URL(api.authUrl('s')).searchParams.get('client_id')).toBe('cid');
  await api.exchange('code');
  const sent = new URLSearchParams(fetch.mock.calls[0][1].body);
  expect([sent.get('client_id'), sent.get('client_secret')]).toEqual(['cid', 'geheim']);
  expect(createWhoopApi({ fetch, clientId: '\n', clientSecret: 'x', redirectUri: '' }).ready).toBe(false);
});
