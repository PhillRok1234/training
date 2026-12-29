const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const list = (items) => ({ type: 'array', items });
const orNull = (schema) => ({ anyOf: [schema, { type: 'null' }] });
const text = { type: 'string' };
const number = { type: 'number' };
const integer = { type: 'integer' };
const INTENSITY = ['easy', 'medium', 'hard'];

export const SCHEMAS = {
  meal: object({
    title: text,
    items: list(object({ name: text, amount: text, kcal: number, proteinG: number, carbsG: number, fatG: number })),
    question: orNull(text),
  }),
  log: object({
    entries: list({
      anyOf: [
        object({
          type: { type: 'string', enum: ['strength'] }, exerciseId: orNull(text), name: text,
          sets: list(object({ weightKg: orNull(number), reps: orNull(integer), seconds: orNull(integer) })),
        }),
        object({ type: { type: 'string', enum: ['sport'] }, name: text, minutes: orNull(integer), intensity: orNull({ type: 'string', enum: INTENSITY }), hardMinutes: orNull(integer) }),
        object({ type: { type: 'string', enum: ['sauna'] }, rounds: orNull(integer), minutes: orNull(integer), tempC: orNull(integer) }),
      ],
    }),
    question: orNull(text),
  }),
};

// Zahlengrenzen kennt das Antwortformat nicht, deshalb hier ein eigener Prüfer.
const isText = (v, max = 200) => typeof v === 'string' && v.length <= max;
const isName = (v) => isText(v) && v.trim() !== '';
const between = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const maybe = (v, min, max) => v === null || (Number.isInteger(v) && between(v, min, max));
const isQuestion = (v) => v === null || isText(v, 500);

const isItem = (i) => isName(i?.name) && isText(i.amount) && between(i.kcal, 0, 5000) && ['proteinG', 'carbsG', 'fatG'].every((k) => between(i[k], 0, 1000));
const isSet = (s) => !!s && (s.weightKg === null || between(s.weightKg, 0, 500)) && maybe(s.reps, 1, 200) && maybe(s.seconds, 1, 3600);
const ENTRY = {
  strength: (e) => isName(e.name) && (e.exerciseId === null || isText(e.exerciseId)) && Array.isArray(e.sets) && e.sets.length > 0 && e.sets.length <= 20 && e.sets.every(isSet),
  sport: (e) => isName(e.name) && maybe(e.minutes, 1, 1440) && maybe(e.hardMinutes, 0, 1440) && (e.intensity === null || INTENSITY.includes(e.intensity)),
  sauna: (e) => maybe(e.rounds, 1, 20) && maybe(e.minutes, 1, 240) && maybe(e.tempC, 30, 130),
};
const isEntry = (e) => !!e && Object.hasOwn(ENTRY, e.type) && ENTRY[e.type](e);

export const isValid = {
  meal: (v) => !!v && isText(v.title) && isQuestion(v.question) && Array.isArray(v.items) && v.items.length <= 50 && v.items.every(isItem),
  log: (v) => !!v && isQuestion(v.question) && Array.isArray(v.entries) && v.entries.length <= 50 && v.entries.every(isEntry),
};
