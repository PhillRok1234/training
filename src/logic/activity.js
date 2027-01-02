import { isStrength, LABELS } from './schedule.js';
import { easyTimeline, intervalTimeline } from './timeline.js';

const NAMES = { tennis: 'Tennis', padel: 'Padel', squash: 'Squash', running: 'Laufen', cycling: 'Radfahren', swimming: 'Schwimmen', soccer: 'Fußball', golf: 'Golf', skiing: 'Skifahren', rowing: 'Rudern', 'hiking-rucking': 'Wandern', hiking: 'Wandern', weightlifting: 'Krafttraining', elliptical: 'Crosstrainer', stretching: 'Dehnen' };
/** Gehen steckt schon im Tagesziel. „activity“ ist nicht näher bestimmt. */
const NEVER = new Set(['walking', 'dog-walking', 'commuting', 'activity']);
/** Andere Namen für dieselbe Sportart, wie man sie sagt oder eintippt. */
const ALSO = { running: ['joggen', 'jogging', 'lauf'], cycling: ['fahrrad', 'rad', 'rennrad'], hiking: ['wanderung'], 'hiking-rucking': ['wanderung'], swimming: ['schwimmen'], soccer: ['fussball'], skiing: ['ski'] };
/** Spazierengehen steckt schon im Tagesziel, auch wenn man es selbst einträgt. */
export const isWalk = (name) => /spazier|gassi/i.test(name) || /^\s*(gehen|walking)\s*$/i.test(name);
/** Kennungen einer Aktivität: die eigene und die der gleichen Aktivität aus Whoop. */
export const idsOf = (a) => [a.id, a.whoopId].filter(Boolean);
const isLifting = (kind) => isStrength(kind) || kind === 'core';
const isCardio = (kind) => kind === 'intervals' || kind === 'easy';
const isGentle = (kind) => kind === 'stretch' || kind === 'core';
/** Diese Sportarten sind an Tagen mit eigener Einheit genau diese Einheit. */
const OWN = {
  weightlifting: isLifting, powerlifting: isLifting, 'functional-fitness': isLifting, 'strength-trainer': isLifting,
  elliptical: isCardio, stretching: isGentle, yoga: isGentle, pilates: isGentle,
};
const slug = (sport) => sport.trim().toLowerCase().replace(/[\s_/-]+/g, '-');
const nameOf = (sport) => NAMES[sport] ?? sport.charAt(0).toUpperCase() + sport.slice(1).replaceAll('-', ' ');
/** „Tennis Doppel“ ist Tennis, „Tischtennis“ nicht. */
const isSame = (name, sport) => {
  const text = name.trim().toLowerCase();
  const known = [nameOf(sport).toLowerCase(), sport, ...(ALSO[sport] ?? [])];
  return known.includes(text) || text.split(/[^\p{L}]+/u).some((w) => known.includes(w));
};

const SHORT = 15; // Minuten, darunter war es kein Training
/** Gehört die Aktivität zu diesem festen Termin? Kurse heißen in Whoop verschieden, deshalb zählt dort jeder Sport. */
export function fits(session, a) {
  if (session.kind !== 'sport' || session.status === 'skipped' || a.kind !== 'sport' || a.date !== session.date || a.minutes < SHORT || isWalk(a.name)) return false;
  const sport = Object.keys(NAMES).find((key) => isSame(session.label, key));
  return !sport || isSame(a.name, sport);
}
/** Feste Termine stecken schon im Plan und im Tagesziel. */
export const isPlanned = (a, sessions) => sessions.some((s) => fits(s, a));

/** Eigene Einträge und Whoop zusammen, ohne Dopplung. Whoop füllt nur Lücken, nie umgekehrt. */
export function allActivities({ activities, whoopWorkouts, sessions, decisions }) {
  const hidden = new Set(decisions.filter((d) => d.id.startsWith('hide:') && d.choice === 'left').map((d) => d.id.slice(5)));
  const own = activities.filter((a) => !a.deleted).map((a) => ({ ...a, source: 'own' }));
  const matched = new Set();
  const extra = [];
  for (const w of whoopWorkouts) {
    const sport = slug(w.sport);
    if (NEVER.has(sport) || hidden.has(w.id)) continue;
    if (sessions.some((s) => s.date === w.date && s.status !== 'skipped' && OWN[sport]?.(s.kind))) continue;
    if (sport === 'sauna') {
      if (own.some((a) => a.date === w.date && a.kind === 'sauna')) continue;
      extra.push({ id: w.id, date: w.date, kind: 'sauna', name: LABELS.sauna, minutes: w.minutes, hardMinutes: null, intensity: null, kcal: null, source: 'whoop' });
      continue;
    }
    const twin = own.find((a) => !matched.has(a.id) && a.kind === 'sport' && a.date === w.date && isSame(a.name, sport)
      && Math.abs(a.minutes - w.minutes) <= 0.4 * Math.max(a.minutes, w.minutes));
    if (twin) {
      matched.add(twin.id);
      twin.whoopId = w.id;
      twin.kcal ??= w.kcal;
      twin.hardMinutes ??= w.hardMinutes == null ? null : Math.min(w.hardMinutes, twin.minutes);
    } else {
      extra.push({ id: w.id, date: w.date, kind: 'sport', name: nameOf(sport), minutes: w.minutes, hardMinutes: w.hardMinutes, intensity: null, kcal: w.kcal, source: 'whoop' });
    }
  }
  return [...own, ...extra];
}

export const activitiesOf = (store) => allActivities({
  activities: store.get('activities'), whoopWorkouts: store.get('whoopWorkouts'), sessions: store.get('sessions'), decisions: store.get('decisions'),
});

/** Grobe Schätzung für geplantes Cardio: 0,1 kcal je kg und Minute. */
export function plannedKcal(session, weightKg) {
  const parts = session.kind === 'intervals' ? intervalTimeline(session.rounds ?? 4) : easyTimeline(session.minutes ?? 40);
  return Math.round(0.1 * (weightKg ?? 0) * (parts.reduce((a, p) => a + p.seconds, 0) / 60));
}

/** Kalorien, die an diesem Tag durch zusätzlichen Sport dazukommen. Zwei Drittel, weil Armbänder nur schätzen. */
export function kcalBonus({ activities, sessions, decisions, settings }, date) {
  const total = activities.filter((a) => a.date === date && a.kind === 'sport' && a.kcal && !isWalk(a.name) && !isPlanned(a, sessions)).reduce((sum, a) => {
    const saved = decisions.filter((d) => d.choice === 'taken' && d.id.startsWith('swap:') && idsOf(a).includes(d.triggerId))
      .map((d) => sessions.find((s) => s.id === d.sessionId && s.status === 'skipped')).filter(Boolean)
      .reduce((x, s) => x + plannedKcal(s, settings?.weightKg), 0);
    return sum + Math.max(0, a.kcal - saved);
  }, 0);
  return Math.round((total * 2) / 3 / 10) * 10;
}

export const bonusOf = (store, date) => kcalBonus({
  activities: activitiesOf(store), sessions: store.get('sessions'), decisions: store.get('decisions'), settings: store.get('settings')[0],
}, date);
