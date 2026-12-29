const both = (id) => ({ gym: id, home: id });

export const SLOTS = {
  strength_a: [{ gym: 'leg_press', home: 'split_squat_db' }, both('bench_press_db'), { gym: 'row_chest_supported', home: 'row_one_arm' }, { gym: 'leg_curl', home: 'glute_bridge' }, both('shoulder_press_seated'), both('dead_bug'), both('side_plank')],
  strength_b: [{ gym: 'hip_thrust', home: 'glute_bridge_single' }, { gym: 'chest_press', home: 'pushup' }, { gym: 'lat_pulldown', home: 'row_one_arm' }, both('split_squat_db'), { gym: 'row_chest_supported', home: 'shoulder_press_seated' }, { gym: 'pallof_press', home: 'bird_dog' }, both('side_plank')],
  strength_c: [{ gym: 'leg_press', home: 'split_squat_db' }, { gym: 'bench_press_db', home: 'pushup' }, { gym: 'row_chest_supported', home: 'row_one_arm' }, { gym: 'leg_curl', home: 'glute_bridge' }, { gym: 'lat_pulldown', home: 'shoulder_press_seated' }, both('dead_bug'), both('bird_dog')],
};

export const LABELS = { strength_a: 'Kraft A', strength_b: 'Kraft B', strength_c: 'Kraft C', intervals: 'Intervalle', easy: 'Lockeres Cardio', stretch: 'Dehnen', core: 'Rückenblock', strength_free: 'Krafttraining frei', sauna: 'Sauna' };
export const isStrength = (kind) => kind.startsWith('strength');

// Sonntag = 0
const WEEK = { 0: ['stretch'], 1: ['intervals', 'stretch'], 2: ['strength_a'], 3: ['easy', 'stretch'], 4: ['strength_b'], 5: ['intervals', 'stretch'], 6: ['strength_c'] };
const CHANGES = {
  '2027-01-08': ['easy', 'stretch'],
  '2027-01-13': ['intervals', 'stretch'],
  '2027-01-14': [],
  '2027-01-15': ['strength_b', 'stretch'],
  '2027-01-16': [],
  '2027-01-17': ['strength_c', 'stretch'],
};
const START = '2027-01-04';
const END = '2027-01-29';

const LONGER_CORE = '2027-01-18';
/** Der Rückenblock gehört vor das Dehnen, außer an Krafttagen: dort ist der Rumpf schon dabei. */
const withCore = (kinds) => (kinds.some(isStrength) ? kinds : kinds.flatMap((k) => (k === 'stretch' ? ['core', k] : [k])));

const DAY = 864e5;
export const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);

export function buildPlan() {
  const out = [];
  for (let date = START; date <= END; date = addDays(date, 1)) {
    const weekday = new Date(date).getUTCDay();
    for (const kind of withCore(CHANGES[date] ?? WEEK[weekday])) {
      const s = { id: `${date}-${kind}`, date, kind, label: LABELS[kind] };
      if (isStrength(kind)) s.slots = SLOTS[kind];
      if (kind === 'intervals') s.rounds = date === START ? 3 : 4;
      if (kind === 'easy') s.minutes = date === '2027-01-08' ? 30 : 40;
      if (kind === 'core') s.rounds = date < LONGER_CORE ? 1 : 2;
      if (['core', 'stretch'].includes(kind) && weekday === 0) s.optional = true;
      out.push(s);
    }
  }
  return out;
}

export function moveSession(sessions, id, newDate) {
  const moved = sessions.map((s) => (s.id === id ? { ...s, date: newDate } : s));
  const me = moved.find((s) => s.id === id);
  const clash = isStrength(me.kind) && moved.some((s) => s.id !== id && isStrength(s.kind) && s.status !== 'skipped'
    && Math.abs(Date.parse(s.date) - Date.parse(newDate)) <= DAY);
  return { sessions: moved, warning: clash ? 'back_to_back' : null };
}
