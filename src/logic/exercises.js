import { SLOTS } from './schedule.js';

const find = (catalog, id) => {
  const e = catalog.find((x) => x.id === id);
  if (!e) throw new Error(`Übung fehlt im Katalog: ${id}`);
  return e;
};

/** Gesperrte Übung durch die sichere ersetzen, solange sie nicht freigegeben ist. */
export const safe = (exercise, gates, catalog) =>
  exercise.needsBackOk && !gates.backOk ? find(catalog, exercise.safeId) : exercise;

export const resolveExercise = (slot, place, gates, catalog) => safe(find(catalog, slot[place]), gates, catalog);

/** Alle Übungen einer Einheit, ohne Dopplung. */
export function resolveSession(slots, place, gates, catalog) {
  const used = new Set();
  return slots.map((slot) => {
    let e = resolveExercise(slot, place, gates, catalog);
    if (used.has(e.id)) e = find(catalog, 'glute_bridge_single');
    used.add(e.id);
    return e;
  });
}

/** Gewichtsübungen brauchen 3 Sätze, sonst greift die Steigerung nie. Rumpfübungen ohne Gewicht: 2. */
export const setCount = (exercise, index) => (index < 5 || exercise.kind === 'weight' ? 3 : 2);

const LEGS = new Set(['leg_press', 'split_squat', 'split_squat_db', 'hip_thrust', 'glute_bridge', 'glute_bridge_single', 'leg_curl']);
/** Angepasste Einheit: ein Satz weniger, bei „legs“ nur für die Beine, bei „rest“ nur für alles andere, nie unter einen. */
const reduced = (sets, id, adjust) => (adjust === 'all' || (adjust === 'legs' && LEGS.has(id)) || (adjust === 'rest' && !LEGS.has(id)) ? Math.max(1, sets - 1) : sets);
export const reduceItems = (items, adjust) => items.map((i) => ({ ...i, sets: reduced(i.sets, i.exerciseId, adjust) }));

/** Übungen einer Einheit mit Satzzahl: eigene Liste, falls unterwegs getauscht wurde, sonst nach Plan. */
export function sessionExercises(session, gates, catalog) {
  if (!session.items) {
    return resolveSession(session.slots ?? [], session.place, gates, catalog).map((e, i) => ({ ...e, sets: reduced(setCount(e, i), e.id, session.adjust) }));
  }
  return session.items.map((item) => ({
    ...(item.exerciseId
      ? safe(find(catalog, item.exerciseId), gates, catalog)
      : { id: null, name: item.name, kind: 'weight', stepKg: 0, restS: 90, perSide: false, free: true, images: [] }),
    sets: item.sets,
    ended: !!item.ended,
  }));
}

export const toItems = (list) => list.map((e) => ({ ...(e.id ? { exerciseId: e.id } : { name: e.name }), sets: e.sets, ...(e.ended && { ended: true }) }));
export const keyOf = (e) => e.id ?? e.name;

const slots = Object.values(SLOTS).flat();
const atHome = new Set(slots.map((s) => s.home));
const gymOnly = new Set(slots.map((s) => s.gym).filter((id) => !atHome.has(id)));

/** Übungen, auf die gerade getauscht werden darf: am Ort machbar, nicht gesperrt, noch nicht in der Einheit. */
export function choices(list, place, gates, catalog) {
  const used = new Set(list.map(keyOf));
  return catalog.filter((e) => e.kind !== 'stretch' && !used.has(e.id) && (place === 'gym' || !gymOnly.has(e.id)) && (gates.backOk || !e.needsBackOk));
}

/** Erste erlaubte Alternative, notfalls die Alternative der Alternative. */
export function alternativeFor(exercise, list, place, gates, catalog) {
  const allowed = new Set(choices(list, place, gates, catalog).map((e) => e.id));
  const seen = new Set();
  for (let id = exercise.altId; id && !seen.has(id); id = find(catalog, id).altId) {
    if (allowed.has(id)) return find(catalog, id);
    seen.add(id);
  }
  return null;
}
