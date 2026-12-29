const TABLES = ['exercises', 'settings', 'sessions', 'sets', 'supplementLog', 'meals', 'activities'];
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
        await remote.upsert(job.table, job.row);
        state = { ...state, queue: state.queue.filter((j) => j !== job) };
        save();
      } catch (e) {
        if (!e.rejected) return; // kein Netz: später noch einmal
        console.error('Zeile abgelehnt', job.table, job.row.id, e.message);
        refused.add(job);
      }
    }
  }

  const api = {
    get: (table) => state.tables[table] ?? [],
    /** Stand der laufenden Einheit (Startzeit, Pause). Bleibt auf dem Gerät. */
    run: (id) => state.runs[id] ?? {},
    setRun(id, value) {
      const { [id]: _, ...others } = state.runs;
      state = { ...state, runs: value ? { ...others, [id]: value } : others };
      save();
    },
    pending: () => state.queue.length,
    version: () => version,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async put(table, row) {
      touched?.push({ table, row });
      state = {
        ...state,
        tables: { ...state.tables, [table]: merge(api.get(table), row) },
        // Neuere Fassung ersetzt die wartende. Ein gerade laufender Auftrag bleibt ein eigenes Objekt.
        queue: [...state.queue.filter((j) => !(j.table === table && j.row.id === row.id)), { table, row }],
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
      loading ??= api.fetchFresh().finally(() => { loading = null; });
      return loading;
    },
    async fetchFresh() {
      await api.flush();
      const mine = (touched = []);
      try {
        const fresh = await Promise.all(TABLES.map((t) => remote.fetchAll(t)));
        const tables = Object.fromEntries(TABLES.map((t, i) => [t, fresh[i]]));
        for (const { table, row } of [...state.queue, ...mine]) tables[table] = merge(tables[table], row);
        state = { ...state, tables };
        save();
        return true;
      } catch { return false; } finally { if (touched === mine) touched = null; }
    },
    clear() { state = empty(); storage.removeItem(KEY); version++; listeners.forEach((fn) => fn()); },
  };
  return api;
}
