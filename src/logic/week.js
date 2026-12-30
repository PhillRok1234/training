import { dayTotals, targets } from './nutrition.js';
import { addDays, isStrength } from './schedule.js';
import { easyTimeline, intervalTimeline } from './timeline.js';

export const mondayOf = (date) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
export const inWeek = (monday) => (x) => x.date >= monday && x.date <= addDays(monday, 6);
const isDone = (s) => s.status === 'done';
/** Pflicht laut Plan: nicht optional, nicht nachträglich dazugekommen. */
export const isDue = (s) => !s.optional && s.kind !== 'strength_free';
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

const minutes = (tone) => (s) => {
  const parts = s.kind === 'intervals' ? intervalTimeline(s.rounds ?? 4) : s.kind === 'easy' ? easyTimeline(s.minutes ?? 40) : [];
  return sum(parts.filter((p) => p.tone === tone), (p) => p.seconds) / 60;
};

export function proteinDays({ meals, settings }, monday) {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((day) => {
    const goal = targets(settings, Number(day.slice(0, 4)));
    return goal && dayTotals(meals, day).proteinG >= 0.9 * goal.proteinG;
  }).length;
}

/** Ist gegen Ziel für die Woche, in der `date` liegt. */
export function weekStats({ sessions, activities, meals, settings }, date) {
  const monday = mondayOf(date);
  const week = sessions.filter((s) => s.status !== 'skipped').filter(inWeek(monday));
  const extra = activities.filter((a) => !a.deleted).filter(inWeek(monday));
  const sport = extra.filter((a) => a.kind === 'sport');
  const stat = (match, value = () => 1, more = 0) => {
    const list = week.filter((s) => match(s.kind));
    return { done: sum(list.filter(isDone), value) + more, target: sum(list.filter(isDue), value) || null };
  };
  const cardio = (kind) => kind === 'intervals' || kind === 'easy';
  const hard = sum(sport, (a) => a.hardMinutes ?? 0);
  return {
    strength: stat(isStrength),
    hardMinutes: stat(cardio, minutes('work'), hard),
    easyMinutes: stat(cardio, minutes('easy'), sum(sport, (a) => a.minutes) - hard),
    core: stat((k) => k === 'core'),
    stretch: stat((k) => k === 'stretch'),
    sport: { done: sport.length, target: null },
    sauna: { done: extra.length - sport.length, target: null },
    proteinDays: { done: proteinDays({ meals, settings }, monday), target: targets(settings, Number(date.slice(0, 4))) ? 7 : null },
  };
}

/** Die letzten vier Wochen, für die es einen Plan gibt. */
export function history({ sessions, meals, settings }) {
  const due = sessions.filter((s) => isDue(s) && s.status !== 'skipped');
  return [...new Set(due.map((s) => mondayOf(s.date)))].sort().slice(-4).map((monday) => {
    const week = due.filter(inWeek(monday));
    return { monday, sunday: addDays(monday, 6), done: week.filter(isDone).length, planned: week.length, proteinDays: proteinDays({ meals, settings }, monday) };
  });
}
