import { longDay } from './dates.js';
import { idsOf, isPlanned, isWalk } from './activity.js';
import { reduceItems } from './exercises.js';
import { addDays, isStrength, LABELS } from './schedule.js';
import { mondayOf } from './week.js';

const LOW = 34; // Prozent Erholung laut Whoop
const HARD = 10; // Minuten in Zone 4 und 5
const EASY = 40; // Minuten
const REACH = 6; // Tage nach vorn und zurück

/** Beschriftung der Knöpfe: [annehmen, ablehnen] */
const SKIP = ['Weglassen', 'Trotzdem machen'];
const SHORTER = ['Kürzer machen', 'Nichts ändern'];
const MOVE = ['Verschieben', 'Nichts ändern'];

const hardMinutes = (a) => a.hardMinutes ?? 0;
const isTough = (a) => a.intensity === 'hard' || hardMinutes(a) >= HARD;

/** Erster Tag ab `from`, an dem weder davor noch danach noch am selben Tag Kraft geplant ist. */
function freeDay(sessions, id, from) {
  const taken = new Set(sessions.filter((s) => s.id !== id && isStrength(s.kind) && s.status !== 'skipped').map((s) => s.date));
  for (let n = 0; n <= REACH; n++) {
    const day = addDays(from, n);
    if (![-1, 0, 1].some((d) => taken.has(addDays(day, d)))) return day;
  }
  return null;
}

/**
 * Vorschläge zur Anpassung, wichtigste Regel zuerst, je Einheit höchstens einer.
 * `running`: Einheiten, deren Uhr schon läuft. Bei Cardio gibt es keine Sätze, an denen man das sähe.
 * Gespeichert wird nur die Entscheidung. Die Kennung ist deshalb aus Anlass und Einheit gebildet.
 */
export function suggest({ sessions, sets, activities, whoopDays, decisions, running = [] }, today) {
  const decided = new Set(decisions.map((d) => d.id));
  const begun = new Set(sets.map((s) => s.sessionId));
  const waiting = sessions.filter((s) => s.status === 'planned' && !begun.has(s.id)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const open = waiting.filter((s) => s.date >= today && !running.includes(s.id));
  const out = [];
  const add = (id, session, text, change, [yes, no], triggerId = null) => {
    if (decided.has(id) || out.some((s) => s.sessionId === session.id)) return;
    out.push({ id, sessionId: session.id, label: session.label, triggerId, text, change, yes, no });
  };

  const recovery = (date) => whoopDays.find((d) => d.date === date)?.recovery ?? null;
  const [before, now] = [recovery(addDays(today, -1)), recovery(today)];
  const low = now !== null && now < LOW;
  const twice = low && before !== null && before < LOW;
  for (const s of open.filter((x) => x.date === today)) {
    const cardio = s.kind === 'intervals' || s.kind === 'easy';
    if (twice && (cardio || isStrength(s.kind))) {
      const day = isStrength(s.kind) ? freeDay(sessions, s.id, addDays(today, 1)) : null;
      add(`rest:${today}:${s.id}`, s, `Du bist den zweiten Tag in Folge schlecht erholt (Whoop: gestern ${before} %, heute ${now} %). Mach heute Pause oder dehne nur. ${day ? `${s.label} kannst du am ${longDay(day)} nachholen` : `Die Einheit „${s.label}“ kannst du weglassen`}.`,
        day ? { date: day } : { status: 'skipped' }, day ? MOVE : SKIP);
    }
    if (low && s.kind === 'intervals') {
      add(`low:${today}:${s.id}`, s, `Du bist heute schlecht erholt (Whoop: ${now} %). Mach statt der Intervalle lieber 30 Minuten lockeres Cardio.`, { kind: 'easy', label: LABELS.easy, minutes: 30, rounds: null }, ['Locker machen', 'Nichts ändern']);
    }
    if (low && isStrength(s.kind) && s.adjust !== 'all') {
      add(`low:${today}:${s.id}`, s, `Du bist heute schlecht erholt (Whoop: ${now} %). Mach bei ${s.label} je Übung einen Satz weniger und nimm nicht mehr Gewicht als beim letzten Mal.`, { adjust: 'all' }, SHORTER);
    }
  }

  for (const a of activities.filter((x) => x.kind === 'sport' && !isWalk(x.name) && x.date <= today && x.date >= addDays(today, -REACH))) {
    const used = isPlanned(a, sessions) || idsOf(a).some((id) => decisions.some((d) => d.id.startsWith(`swap:${id}:`)));
    const next = (kind) => open.find((s) => s.kind === kind && s.date >= a.date && mondayOf(s.date) === mondayOf(a.date));
    if (!used && hardMinutes(a) >= HARD) {
      const s = next('intervals');
      if (s) add(`swap:${a.id}:${s.id}`, s, `${a.name} am ${longDay(a.date)} war ${a.hardMinutes} Minuten lang sehr anstrengend. Damit es nicht zu viel wird, kannst du die Intervalle am ${longDay(s.date)} weglassen.`, { status: 'skipped' }, SKIP, a.id);
    } else if (!used && !isTough(a) && a.minutes >= EASY) {
      const s = next('easy');
      if (s) add(`swap:${a.id}:${s.id}`, s, `${a.name} am ${longDay(a.date)} hat ${a.minutes} Minuten gedauert. Das reicht als lockeres Training, deshalb kannst du das lockere Cardio am ${longDay(s.date)} weglassen.`, { status: 'skipped' }, SKIP, a.id);
    }
    if (isTough(a)) {
      for (const s of open.filter((x) => isStrength(x.kind) && !x.adjust && (x.date === a.date || x.date === addDays(a.date, 1)))) {
        if (idsOf(a).some((id) => decided.has(`legs:${id}:${s.id}`))) continue;
        add(`legs:${a.id}:${s.id}`, s, `${a.name} am ${longDay(a.date)} war anstrengend. Damit sich deine Beine erholen, mach bei ${s.label} am ${longDay(s.date)} je Beinübung einen Satz weniger. Die anderen Übungen bleiben gleich.`, { adjust: 'legs' }, SHORTER, a.id);
      }
    }
  }

  for (const s of waiting.filter((x) => isStrength(x.kind) && x.date < today && x.date >= addDays(today, -REACH - 1))) {
    const day = freeDay(sessions, s.id, today);
    add(`missed:${s.id}:${s.date}`, s, day
      ? `${s.label} am ${longDay(s.date)} hast du nicht gemacht. Du kannst die Einheit am ${longDay(day)} nachholen.`
      : `${s.label} am ${longDay(s.date)} hast du nicht gemacht. In den nächsten Tagen ist kein passender Tag frei, weil zwischen zwei Krafttagen ein Tag Pause liegen soll. Du kannst die Einheit weglassen.`,
    day ? { date: day } : { status: 'skipped' }, day ? MOVE : ['Weglassen', 'Nichts ändern']);
  }
  return out;
}

/** Eine schon getauschte Übungsliste wird gleich gekürzt, der Plan erst beim Anzeigen. */
export const applySuggestion = ({ change }, session) => ({
  ...session, ...change, ...(change.adjust && session.items && { items: reduceItems(session.items, change.adjust === 'all' && session.adjust === 'legs' ? 'rest' : change.adjust) }),
});

/** Was eine Entscheidung geändert hat, samt vorherigen Werten. */
export function undoOf(suggestion, session) {
  const after = applySuggestion(suggestion, session);
  const keys = Object.keys(after).filter((k) => after[k] !== session[k]);
  return { text: suggestion.text, label: session.label, change: suggestion.change, before: Object.fromEntries(keys.map((k) => [k, session[k] ?? null])) };
}

/** Rückgängig geht, solange die Einheit nicht begonnen ist und noch so aussieht, wie der Vorschlag sie gemacht hat. */
export const canUndo = (decision, session, begun) => decision.choice === 'taken' && !!decision.undo && !!session && session.status !== 'done' && !begun
  && Object.entries(decision.undo.change).every(([k, v]) => (session[k] ?? null) === v);
