import { dayInBerlin } from './dates.js';
import { formatNumber } from './numbers.js';
import { proteinDays, mondayOf } from './week.js';
import { estimateMax } from './progression.js';
import { addDays, isStrength } from './schedule.js';

const RESERVE = 2; // So viele Wiederholungen sollen bei Arbeitssätzen übrig bleiben, gefragt wird nur im Test.

/** Verlauf je Übung: bester Wert je Tag. Bei Gewicht das errechnete Maximum. */
export function exerciseProgress(sets, catalog) {
  const byExercise = new Map();
  for (const s of sets) {
    if (s.kind === 'warmup' || (s.reps ?? s.seconds) == null) continue;
    const key = s.exerciseId ?? s.exerciseName;
    byExercise.set(key, [...(byExercise.get(key) ?? []), s]);
  }
  return [...byExercise].map(([id, list]) => {
    const exercise = catalog.find((e) => e.id === id);
    const unit = list.some((s) => s.weightKg) ? 'kg' : list.some((s) => s.reps != null) ? 'Wdh.' : 'Sek.';
    const value = (s) => (unit === 'kg' ? Math.round(estimateMax(s.weightKg ?? 0, s.reps ?? 0, s.reserve ?? RESERVE)) : (unit === 'Wdh.' ? s.reps : s.seconds) ?? 0);
    const days = new Map();
    for (const s of list) {
      const date = dayInBerlin(new Date(s.doneAt));
      days.set(date, [...(days.get(date) ?? []), s]);
    }
    const points = [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, day]) => {
      // Der Test ist ein anderer Maßstab, er zählt nur, wenn es sonst nichts gibt.
      const work = day.filter((s) => s.kind === 'work');
      const best = (work.length ? work : day).reduce((a, s) => (value(s) > value(a) ? s : a));
      return { date, value: value(best), best: `${best.weightKg ? `${formatNumber(best.weightKg)} kg × ` : ''}${best.reps ?? `${best.seconds} Sek.`}` };
    });
    return { id, name: exercise?.name ?? list[0].exerciseName, unit, points };
  }).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Trainingstage, Dehnen und Eiweißtage je Woche, neueste zuerst, ab der ersten Woche mit etwas Erledigtem. */
export function weekRows({ sessions, activities, meals, settings }, today) {
  const done = sessions.filter((s) => s.status === 'done');
  const sport = activities.filter((a) => a.kind === 'sport');
  const first = [...done, ...sport].reduce((a, x) => (x.date < a ? x.date : a), today);
  const rows = [];
  for (let monday = mondayOf(today); monday >= mondayOf(first) && rows.length < 12; monday = addDays(monday, -7)) {
    const inWeek = (x) => x.date >= monday && x.date <= addDays(monday, 6);
    const training = done.filter((s) => isStrength(s.kind) || s.kind === 'intervals' || s.kind === 'easy' || s.kind === 'sport');
    rows.push({
      monday, days: new Set([...training, ...sport].filter(inWeek).map((x) => x.date)).size,
      stretch: done.filter((s) => s.kind === 'stretch').filter(inWeek).length, protein: proteinDays({ meals, settings }, monday),
    });
  }
  return rows;
}
