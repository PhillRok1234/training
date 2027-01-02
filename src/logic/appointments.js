import { allActivities, fits } from './activity.js';
import { isStrength } from './schedule.js';

const LIFTING = new Set(['weightlifting', 'powerlifting', 'strength-trainer']);
const SHORT = 15; // Minuten, darunter war es kein Training

/** Geplante Einheiten, die Whoop oder ein eigener Eintrag schon belegt. Was einmal abgehakt wurde, wird nach „Wieder öffnen“ nicht erneut abgehakt. */
export function ticks({ sessions, sets, activities, whoopWorkouts, decisions, running }) {
  const all = allActivities({ activities, whoopWorkouts, sessions, decisions });
  const open = sessions.filter((s) => s.status === 'planned' && !running.includes(s.id)
    && !sets.some((x) => x.sessionId === s.id) && !decisions.some((d) => d.id === `tick:${s.id}`));
  return open.flatMap((session) => {
    const by = session.kind === 'sport' ? all.find((a) => fits(session, a))
      : isStrength(session.kind) ? whoopWorkouts.find((w) => w.date === session.date && w.minutes >= SHORT && LIFTING.has(w.sport.trim().toLowerCase().replace(/[\s_/-]+/g, '-'))) : null;
    return by ? [{ session, by, endAt: whoopWorkouts.find((w) => w.id === by.id || w.id === by.whoopId)?.endAt ?? null }] : [];
  });
}
