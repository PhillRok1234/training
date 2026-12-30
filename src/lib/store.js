const TABLES = ['exercises', 'settings', 'sessions', 'sets', 'supplementLog', 'meals', 'activities', 'decisions', 'weekly', 'whoopDays', 'whoopWorkouts'];
const KEY = 'training.v1';

/** Lokaler Bestand plus Ausgangskorb. Anzeige kommt immer von hier, nie direkt vom Server. */
export function createStore({ remote, storage }) {
  const empty = () => ({ tables: {}, queue: [], runs: {} });
  let state = empty();
  try { state = { ...state, ...JSON.parse(storage.getItem(KEY)) }; } catch { /* unlesbar: leer anfangen */ }
  const listeners = new Set();
  let flushing = null;
  let version = 0;
  let loading = null;
  let touched = null; // während des Ladens geänderte Zeilen
  let turn = 0; // zählt Kontowechsel, damit spätes Laden nicht beim Falschen landet
  const parked = (owner) => `${KEY}.${owner}`;

  const save = () => {
    try { storage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error('Gerätespeicher', e.message); }
    version++;
    listeners.forEach((fn) => fn());
  };
  const merge = (rows, row) => (rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row]);

  async function drain() {
    const refused = new Set();
    for (;;) {
      const job = state.queue.find((j) => !refused.has(j));
      if (!job) return;
      try {
        // Mit Kontonamen lehnt die Datenbank alles ab, was unter einer fremden Anmeldung ankäme.
        await remote.upsert(job.table, state.owner ? { ...job.row, userId: state.owner } : job.row);
        state = { ...state, queue: state.queue.filter((j) => j !== job) };
        save();
      } catch (e) {
        if (!e.rejected) return; // kein Netz: später noch einmal
        console.error('Zeile abgelehnt', job.table, job.row.id, e.message);
        refused.add(job);
      }
    }
  }

  const forget = () => { turn++; loading = null; touched = null; };
  const all = (table) => state.tables[table] ?? [];
  /** Neuere Fassung ersetzt die wartende an derselben Stelle: Eine Einheit muss vor ihren Sätzen ankommen. */
  const enqueue = (queue, job) => {
    const same = (j) => j.table === job.table && j.row.id === job.row.id;
    return queue.some(same) ? queue.map((j) => (same(j) ? job : j)) : [...queue, job];
  };

  const api = {
    // Gelöschte Sätze zählen nirgends. Andere Tabellen brauchen die Zeile noch fürs Rückgängigmachen.
    get: (table) => (table === 'sets' ? all(table).filter((s) => !s.deleted) : all(table)),
    /** Stand der laufenden Einheit (Startzeit, Pause). Bleibt auf dem Gerät. */
    run: (id) => state.runs[id] ?? {},
    setRun(id, value) {
      const { [id]: _, ...others } = state.runs;
      state = { ...state, runs: value ? { ...others, [id]: value } : others };
      save();
    },
    pending: () => state.queue.length,
    /** Wurde der Bestand dieses Kontos schon einmal vollständig geholt? */
    loaded: () => !!state.loaded,
    /** Bestand dem angemeldeten Konto zuordnen. Wartende Einträge eines anderen Kontos bleiben für dieses liegen. */
    claim(owner) {
      if (state.owner === owner) return;
      if (state.owner) {
        if (state.queue.length) storage.setItem(parked(state.owner), JSON.stringify(state));
        state = empty();
      }
      try { state = JSON.parse(storage.getItem(parked(owner))) ?? state; } catch { /* unlesbar: weglassen */ }
      storage.removeItem(parked(owner));
      state = { ...state, owner };
      forget();
      save();
    },
    version: () => version,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async put(table, row) {
      touched?.push({ table, row });
      state = {
        ...state,
        tables: { ...state.tables, [table]: merge(all(table), row) },
        queue: enqueue(state.queue, { table, row }),
      };
      save();
      await api.flush();
    },
    async flush() {
      if (flushing) { await flushing; if (!state.queue.length) return; }
      flushing ??= drain().finally(() => { flushing = null; });
      await flushing;
    },
    /** Gleichzeitige Aufrufe teilen sich einen Ladevorgang, sonst überschreibt der ältere Stand den neueren. */
    load() {
      if (!loading) {
        const mine = api.fetchFresh().finally(() => { if (loading === mine) loading = null; });
        loading = mine;
      }
      return loading;
    },
    async fetchFresh() {
      const started = turn;
      await api.flush();
      if (turn !== started) return false;
      const mine = (touched = []);
      try {
        const fresh = await Promise.all(TABLES.map((t) => remote.fetchAll(t)));
        if (turn !== started) return false;
        const tables = Object.fromEntries(TABLES.map((t, i) => [t, fresh[i]]));
        for (const { table, row } of [...state.queue, ...mine]) tables[table] = merge(tables[table], row);
        state = { ...state, tables, loaded: true };
        save();
        return true;
      } catch { return false; } finally { if (touched === mine) touched = null; }
    },
    clear() { state = empty(); forget(); storage.removeItem(KEY); version++; listeners.forEach((fn) => fn()); },
  };
  return api;
}
