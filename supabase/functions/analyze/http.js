const ORIGINS = ['https://phillrok1234.github.io', 'http://localhost:5199'];

/** forUser(anmeldung) liefert den Handler für genau diese Anmeldung. */
export const createHttp = (forUser) => async (req) => {
  const origin = req.headers.get('origin');
  const headers = { vary: 'Origin' };
  if (ORIGINS.includes(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-headers'] = 'authorization, x-client-info, apikey, content-type';
    headers['access-control-allow-methods'] = 'POST, OPTIONS';
  }
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return json(405, { error: 'input' });
  const authorization = req.headers.get('authorization');
  if (!authorization) return json(401, { error: 'auth' });
  let body;
  try { body = await req.json(); } catch { return json(400, { error: 'input' }); }
  const result = await forUser(authorization)(body);
  return json(result.status, result.body);
};

/** Zählt mit der Anmeldung des Nutzers. Die Datenbank prüft sie dabei und lehnt Fremde ab. */
export const createTakeCall = ({ fetch, url, key }) => (authorization) => async () => {
  const r = await fetch(`${url}/rest/v1/rpc/take_ai_call`, {
    method: 'POST', headers: { authorization, apikey: key, 'content-type': 'application/json' }, body: '{}',
  });
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error('auth'), { auth: true });
  if (!r.ok) throw Object.assign(new Error('take_ai_call'), { status: r.status });
  return (await r.json()) === true;
};
