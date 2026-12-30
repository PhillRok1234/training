import { newId } from '../lib/id.js';
import { dayInBerlin } from './dates.js';
import { keyOf, sessionExercises, toItems } from './exercises.js';
import { isStrength, LABELS } from './schedule.js';
import { nextSetNo } from './setno.js';

const measured = (s) => (s.reps ?? s.seconds) != null;

export const toActivity = (entry, date) => ({
  id: newId(`${date}-${entry.type}`), date, kind: entry.type, name: entry.type === 'sauna' ? LABELS.sauna : entry.name, minutes: entry.minutes,
  intensity: entry.intensity ?? null, hardMinutes: entry.hardMinutes ?? null, rounds: entry.rounds ?? null, tempC: entry.tempC ?? null, kcal: entry.kcal ?? null, deleted: false,
});

/** Macht aus eingesprochenen Einträgen die Zeilen, die gespeichert werden. */
export function applyEntries(entries, { date, now, sessions, sets, catalog, gates, targetSessionId }) {
  const lifts = entries.filter((e) => e.type === 'strength');
  const activities = entries.filter((e) => e.type !== 'strength').map((e) => toActivity(e, date));
  if (!lifts.length) return { sessions: [], sets: [], activities };

  const today = sessions.filter((s) => s.date === date && isStrength(s.kind) && s.status !== 'skipped');
  const existing = targetSessionId ? sessions.find((s) => s.id === targetSessionId) : today.find((s) => s.status === 'planned') ?? today[0];
  // Eine frühere freie Einheit kann inzwischen auf einem anderen Tag liegen.
  const freeId = `${date}-strength_free`;
  const session = existing ?? {
    id: sessions.some((s) => s.id === freeId) ? newId(freeId) : freeId, date, kind: 'strength_free', label: LABELS.strength_free, place: 'gym', status: 'done', items: [], finishedAt: now.toISOString(),
  };
  const list = sessionExercises(session, gates, catalog);
  // Ein Nachtrag darf nicht als jüngste Einheit gelten, sonst stimmt die Steigerung nicht.
  const doneAt = dayInBerlin(now) === session.date ? now.toISOString() : `${session.date}T12:00:00.000Z`;

  const rows = [];
  const added = [];
  for (const { exerciseId, name, sets: spoken } of lifts) {
    const known = exerciseId && catalog.find((e) => e.id === exerciseId);
    const exercise = known || { id: null, name };
    const key = keyOf(exercise);
    const first = nextSetNo([...sets, ...rows].filter((s) => s.sessionId === session.id && (s.exerciseId ?? s.exerciseName) === key && s.kind === 'work' && measured(s)));
    spoken.forEach(({ weightKg, reps, seconds }, i) => rows.push({
      id: `${session.id}-${key}-work-${first + i}`, sessionId: session.id, exerciseId: exercise.id, exerciseName: exercise.name,
      setNo: first + i, kind: 'work', weightKg, reps, seconds, reserve: null, backPain: false, deleted: false, doneAt,
    }));
    // Eine gesperrte Übung würde in der Liste durch die sichere ersetzt, deshalb nur als Satz.
    const locked = known && known.needsBackOk && !gates.backOk;
    if (locked || list.some((e) => keyOf(e) === key)) continue;
    const again = added.find((e) => keyOf(e) === key);
    if (again) again.sets += spoken.length; else added.push({ ...exercise, sets: spoken.length });
  }
  const changed = !existing || added.length > 0;
  return { sessions: changed ? [{ ...session, items: toItems([...list, ...added]) }] : [], sets: rows, activities };
}
