import { fromDb, toDb } from './rows.js';

const PAGE = 1000;
const name = (table) => (table === 'supplementLog' ? 'supplement_log' : table);
// Nur diese Fehler liegen an der Zeile selbst. Alles andere später noch einmal versuchen.
const isRejected = (status) => status >= 400 && status < 500 && ![401, 403, 408, 429].includes(status);

export const createRemote = (client) => ({
  async upsert(table, row) {
    const { error, status } = await client.from(name(table)).upsert(toDb(row));
    if (error) throw Object.assign(new Error(error.message), { rejected: isRejected(status) });
  },
  async fetchAll(table) {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client.from(name(table)).select('*').order('id').range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      rows.push(...data.map(fromDb));
      if (data.length < PAGE) return rows;
    }
  },
});
