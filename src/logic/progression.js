const TOP_REPS = 12;
const TOP_FREE_REPS = 15;
const TOP_SECONDS = 45;
const LOW_REPS = 6;

export const floorTo = (value, step) => {
  const s = step > 0 ? step : 0.5;
  // kleine Toleranz gegen Rundungsfehler bei Schritten wie 1,25
  return Math.max(s, Math.floor(value / s + 1e-9) * s);
};

/** Geschätztes Maximum aus einem Satz, bei dem noch `reserve` Wiederholungen möglich waren. */
export const estimateMax = (weightKg, reps, reserve) => weightKg * (1 + (reps + reserve) / 30);

/** Gewicht für 10 Wiederholungen mit 2 in Reserve, abgerundet auf ein vorhandenes Gewicht. */
export const workingWeight = (maxKg, stepKg) => floorTo(maxKg * 0.7, stepKg);

/** Vorgabe für die nächste Einheit. `history`: Einheiten dieser Übung, neueste zuerst. */
export function nextTarget(exercise, history) {
  const { kind, stepKg, harderId } = exercise;
  const last = history[0];
  if (!last || !last.sets.length) {
    if (kind === 'weight') return { weightKg: null, reps: 10, seconds: null, reason: 'test' };
    if (kind === 'reps') return { weightKg: null, reps: 10, seconds: null, reason: 'start' };
    return { weightKg: null, reps: null, seconds: 20, reason: 'start' };
  }

  if (kind === 'time') {
    const low = Math.min(...last.sets.map((s) => s.seconds));
    const out = (seconds, reason) => ({ weightKg: null, reps: null, seconds, reason });
    if (last.backPain) return out(low, 'pain');
    if (low >= TOP_SECONDS) return out(TOP_SECONDS, harderId ? 'harder' : 'same');
    return out(Math.min(TOP_SECONDS, low + 5), 'up');
  }

  const reps = last.sets.map((s) => s.reps);
  const low = Math.min(...reps);

  if (kind === 'reps') {
    const out = (r, reason) => ({ weightKg: null, reps: r, seconds: null, reason });
    if (last.backPain) return out(low, 'pain');
    if (low >= TOP_FREE_REPS) return out(TOP_FREE_REPS, harderId ? 'harder' : 'same');
    return out(low + 1, 'up');
  }

  const out = (weightKg, reason, r = 10) => ({ weightKg, reps: r, seconds: null, reason });
  const w = last.weightKg;
  if (last.backPain) return out(w, 'pain');
  if (reps.length >= 3 && low >= TOP_REPS) return out(w + stepKg, 'up');
  const tooHeavy = (h) => h && h.sets.length > 0 && h.sets.every((s) => s.reps < LOW_REPS);
  if (tooHeavy(last) && tooHeavy(history[1])) return out(floorTo(w * 0.9, stepKg), 'down');
  // Eine Wiederholung mehr als der schwächste Satz, sonst kämen die 12 fürs nächste Gewicht nie zustande.
  return out(w, 'same', Math.min(TOP_REPS, low + 1));
}
