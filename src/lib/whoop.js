/** Whoop über die eigene Server-Funktion. Wirft einen Fehler mit code: setup, auth, whoop oder offline. */
export function createWhoop(client) {
  const call = async (action) => {
    const { data, error } = await client.functions.invoke('whoop', { body: { action } });
    if (!error) return data;
    const response = error.context;
    let code = 'offline';
    if (typeof response?.status === 'number') code = (await response.json().catch(() => null))?.error ?? 'whoop';
    throw Object.assign(new Error(code), { code });
  };
  return {
    connect: () => call('connect'), sync: () => call('sync'), disconnect: () => call('disconnect'),
    leave: (url) => window.location.assign(url),
  };
}
