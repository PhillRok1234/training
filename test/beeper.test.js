import { createBeeper } from '../src/lib/beeper.js';
import { createWakeLock } from '../src/lib/wakelock.js';

let log, ctx, session;
class FakeContext {
  constructor() {
    log.push(`neu:${session.type}`);
    ctx = this; this.state = 'suspended'; this.currentTime = 100; this.destination = {}; this.tones = [];
  }
  async resume() { log.push('resume'); if (this.blocked) throw new Error('nein'); this.set('running'); }
  async close() { this.set('closed'); }
  set(s) { this.state = s; this.onstatechange?.(); }
  createOscillator() {
    const t = { frequency: {}, connect: (x) => x, start: (at) => { t.at = at; }, stop: (at) => { if (at === undefined) t.off = true; else t.end = at; } };
    this.tones.push(t);
    return t;
  }
  createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: (x) => x }; }
}
const live = () => ctx.tones.filter((t) => !t.off);
let beeper;
beforeEach(() => { log = []; session = { type: 'auto' }; beeper = createBeeper({ audioSession: session, AudioContext: FakeContext, document }); });
afterEach(() => beeper.stop());

test('ambient, bevor der Kontext entsteht', async () => {
  expect(await beeper.start()).toBe(true);
  expect(log[0]).toBe('neu:ambient');
});
test('Kontext entsteht noch im Tippen, nicht erst danach', () => { beeper.start(); expect(log).toEqual(['neu:ambient', 'resume']); });
test('kurzer und langer Ton', async () => {
  await beeper.start();
  beeper.schedule(() => [{ inMs: 1000, type: 'short' }, { inMs: 2000, type: 'long' }]);
  expect(live().map((t) => [t.frequency.value, t.at, +(t.end - t.at).toFixed(2)])).toEqual([[880, 101, 0.15], [1320, 102, 0.7]]);
});
test('neuer Plan verwirft den alten', async () => {
  await beeper.start();
  beeper.schedule(() => [{ inMs: 1000, type: 'short' }]);
  beeper.schedule(() => [{ inMs: 5000, type: 'long' }]);
  expect(live().map((t) => t.at)).toEqual([105]);
});
test('nach Anruf: resume und neuer Plan ab jetzt', async () => {
  await beeper.start();
  let left = 60000;
  beeper.schedule(() => [{ inMs: left, type: 'long' }]);
  ctx.set('interrupted');
  expect(beeper.running()).toBe(false);
  left = 20000;
  log.length = 0;
  document.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  expect(log).toEqual(['resume']);
  expect(live().map((t) => t.at)).toEqual([120]);
});
test('auch ohne App-Wechsel: läuft der Ton wieder, wird neu geplant', async () => {
  await beeper.start();
  let left = 60000;
  beeper.schedule(() => [{ inMs: left, type: 'long' }]);
  ctx.set('interrupted');
  left = 30000;
  ctx.set('running');
  expect(live().map((t) => t.at)).toEqual([130]);
});
test('Ton lässt sich nicht starten: false, kein Fehler', async () => {
  class Blocked extends FakeContext { constructor() { super(); this.blocked = true; } }
  const b = createBeeper({ audioSession: session, AudioContext: Blocked, document });
  expect(await b.start()).toBe(false);
  b.stop();
});
test('Stop gibt den Ton frei', async () => {
  await beeper.start();
  beeper.stop();
  expect(ctx.state).toBe('closed');
  expect(session.type).toBe('auto');
  expect(await beeper.start()).toBe(true);
});
test('Bildschirm bleibt an und wird nach Rückkehr neu angefordert', async () => {
  const release = vi.fn(async () => {});
  const locks = [];
  const request = vi.fn(async () => { const l = { release, released: false }; locks.push(l); return l; });
  const w = createWakeLock({ wakeLock: { request }, document });
  await w.on();
  locks[0].released = true;
  document.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  expect(request).toHaveBeenCalledTimes(2);
  await w.off();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(request).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalled();
});
test('ein Ton, der gerade klingt, wird nicht abgeschnitten', async () => {
  await beeper.start();
  beeper.schedule(() => [{ inMs: 1000, type: 'long' }, { inMs: 9000, type: 'long' }]);
  ctx.currentTime = 100.99; // Anzeige ist dem Ton um Millisekunden voraus
  beeper.cancel();
  expect(live().map((t) => t.at)).toEqual([101]);
});
test('mehrfaches Anfordern hält nur eine Sperre', async () => {
  let held = 0;
  const request = vi.fn(async () => { held++; const l = { released: false, release: async () => { l.released = true; held--; } }; return l; });
  const w = createWakeLock({ wakeLock: { request }, document });
  await Promise.all([w.on(), w.on()]);
  await w.on();
  await w.off();
  expect(held).toBe(0);
});
