import { buildRequest } from './prompt.js';
import { isValid } from './schema.js';

const MAX_IMAGE = 2_000_000; // Base64-Zeichen, entspricht 1,5 MB
const fail = (status, error) => ({ status, body: { error } });
const optional = (v, max) => v == null || (typeof v === 'string' && v.length <= max);
const isImage = (i) => i?.mediaType === 'image/jpeg' && typeof i.data === 'string' && i.data.length > 0 && i.data.length <= MAX_IMAGE && /^[A-Za-z0-9+/]+={0,2}$/.test(i.data);
const isExercise = (e) => typeof e?.id === 'string' && e.id.length <= 100 && typeof e.name === 'string' && e.name.length <= 200;

function isInput(b) {
  if (!b || typeof b !== 'object' || !Object.hasOwn(isValid, b.mode)) return false;
  if (!optional(b.text, 2000) || !optional(b.question, 500) || !optional(b.answer, 500)) return false;
  if (b.image != null && !isImage(b.image)) return false;
  if (b.exercises != null && !(Array.isArray(b.exercises) && b.exercises.length <= 200 && b.exercises.every(isExercise))) return false;
  return !!b.text?.trim() || b.image != null;
}

/** takeCall() zählt den Aufruf und sagt, ob er erlaubt ist. askClaude(anfrage) liefert die Antwort der KI. */
export const createHandler = ({ takeCall, askClaude }) => async (body) => {
  if (!isInput(body)) return fail(400, 'input');
  try {
    if (!(await takeCall())) return fail(429, 'limit');
    const message = await askClaude(buildRequest(body));
    if (message.stop_reason !== 'end_turn') return fail(502, 'ai');
    const result = JSON.parse(message.content.find((c) => c.type === 'text').text);
    // Übung genannt, aber keine Sätze: ein leerer Satz, den das Formular nachfragt.
    if (body.mode === 'log') result?.entries?.forEach?.((e) => { if (e?.type === 'strength' && e.sets?.length === 0) e.sets = [{ weightKg: null, reps: null, seconds: null }]; });
    if (!isValid[body.mode](result)) return fail(502, 'ai');

    if (body.answer) result.question = null;
    if (!(result.items ?? result.entries).length && !result.question) return fail(422, 'nothing_found');
    if (body.mode === 'log') {
      const known = new Set((body.exercises ?? []).map((e) => e.id));
      result.entries = result.entries.map((e) => (e.type === 'strength' && !known.has(e.exerciseId) ? { ...e, exerciseId: null } : e));
    }
    return { status: 200, body: result };
  } catch (e) {
    if (e?.auth) return fail(401, 'auth');
    // Nur Art und Status, nie Text: Der könnte Eingaben enthalten.
    console.error('analyze', e?.name, e?.status);
    return fail(502, 'ai');
  }
};
