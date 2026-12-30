const KEYS = ['kcal', 'proteinG', 'carbsG', 'fatG'];
const ACTIVITY = 1.6; // viele Schritte und fünf bis sechs Einheiten pro Woche
const SURPLUS = 200;

/** Tagesziele. Bedarf nach Mifflin-St Jeor, eigene Werte gehen vor. bonus: Kalorien für zusätzlichen Sport. null, solange Angaben fehlen. */
export function targets({ weightKg, heightCm, birthYear, sex, kcalTarget, proteinTarget, fatTarget }, year, bonus = 0) {
  if (!weightKg || !heightCm || !birthYear || !sex) return null;
  const rest = 10 * weightKg + 6.25 * heightCm - 5 * (year - birthYear) + (sex === 'm' ? 5 : -161);
  const kcal = (kcalTarget ?? Math.round((rest * ACTIVITY + SURPLUS) / 50) * 50) + bonus;
  const proteinG = proteinTarget ?? Math.round(1.6 * weightKg);
  const fatG = fatTarget ?? Math.round(0.8 * weightKg);
  return { kcal, proteinG, fatG, carbsG: Math.max(0, Math.round((kcal - 4 * proteinG - 9 * fatG) / 4)) };
}

export const sumItems = (items) =>
  Object.fromEntries(KEYS.map((k) => [k, Math.round(items.reduce((a, i) => a + (i[k] ?? 0), 0) * 10) / 10]));

export const mealsOn = (meals, date) => meals.filter((m) => m.date === date && !m.deleted);
export const dayTotals = (meals, date) => sumItems(mealsOn(meals, date));

/** Mahlzeiten, die mindestens zweimal vorkamen, häufigste zuerst, je die neueste Fassung. */
export function frequent(meals, limit = 5) {
  const groups = new Map();
  for (const m of meals) {
    if (m.deleted) continue;
    const key = m.title.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.values()].filter((g) => g.length > 1).sort((a, b) => b.length - a.length).slice(0, limit)
    .map((g) => g.reduce((a, m) => (m.eatenAt > a.eatenAt ? m : a)));
}

const NUMBER = /\d+(?:[.,]\d+)?/g;
const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) > 1 && (a.startsWith(b) || b.startsWith(a)));

/** Um wie viel sich eine Menge geändert hat. 1, wenn es nicht eindeutig ist: andere Einheit, mehrere Zahlen, leer. */
export function amountFactor(from, to) {
  const numbers = [from, to].map((t) => (t.match(NUMBER) ?? []).map((n) => Number(n.replace(',', '.'))));
  const words = [from, to].map((t) => t.replace(NUMBER, '#').toLowerCase().split(/[\s,]+/).filter(Boolean));
  if (words[0].length !== words[1].length || !words[0].every((w, i) => sameWord(w, words[1][i]))) return 1;
  const changed = numbers[0].map((n, i) => [n, numbers[1][i]]).filter(([a, b]) => a !== b);
  if (changed.length !== 1 || !changed[0][0] || !changed[0][1]) return 1;
  return changed[0][1] / changed[0][0];
}

/** Gramm Eiweiß, die an diesem Tag noch fehlen. null ohne Tagesziel. */
export function missingProtein(meals, settings, date) {
  const goal = targets(settings, Number(date.slice(0, 4)));
  return goal && Math.max(0, Math.round(goal.proteinG - dayTotals(meals, date).proteinG));
}
