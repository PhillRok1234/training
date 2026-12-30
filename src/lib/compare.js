import { fromDb, toDb } from './rows.js';

/** Vergleichswerte liegen nicht im Gerätespeicher: Dort steht nur, was zum eigenen Konto gehört. */
export const createCompare = (client, uid) => ({
  async load(weeks) {
    const { data, error } = await client.from('compare_weeks').select('*').in('id', weeks).neq('user_id', uid);
    if (error) throw new Error(error.message);
    return data.map(fromDb);
  },
  async publish(rows) {
    const { error } = await client.from('compare_weeks').upsert(rows.map((r) => ({ ...toDb(r), user_id: uid })));
    if (error) throw new Error(error.message);
  },
});
