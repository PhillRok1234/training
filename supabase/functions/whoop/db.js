/** Datenbank mit Dienstschlüssel, an den Zeilenrechten vorbei. Jede Abfrage nennt deshalb den Nutzer. */
export function createDb({ fetch, url, key }) {
  const call = async (path, { method = 'GET', prefer, body } = {}) => {
    const r = await fetch(`${url}/rest/v1/${path}`, {
      method, headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', ...(prefer && { prefer }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    if (!r.ok) throw new Error(`db ${path.split('?')[0]} ${r.status}`);
    return r;
  };
  const eq = encodeURIComponent;
  const upsert = async (table, rows) => {
    if (rows.length) await call(table, { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: rows });
  };
  return {
    upsert,
    getToken: async (uid) => (await (await call(`whoop_tokens?user_id=eq.${eq(uid)}`)).json())[0] ?? null,
    saveToken: (row) => upsert('whoop_tokens', [row]),
    /** Ändert nur die genannten Felder, damit kein älterer Stand ein frisches Token überschreibt. */
    patchToken: (uid, patch) => call(`whoop_tokens?user_id=eq.${eq(uid)}`, { method: 'PATCH', prefer: 'return=minimal', body: patch }),
    deleteToken: (uid) => call(`whoop_tokens?user_id=eq.${eq(uid)}`, { method: 'DELETE', prefer: 'return=minimal' }),
    claimRefresh: async (uid) => (await (await call('rpc/claim_whoop_refresh', { method: 'POST', body: { uid } })).json()) === true,
    addState: (state, uid) => call('whoop_states', { method: 'POST', prefer: 'return=minimal', body: { state, user_id: uid } }),
    /** Lesen und Löschen in einem Schritt: gilt genau einmal. */
    takeState: async (state) => (await (await call(`whoop_states?state=eq.${eq(state)}`, { method: 'DELETE', prefer: 'return=representation' })).json())[0] ?? null,
  };
}

/** Fragt Supabase, wem die Anmeldung gehört. Ungültig ergibt null. */
export const createGetUser = ({ fetch, url, key }) => async (authorization) => {
  const r = await fetch(`${url}/auth/v1/user`, { headers: { authorization, apikey: key } });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error(`auth ${r.status}`);
  return (await r.json()).id ?? null;
};
