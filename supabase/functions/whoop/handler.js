import { cors } from '../_shared/cors.js';
import { toDays, toWorkouts } from './map.js';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const STATE_LIFE = 10 * MIN;
const PAUSE = 15 * MIN;
const time = (t) => new Date(t).getTime();

export function createHandler({ api, db, getUser, now, app }) {
  const pair = (t) => ({ access_token: t.access, refresh_token: t.refresh, expires_at: new Date(now() + t.seconds * 1000).toISOString(), locked_until: null });

  /** Gültiges Zugangstoken oder null, wenn gerade ein anderer Aufruf erneuert. `stale`: von Whoop abgelehntes Token. */
  async function accessFor(uid, token, stale) {
    const good = (t) => t.access_token !== stale && time(t.expires_at) > now() + MIN;
    if (good(token)) return token.access_token;
    if (!(await db.claimRefresh(uid))) return null;
    // Zwischen Lesen und Sperren kann schon erneuert worden sein. Das alte Token wäre dann verbraucht.
    const latest = await db.getToken(uid);
    if (!latest) return null;
    if (good(latest)) { await db.patchToken(uid, { locked_until: null }); return latest.access_token; }
    const fresh = pair(await api.refresh(latest.refresh_token));
    await db.patchToken(uid, fresh);
    return fresh.access_token;
  }

  async function pull(access, start) {
    const [cycles, recoveries, sleeps, workouts] = await Promise.all(
      ['/cycle', '/recovery', '/activity/sleep', '/activity/workout'].map((path) => api.list(access, path, start)));
    // Whoop liefert auch den Zyklus, der zu Beginn des Zeitraums schon lief, aber ohne dessen Schlaf und Erholung.
    const whole = cycles.filter((c) => time(c.start) >= time(start));
    return { days: toDays({ cycles: whole, recoveries, sleeps }), workouts: toWorkouts(workouts) };
  }

  async function sync(uid) {
    const nothing = { connected: true, days: 0, workouts: 0 };
    const token = await db.getToken(uid);
    if (!token) return { connected: false };
    if (token.synced_at && now() - time(token.synced_at) < PAUSE) return nothing;
    const started = now();
    const start = new Date(started - (token.synced_at ? 14 : 30) * DAY).toISOString();
    try {
      let access = await accessFor(uid, token);
      if (!access) return nothing;
      const { days, workouts } = await pull(access, start).catch(async (e) => {
        if (!e.unauthorized) throw e;
        access = await accessFor(uid, token, access);
        return access ? pull(access, start) : { days: [], workouts: [], busy: true };
      });
      const mine = (row) => ({ ...row, user_id: uid });
      await db.upsert('whoop_days', days.map(mine));
      await db.upsert('whoop_workouts', workouts.map(mine));
      if (access) await db.patchToken(uid, { synced_at: new Date(started).toISOString() });
      return { connected: true, days: days.length, workouts: workouts.length };
    } catch (e) {
      if (!e.dead && !e.unauthorized) throw e;
      await db.deleteToken(uid);
      return { connected: false };
    }
  }

  async function disconnect(uid) {
    const token = await db.getToken(uid);
    if (token) {
      try {
        const access = await accessFor(uid, token);
        if (access) await api.revoke(access);
      } catch (e) { console.error('whoop trennen', e.message); }
      await db.deleteToken(uid);
    }
    return { connected: false };
  }

  /** Rücksprung von Whoop. Ohne Anmeldung, deshalb zählt nur der einmalige state. */
  async function callback(url) {
    const to = (result) => new Response(null, { status: 302, headers: { location: `${app}#/einstellungen/${result}`, 'cache-control': 'no-store' } });
    const [code, state] = [url.searchParams.get('code'), url.searchParams.get('state')];
    try {
      const known = state && (await db.takeState(state));
      if (!code || !known || now() - time(known.created_at) > STATE_LIFE) return to('fehler');
      await db.saveToken({ user_id: known.user_id, synced_at: null, ...pair(await api.exchange(code)) });
      return to('verbunden');
    } catch (e) {
      console.error('whoop verbinden', e.message);
      return to('fehler');
    }
  }

  return async (req) => {
    const headers = cors(req);
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method === 'GET') return callback(new URL(req.url));
    if (req.method !== 'POST') return json(405, { error: 'input' });
    try {
      const authorization = req.headers.get('authorization');
      const uid = authorization && (await getUser(authorization));
      if (!uid) return json(401, { error: 'auth' });
      const body = await req.json().catch(() => null);
      if (body?.action === 'connect') {
        if (!api.ready) return json(503, { error: 'setup' });
        const state = crypto.randomUUID();
        await db.addState(state, uid);
        return json(200, { url: api.authUrl(state) });
      }
      if (body?.action === 'sync') return json(200, await sync(uid));
      if (body?.action === 'disconnect') return json(200, await disconnect(uid));
      return json(400, { error: 'input' });
    } catch (e) {
      console.error('whoop', e.message);
      return json(502, { error: 'whoop' });
    }
  };
}
