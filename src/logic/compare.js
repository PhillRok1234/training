import { inWeek, isDue, weekStats } from './week.js';

/** Alles, was andere im Vergleich sehen: Vorname und vier Werte einer Woche. Sonst nichts. */
export function compareWeek(data, monday) {
  const due = data.sessions.filter((s) => isDue(s) && s.status !== 'skipped').filter(inWeek(monday));
  const { hardMinutes, proteinDays, stretch } = weekStats(data, monday);
  const target = (n) => (n ? Math.round(n) : null);
  return {
    id: monday, name: data.settings.name ?? null,
    units: due.filter((s) => s.status === 'done').length, unitsTarget: target(due.length),
    hardMinutes: Math.round(hardMinutes.done), hardTarget: target(hardMinutes.target),
    proteinDays: proteinDays.done, proteinTarget: proteinDays.target,
    stretch: stretch.done, stretchTarget: stretch.target,
  };
}
