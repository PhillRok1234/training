import { createAnalyze } from '../src/lib/analyze.js';
import { fit } from '../src/lib/photo.js';
import { createSpeech } from '../src/lib/speech.js';

const client = (answer) => ({ functions: { invoke: vi.fn(async () => answer) } });
test('Auswertung liefert das Ergebnis', async () => {
  const c = client({ data: { title: 'Skyr' }, error: null });
  expect(await createAnalyze(c)({ mode: 'meal' })).toEqual({ title: 'Skyr' });
  expect(c.functions.invoke).toHaveBeenCalledWith('analyze', { body: { mode: 'meal' } });
});
test('Fehler der Funktion kommt als Code an', () =>
  expect(createAnalyze(client({ data: null, error: { context: new Response('{"error":"limit"}', { status: 429 }) } }))({})).rejects.toMatchObject({ code: 'limit' }));
test('abgewiesene Anmeldung vor der Funktion', () =>
  expect(createAnalyze(client({ data: null, error: { context: new Response('nein', { status: 401 }) } }))({})).rejects.toMatchObject({ code: 'auth' }));
test('kein Netz', () =>
  expect(createAnalyze(client({ data: null, error: { context: new TypeError('Failed to fetch') } }))({})).rejects.toMatchObject({ code: 'offline' }));

test('Foto: längste Seite höchstens 1024, nie vergrößern', () => {
  expect(fit(4032, 3024)).toEqual({ width: 1024, height: 768 });
  expect(fit(3024, 4032)).toEqual({ width: 768, height: 1024 });
  expect(fit(400, 300)).toEqual({ width: 400, height: 300 });
});

class Fake {
  constructor() { Fake.last = this; }
  start() { this.started = true; }
  stop() { this.onend(); }
}
const say = (...parts) => Fake.last.onresult({ results: parts.map((transcript) => [{ transcript }]) });
test('ohne Spracherkennung nicht verfügbar', () => expect(createSpeech({}).available).toBe(false));
test('Sprache: deutsch, laufender Text, ein Ende', () => {
  const speech = createSpeech({ webkitSpeechRecognition: Fake });
  const onText = vi.fn();
  const onEnd = vi.fn();
  speech.listen(onText, onEnd);
  expect(Fake.last).toMatchObject({ lang: 'de-DE', started: true });
  say('drei Eier', ' und Brot');
  expect(onText).toHaveBeenLastCalledWith('drei Eier und Brot');
  speech.stop();
  expect(onEnd).toHaveBeenCalledTimes(1);
  expect(onEnd).toHaveBeenCalledWith(null);
});
test('Sprache: verweigertes Mikrofon wird gemeldet', () => {
  const onEnd = vi.fn();
  createSpeech({ webkitSpeechRecognition: Fake }).listen(() => {}, onEnd);
  Fake.last.onerror({ error: 'not-allowed' });
  Fake.last.onend();
  expect(onEnd).toHaveBeenCalledTimes(1);
  expect(onEnd).toHaveBeenCalledWith('not-allowed');
});
test('spätes Ende der alten Aufnahme nimmt der neuen nicht das Stoppen', () => {
  const made = [];
  class Two { constructor() { made.push(this); this.start = vi.fn(); this.stop = vi.fn(); } }
  const speech = createSpeech({ webkitSpeechRecognition: Two });
  speech.listen(() => {}, () => {});
  speech.listen(() => {}, () => {});
  made[0].onend();
  speech.stop();
  expect(made[1].stop).toHaveBeenCalled();
});
test('Mikrofon startet nicht: Fehler statt hängender Aufnahme', () => {
  class Bad { start() { throw new Error('nein'); } }
  const onEnd = vi.fn();
  createSpeech({ webkitSpeechRecognition: Bad }).listen(() => {}, onEnd);
  expect(onEnd).toHaveBeenCalledWith('start');
});
