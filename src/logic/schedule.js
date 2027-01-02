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
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Die zwei freien Tage mit dem meisten Abstand, möglichst nicht direkt nach einem festen Termin. */
function strengthDays(free, fixed) {
  const near = (day, n) => fixed.some((f) => f.weekday === (day + n + 7) % 7);
  let best = null;
  free.forEach((a, i) => free.slice(i + 1).forEach((b) => {
    const gap = Math.min((b - a + 7) % 7, (a - b + 7) % 7);
    if (gap < 2) return;
    const cost = 3 - gap + [a, b].reduce((sum, d) => sum + (near(d, -1) ? 2 : 0) + (near(d, 1) ? 1 : 0), 0);
    if (!best || cost < best.cost) best = { cost, days: [a, b] };
  }));
  return best?.days ?? free.slice(0, 1);
}

/**
 * Wochenmuster je Wochentag. Feste Termine ({ weekday, name, optional }) stehen fest und zählen als hartes Cardio,
 * dazu kommen zweimal Kraft und dreimal Dehnen.
 */
export function weekFor(fixed = []) {
  const week = Object.fromEntries(ORDER.map((d) => [d, []]));
  if (!fixed.length) return Object.fromEntries(Object.entries(WEEK).map(([d, kinds]) => [d, kinds.map((kind) => ({ kind }))]));
  fixed.forEach((f) => week[f.weekday].push({ kind: 'sport', label: f.name, optional: !!f.optional }));
  const free = ORDER.filter((d) => !week[d].length);
  strengthDays(free, fixed).forEach((d, i) => week[d].push({ kind: ['strength_a', 'strength_b'][i] }));
  const rest = free.filter((d) => !week[d].length);
  const sure = fixed.filter((f) => !f.optional).length;
  const cardio = [...Array(Math.max(0, 2 - sure)).fill('intervals'), ...(sure < 2 ? ['easy'] : [])];
  cardio.slice(0, rest.length).forEach((kind, i) => week[rest[i]].push({ kind }));
  const calm = [...rest.filter((d) => d !== 0), ...fixed.map((f) => f.weekday), ...rest.filter((d) => d === 0)];
  calm.slice(0, 3).forEach((d) => week[d].push({ kind: 'stretch' }));
  return week;
}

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

function unit(date, kind, more) {
  const s = { id: `${date}-${kind}`, date, kind, label: more?.label ?? LABELS[kind] };
  if (more?.optional) s.optional = true;
  if (isStrength(kind)) s.slots = SLOTS[kind];
  if (kind === 'intervals') s.rounds = date === START ? 3 : 4;
  if (kind === 'easy') s.minutes = date === '2027-01-08' ? 30 : 40;
  if (kind === 'core') s.rounds = date < LONGER_CORE ? 1 : 2;
  if (['core', 'stretch'].includes(kind) && new Date(date).getUTCDay() === 0) s.optional = true;
  return s;
}

export function buildPlan() {
  const out = [];
  for (let date = START; date <= END; date = addDays(date, 1)) {
    const weekday = new Date(date).getUTCDay();
    for (const kind of withCore(CHANGES[date] ?? WEEK[weekday])) {
      out.push(unit(date, kind));
    }
  }
  return out;
}

const mondayOf = (date) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));

/** Einheiten der nächsten Woche nach demselben Muster. null, solange noch eine spätere Woche geplant ist. */
export function nextWeek(sessions, today) {
  // Das Datum in der Kennung ist das geplante. Eine verschobene Einheit soll keine Woche überspringen.
  const planned = sessions.filter((s) => s.kind in SLOTS || s.kind === 'intervals' || s.kind === 'easy' || s.kind === 'sport').map((s) => s.id.slice(0, 10));
  const last = planned.length ? mondayOf(planned.reduce((a, d) => (d > a ? d : a))) : null;
  const current = mondayOf(today);
  if (last && last > current) return null;
  const monday = last === null || last < addDays(current, -7) ? current : addDays(last, 7);
  // Mit festen Terminen gilt das eigene Muster: die zuletzt geplante Woche, auch wenn einzelne Einheiten verschoben wurden.
  const own = last && sessions.some((s) => s.kind === 'sport' && mondayOf(s.id.slice(0, 10)) === last)
    ? sessions.filter((s) => /^.{10}-[a-z_]+$/.test(s.id) && mondayOf(s.id.slice(0, 10)) === last && s.id.slice(11) !== 'strength_free') : null;
  const withBack = sessions.some((s) => s.kind === 'core');
  const known = new Set(sessions.map((s) => s.id));
  const out = [];
  for (let n = 0; n < 7; n++) {
    const date = addDays(monday, n);
    if (date < today) continue;
    const weekday = new Date(date).getUTCDay();
    const units = own ? own.filter((s) => new Date(s.id.slice(0, 10)).getUTCDay() === weekday).map((s) => ({ ...s, kind: s.id.slice(11) }))
      : (withBack ? withCore(WEEK[weekday]) : WEEK[weekday]).map((kind) => ({ kind }));
    for (const u of units) {
      const s = { ...unit(date, u.kind, u.kind === 'sport' ? u : null), place: 'gym', items: null, status: 'planned', finishedAt: null };
      if (!known.has(s.id)) out.push(s);
    }
  }
  return out;
}

const START_WEEKS = 4;
/** Plan für ein neues Konto: das Wochenmuster ohne persönliche Ausnahmen, frühestens ab dem Programmstart. */
export function startPlan(today, fixed = []) {
  const week = weekFor(fixed);
  const from = today < START ? START : today;
  const end = addDays(mondayOf(from), START_WEEKS * 7);
  const out = [];
  for (let date = from; date < end; date = addDays(date, 1)) {
    for (const { kind, ...more } of week[new Date(date).getUTCDay()]) {
      const s = { ...unit(date, kind, more), place: 'gym', items: null, status: 'planned', finishedAt: null };
      if (kind === 'intervals') s.rounds = out.some((x) => x.kind === kind) ? 4 : 3;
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
