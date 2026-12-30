const AUTH = 'https://api.prod.whoop.com/oauth/oauth2';
const DATA = 'https://api.prod.whoop.com/developer/v2';
const SCOPE = 'offline read:cycles read:recovery read:sleep read:workout';
const MAX_PAGES = 20;

const fail = (what, status, more) => Object.assign(new Error(`${what} ${status}`), { status, ...more });

/** Whoop-Schnittstelle. Fehlertexte enthalten nur Stelle und Status, nie Schlüssel oder Antworten. */
export function createWhoopApi({ fetch, clientId: rawId, clientSecret: rawSecret, redirectUri }) {
  // Beim Einfügen der Schlüssel kommt leicht ein unsichtbarer Zeilenumbruch mit.
  const clientId = rawId?.trim();
  const clientSecret = rawSecret?.trim();
  async function token(params) {
    const r = await fetch(`${AUTH}/token`, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...params, client_id: clientId, client_secret: clientSecret }).toString(),
    });
    const body = await r.json().catch(() => ({}));
    // Falsche eigene Schlüssel sind kein Grund, die Verbindung wegzuwerfen.
    if (!r.ok) throw fail('whoop token', r.status, { dead: [400, 401].includes(r.status) && body.error !== 'invalid_client' });
    if (!body.access_token || !body.refresh_token) throw fail('whoop token unvollständig', r.status);
    return { access: body.access_token, refresh: body.refresh_token, seconds: body.expires_in ?? 3600 };
  }
  async function call(access, path, method = 'GET') {
    const r = await fetch(`${DATA}${path}`, { method, headers: { authorization: `Bearer ${access}` } });
    if (!r.ok) throw fail(`whoop ${path.split('?')[0]}`, r.status, { unauthorized: r.status === 401 });
    return r;
  }
  return {
    ready: !!(clientId && clientSecret),
    authUrl: (state) => `${AUTH}/auth?${new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: redirectUri, scope: SCOPE, state })}`,
    exchange: (code) => token({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }),
    refresh: (refreshToken) => token({ grant_type: 'refresh_token', refresh_token: refreshToken, scope: 'offline' }),
    async list(access, path, start) {
      const records = [];
      let next = null;
      for (let page = 0; page < MAX_PAGES; page++) {
        const query = new URLSearchParams({ limit: '25', start, ...(next && { nextToken: next }) });
        const body = await (await call(access, `${path}?${query}`)).json();
        records.push(...body.records);
        next = body.next_token;
        if (!next) break;
      }
      return records;
    },
    revoke: (access) => call(access, '/user/access', 'DELETE'),
  };
}
