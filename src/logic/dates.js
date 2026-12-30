const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** Datum in Berlin als YYYY-MM-DD, unabhängig von der Zeitzone des Geräts. */
export const dayInBerlin = (date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(date);
export const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const dayMonth = (day) => `${Number(day.slice(8))}. ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
export const longDay = (day) => `${DAYS[new Date(day).getUTCDay()]} ${dayMonth(day)}`;
const LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const weekday = (day) => LONG[new Date(day).getUTCDay()];
export const monthTitle = (month) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export const addMonths = (month, n) => {
  const d = new Date(`${month}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
/** Alle Tage des Monats, vorn mit null aufgefüllt, damit Montag links steht. */
export function monthCells(month) {
  const first = new Date(`${month}-01`);
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return [...Array((first.getUTCDay() + 6) % 7).fill(null),
    ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
}
