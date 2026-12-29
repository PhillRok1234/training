const seg = (label, seconds, tone, more) => ({ label, seconds, tone, ...more });

export function intervalTimeline(rounds) {
  const out = [seg('Einrollen', 480, 'easy')];
  for (let i = 1; i <= rounds; i++) {
    out.push(seg(`Hart ${i} von ${rounds}`, 240, 'work'));
    if (i < rounds) out.push(seg('Locker', 180, 'easy'));
  }
  return [...out, seg('Ausrollen', 300, 'easy')];
}

export const easyTimeline = (minutes) => [seg('Locker, du kannst noch reden', minutes * 60, 'easy')];

const SIDES = ['links', 'rechts'];
const STRETCHES = [
  ['cat_cow', 'Katze-Kuh', 60],
  ['child_pose', 'Kindhaltung', 60],
  ['hip_flexor', 'Hüftbeuger', 45, 2],
  ['figure_four', 'Gesäß', 45, 2],
  ['hamstring_strap', 'Beinrückseite', 45, 2],
  ['butterfly_lying', 'Schmetterling', 60],
  ['lying_twist', 'Drehung', 45, 1],
  ['legs_on_chair', 'Ruhig atmen', 90],
];

/** Der Wechsel zeigt schon die nächste Übung. */
const withSwitch = (holds, seconds) =>
  holds.flatMap((h, i) => (i ? [{ ...h, label: `Gleich: ${h.label}`, seconds, tone: 'switch' }, h] : [h]));

export function stretchTimeline() {
  const holds = STRETCHES.flatMap(([exerciseId, label, seconds, perSide]) =>
    perSide
      ? Array.from({ length: perSide * 2 }, (_, i) => seg(`${label} ${SIDES[i % 2]}`, seconds, 'work', { exerciseId, side: SIDES[i % 2] }))
      : [seg(label, seconds, 'work', { exerciseId })]);
  return withSwitch(holds, 5);
}

const CORE = [['curl_up', 'Curl-up'], ['side_plank', 'Seitstütz'], ['bird_dog', 'Bird Dog']];
const CORE_REPS = { 1: [6, 4, 2], 2: [8, 6, 4] };

/** Kurze Halteübungen in drei fallenden Durchgängen, die Seite wechselt jedes Mal. */
export function coreTimeline(level) {
  const reps = CORE_REPS[level] ?? CORE_REPS[1];
  return withSwitch(CORE.flatMap(([exerciseId, label]) => reps.flatMap((n) =>
    Array.from({ length: n }, (_, i) => seg(`${label} ${SIDES[i % 2]}`, 10, 'work', { exerciseId, side: SIDES[i % 2] })))), 3);
}

export const totalMs = (segments) => segments.reduce((a, s) => a + s.seconds * 1000, 0);

export function positionAt(segments, elapsedMs) {
  let end = 0;
  for (let index = 0; index < segments.length; index++) {
    end += segments[index].seconds * 1000;
    if (elapsedMs < end) return { index, remainingMs: end - elapsedMs, done: false };
  }
  return { index: segments.length - 1, remainingMs: 0, done: true };
}

/** Alle noch kommenden Töne: drei kurze vor jedem Wechsel, ein langer beim Wechsel. */
export function cuesFrom(segments, elapsedMs) {
  const cues = [];
  let end = 0;
  for (const s of segments) {
    end += s.seconds * 1000;
    if (s.tone !== 'switch' && s.seconds > 3) for (const before of [3000, 2000, 1000]) cues.push({ inMs: end - before, type: 'short' });
    cues.push({ inMs: end, type: 'long' });
  }
  return cues.map((c) => ({ ...c, inMs: c.inMs - elapsedMs })).filter((c) => c.inMs > 0);
}
