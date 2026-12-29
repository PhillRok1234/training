const KEYS = ['kcal', 'proteinG', 'carbsG', 'fatG'];
const ACTIVITY = 1.6; // viele Schritte und fünf bis sechs Einheiten pro Woche
const SURPLUS = 200;

/** Tagesziele. Bedarf nach Mifflin-St Jeor, eigene Werte gehen vor. null, solange Angaben fehlen. */
export function targets({ weightKg, heightCm, birthYear, sex, kcalTarget, proteinTarget, fatTarget }, year) {
  if (!weightKg || !heightCm || !birthYear || !sex) return null;
  const rest = 10 * weightKg + 6.25 * heightCm - 5 * (year - birthYear) + (sex === 'm' ? 5 : -161);
  const kcal = kcalTarget ?? Math.round((rest * ACTIVITY + SURPLUS) / 50) * 50;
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
