import { nextSetNo } from '../src/logic/setno.js';

test('nächste Satznummer ist immer frei, auch nach dem Löschen', () => {
  expect(nextSetNo([])).toBe(1);
  expect(nextSetNo([{ setNo: 1 }, { setNo: 3 }])).toBe(4);
});
