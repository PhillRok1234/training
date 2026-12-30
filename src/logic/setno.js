/** Nächste freie Satznummer. Nicht die Anzahl: Nach dem Löschen wäre die Nummer schon vergeben. */
export const nextSetNo = (sets) => Math.max(0, ...sets.map((s) => s.setNo)) + 1;

/** Satz löschen. Eine freie Einheit ohne Sätze hat nie stattgefunden. */
export function removeSet(store, set) {
  store.put('sets', { ...set, deleted: true });
  const session = store.get('sessions').find((s) => s.id === set.sessionId);
  if (session?.kind === 'strength_free' && !store.get('sets').some((s) => s.sessionId === session.id)) store.put('sessions', { ...session, status: 'skipped' });
}
