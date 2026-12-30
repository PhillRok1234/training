import { estimateMax, nextTarget, workingWeight } from './progression.js';

const measured = (s) => (s.reps ?? s.seconds) !== null && (s.reps ?? s.seconds) !== undefined;

/** Einheiten mit dieser Übung, neueste zuerst, ohne Aufwärmsätze und ohne die laufende Einheit. */
function visits(exercise, sets, currentSessionId) {
  const bySession = new Map();
  for (const s of sets) {
    if (s.exerciseId !== exercise.id || s.kind === 'warmup' || s.sessionId === currentSessionId) continue;
    bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
  }
  const last = (list) => list.reduce((a, s) => (s.doneAt > a ? s.doneAt : a), '');
  return [...bySession.values()]
    .sort((a, b) => (last(a) < last(b) ? 1 : -1))
    .map((list) => list.sort((a, b) => a.setNo - b.setNo));
}

function summary(list) {
  const work = list.filter((s) => s.kind === 'work');
  const done = work.filter(measured);
  const weightKg = (done.at(-1) ?? work.at(-1))?.weightKg ?? null;
  // Wurde das Gewicht unterwegs geändert, zählen nur die Sätze mit dem letzten Gewicht.
  const same = done.filter((s) => (s.weightKg ?? null) === weightKg);
  return { weightKg, sets: same.map(({ reps, seconds }) => ({ reps, seconds })), backPain: list.some((s) => s.backPain) };
}

export const historyFor = (exercise, sets, currentSessionId) =>
  visits(exercise, sets, currentSessionId).filter((l) => l.some((s) => s.kind === 'work')).map(summary);

const fromTest = (exercise, test) => ({
  weightKg: workingWeight(estimateMax(test.weightKg, test.reps, test.reserve ?? 0), exercise.stepKg),
  reps: 10, seconds: null, reason: 'tested',
});

/** hold: heute keine Steigerung, es gilt der schwächste Satz vom letzten Mal. */
export function targetFor(exercise, sets, currentSessionId, { hold = false } = {}) {
  const isTest = (s) => s.exerciseId === exercise.id && s.kind === 'test';
  const now = sets.filter((s) => s.sessionId === currentSessionId && isTest(s)).at(-1);
  if (now) return fromTest(exercise, now);

  const latest = visits(exercise, sets, currentSessionId)[0];
  if (latest && !latest.some((s) => s.kind === 'work')) return fromTest(exercise, latest.at(-1));

  const history = historyFor(exercise, sets, currentSessionId);
  if (history[0]?.backPain && !history[0].sets.length && (exercise.kind !== 'weight' || history[0].weightKg !== null)) {
    const time = exercise.kind === 'time';
    return { weightKg: history[0].weightKg, reps: time ? null : 10, seconds: time ? 20 : null, reason: 'pain' };
  }
  const target = nextTarget(exercise, history);
  if (!hold || !['up', 'same', 'harder'].includes(target.reason)) return target;
  const low = (key) => (target[key] === null ? null : Math.min(...history[0].sets.map((s) => s[key])));
  return { weightKg: history[0].weightKg, reps: low('reps'), seconds: low('seconds'), reason: 'hold' };
}
