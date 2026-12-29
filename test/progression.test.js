import { estimateMax, workingWeight, nextTarget } from '../src/logic/progression.js';

const press = { id: 'chest_press', kind: 'weight', stepKg: 2.5 };
const s = (weightKg, ...reps) => ({ weightKg, sets: reps.map((r) => ({ reps: r })), backPain: false });

test('Maximum mit Reserve', () => expect(estimateMax(40, 8, 2)).toBeCloseTo(53.33, 1));
test('Arbeitsgewicht 70 %, abgerundet', () => expect(workingWeight(53.33, 2.5)).toBe(35));
test('Arbeitsgewicht nie unter einem Schritt', () => expect(workingWeight(2, 2.5)).toBe(2.5));
test('alle Sätze 12: ein Schritt mehr', () => expect(nextTarget(press, [s(40, 12, 12, 12)]).weightKg).toBe(42.5));
test('nicht alle 12: gleiches Gewicht', () => expect(nextTarget(press, [s(40, 12, 12, 10)]).weightKg).toBe(40));
test('nur ein Satz mit 12 reicht nicht', () => expect(nextTarget(press, [s(40, 12)]).weightKg).toBe(40));
test('zweimal unter 6: 10 % weniger, abgerundet', () => expect(nextTarget(press, [s(40, 5, 5, 5), s(40, 5, 5, 4)]).weightKg).toBe(35));
test('einmal unter 6: bleibt', () => expect(nextTarget(press, [s(40, 5, 5, 5), s(40, 8, 8, 8)]).weightKg).toBe(40));
test('Rückenschmerz schlägt Steigerung', () => {
  const t = nextTarget(press, [{ ...s(40, 12, 12, 12), backPain: true }]);
  expect(t).toMatchObject({ weightKg: 40, reason: 'pain' });
});
test('ohne Gewicht ab 15 schwerere Variante', () =>
  expect(nextTarget({ id: 'glute_bridge', kind: 'reps', harderId: 'glute_bridge_single' }, [s(0, 15, 15, 15)]).reason).toBe('harder'));
test('ohne Gewicht sonst eine Wiederholung mehr', () =>
  expect(nextTarget({ id: 'pushup', kind: 'reps' }, [s(0, 10, 9, 8)])).toMatchObject({ reps: 9, reason: 'up' }));
test('Zeit ab 45 Sek. schwerere Variante', () =>
  expect(nextTarget({ id: 'side_plank', kind: 'time', harderId: 'x' }, [{ sets: [{ seconds: 45 }, { seconds: 45 }] }]).reason).toBe('harder'));
test('Zeit ohne schwerere Variante bleibt bei 45', () =>
  expect(nextTarget({ id: 'side_plank', kind: 'time' }, [{ sets: [{ seconds: 45 }, { seconds: 45 }] }])).toMatchObject({ seconds: 45, reason: 'same' }));
test('ohne Verlauf: Test nötig', () => expect(nextTarget(press, []).reason).toBe('test'));
test('wer der Vorgabe folgt, steigert sich: 10, 11, 12, dann mehr Gewicht', () => {
  const history = [s(35, 10, 10, 10)];
  const seen = [];
  for (let i = 0; i < 3; i++) {
    const t = nextTarget(press, history);
    seen.push([t.weightKg, t.reps]);
    history.unshift(s(t.weightKg, t.reps, t.reps, t.reps));
  }
  expect(seen).toEqual([[35, 11], [35, 12], [37.5, 10]]);
});
