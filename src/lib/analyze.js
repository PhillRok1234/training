const CODES = ['input', 'auth', 'limit', 'nothing_found', 'ai'];

/** Schickt Text oder Foto an die KI-Funktion. Wirft einen Fehler mit code. */
export const createAnalyze = (client) => async (body) => {
  const { data, error } = await client.functions.invoke('analyze', { body });
  if (!error) return data;
  const response = error.context;
  let code = 'offline';
  if (typeof response?.status === 'number') {
    const answer = await response.json().catch(() => null);
    code = CODES.includes(answer?.error) ? answer.error : response.status === 401 ? 'auth' : 'ai';
  }
  throw Object.assign(new Error(code), { code });
};
