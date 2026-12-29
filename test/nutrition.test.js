import { amountFactor, dayTotals, frequent, sumItems, targets } from '../src/logic/nutrition.js';

const s = { weightKg: 80, heightCm: 180, birthYear: 1987, sex: 'm' };
test('Ziele', () => expect(targets(s, 2027)).toEqual({ kcal: 2950, proteinG: 128, fatG: 64, carbsG: 466 }));
test('Formel Frau rechnet weniger', () => expect(targets({ ...s, sex: 'f' }, 2027).kcal).toBe(2700));
test('eigener Wert geht vor, Rest rechnet mit', () => expect(targets({ ...s, kcalTarget: 2500 }, 2027)).toMatchObject({ kcal: 2500, carbsG: 353 }));
test('Kohlenhydrate nie negativ', () => expect(targets({ ...s, kcalTarget: 500 }, 2027).carbsG).toBe(0));
test.each(['weightKg', 'heightCm', 'birthYear', 'sex'])('ohne %s keine Ziele', (k) => expect(targets({ ...s, [k]: null }, 2027)).toBeNull());
test('Gelöschtes und andere Tage zählen nicht', () => expect(dayTotals([
  { date: 'd', kcal: 500, proteinG: 30, carbsG: 50, fatG: 10 }, { date: 'd', kcal: 900, proteinG: 9, carbsG: 9, fatG: 9, deleted: true },
  { date: 'x', kcal: 700, proteinG: 9, carbsG: 9, fatG: 9 }], 'd')).toEqual({ kcal: 500, proteinG: 30, carbsG: 50, fatG: 10 }));
test('Summe ohne Rundungsreste', () => expect(sumItems([
  { kcal: 100, proteinG: 0.1, carbsG: 1, fatG: 0 }, { kcal: 50, proteinG: 0.2, carbsG: 1, fatG: 0 }])).toEqual({ kcal: 150, proteinG: 0.3, carbsG: 2, fatG: 0 }));
test('häufige Mahlzeiten: ab zweimal, häufigste zuerst, neueste Fassung', () => {
  const m = (title, eatenAt, kcal, more) => ({ id: title + eatenAt, title, eatenAt, kcal, ...more });
  const list = [m('Skyr', '1', 100), m('Brot', '2', 1), m('Skyr ', '4', 130), m('skyr', '3', 110), m('Brot', '5', 2), m('Pizza', '6', 9), m('Pizza', '7', 9, { deleted: true })];
  expect(frequent(list).map((x) => x.kcal)).toEqual([130, 2]);
  expect(frequent(list, 1)).toHaveLength(1);
});
test.each([['200 g', '300 g', 1.5], ['1 Scheibe, ca. 50 g', '2 Scheiben, ca. 50 g', 2], ['1 Scheibe, ca. 50 g', '1 Scheibe, ca. 75 g', 1.5], ['1,5 l', '3 l', 2],
  ['200 g', '1 kg', 1], ['200 g', '', 1], ['200 g', '0 g', 1], ['eine Portion', 'zwei Portionen', 1], ['200 g', '200 g', 1]])(
  'Menge %s auf %s: Faktor %s', (a, b, f) => expect(amountFactor(a, b)).toBe(f));
