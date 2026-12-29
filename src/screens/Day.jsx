import React, { useState } from 'react';
import Activities from '../components/Activities.jsx';
import ExerciseCard from '../components/ExerciseCard.jsx';
import Meals from '../components/Meals.jsx';
import Supplements from '../components/Supplements.jsx';
import { dayMonth, isDay, longDay } from '../logic/dates.js';
import { sessionExercises } from '../logic/exercises.js';
import { targetFor } from '../logic/history.js';
import { formatNumber } from '../logic/numbers.js';
import { missingProtein } from '../logic/nutrition.js';
import { addDays, isStrength, LABELS, moveSession } from '../logic/schedule.js';

const RANK = { core: 1, stretch: 2 };
export const byOrder = (a, b) => (RANK[a.kind] ?? 0) - (RANK[b.kind] ?? 0) || (a.id < b.id ? -1 : 1);

const about = (s) => ({
  intervals: `${s.rounds} × 4 Min. hart auf dem Crosstrainer`,
  easy: `${s.minutes} Min. auf dem Crosstrainer, du kannst noch reden`,
  core: `${s.rounds === 2 ? 12 : 8} Min., Curl-up, Seitstütz und Bird Dog${s.optional ? ' (optional)' : ''}`,
  stretch: `15 Min., unterer Rücken und Hüfte${s.optional ? ' (optional)' : ''}`,
}[s.kind]);

function Move({ session, store, close }) {
  const [date, setDate] = useState(session.date);
  const [warned, setWarned] = useState(false);
  const apply = (force) => {
    if (!isDay(date)) return;
    if (date === session.date) { close(); return; }
    const { warning } = moveSession(store.get('sessions'), session.id, date);
    if (warning && !force) { setWarned(true); return; }
    store.put('sessions', { ...session, date });
    close();
  };
  return (
    <div className="move">
      <label>Neuer Tag<input type="date" value={date} onChange={(e) => { setDate(e.target.value); setWarned(false); }} /></label>
      {warned ? (
        <>
          <p role="alert">Zwei Krafttage hintereinander. Trotzdem verschieben?</p>
          <button onClick={() => apply(true)}>Trotzdem verschieben</button>
        </>
      ) : <button onClick={() => apply(false)}>Übernehmen</button>}
      <button className="plain" onClick={close}>Abbrechen</button>
    </div>
  );
}

function Logged({ sets }) {
  const names = [...new Set(sets.map((s) => s.exerciseName))];
  return names.map((name) => {
    const list = sets.filter((s) => s.exerciseName === name && s.kind !== 'warmup' && (s.reps ?? s.seconds) != null);
    if (!list.length) return null;
    return (
      <p key={name} className="logged">{name}
        <small>{list.map((s) => `${s.weightKg ? `${formatNumber(s.weightKg)} kg × ` : ''}${s.reps ?? `${s.seconds} Sek.`}`).join(' · ')}</small>
      </p>
    );
  });
}

function Session({ session, store, gates, now }) {
  const [moving, setMoving] = useState(false);
  const strength = isStrength(session.kind);
  const done = session.status === 'done';
  const sets = store.get('sets');
  const mine = sets.filter((s) => s.sessionId === session.id);
  const save = (change) => store.put('sessions', { ...session, ...change });
  return (
    <section className={done ? 'done' : ''}>
      <div className="head"><h2>{session.label}</h2>
        {done ? <span>erledigt</span> : <a className="go" href={`#/einheit/${session.id}`}>{mine.length ? 'Weiter' : 'Start'}</a>}
      </div>
      {!strength && <p>{about(session)}</p>}
      {strength && !done && (
        <>
          <div className="row">
            {[['gym', 'Gym'], ['home', 'Zu Hause']].map(([place, name]) => (
              <button key={place} aria-pressed={session.place === place}
                onClick={() => session.place !== place && save({ place, items: null })}>{name}</button>
            ))}
          </div>
          {sessionExercises(session, gates, store.get('exercises')).map((e, i) => (
            <ExerciseCard key={`${i}${e.id}`} exercise={e} sets={e.sets} target={targetFor(e, sets, session.id)} />
          ))}
        </>
      )}
      {done && <Logged sets={mine} />}
      {moving ? <Move session={session} store={store} close={() => setMoving(false)} /> : (
        <div className="row">
          {!done && <button onClick={() => setMoving(true)}>Verschieben</button>}
          <button onClick={() => save(done ? { status: 'planned', finishedAt: null } : { status: 'done', finishedAt: now().toISOString() })}>
            {done ? 'Wieder öffnen' : 'Als erledigt markieren'}
          </button>
        </div>
      )}
    </section>
  );
}

export default function Day({ store, date, today, now, go, ai }) {
  const all = store.get('sessions');
  const list = all.filter((s) => s.date === date && s.status !== 'skipped').sort(byOrder);
  const settings = store.get('settings')[0] ?? {};
  const next = all.filter((s) => s.date > date && s.status === 'planned').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : byOrder(a, b)))[0];
  const addStretch = () => {
    let id = `${date}-stretch`;
    for (let n = 2; all.some((s) => s.id === id); n++) id = `${date}-stretch-${n}`;
    store.put('sessions', { id, date, kind: 'stretch', label: LABELS.stretch, place: 'home', status: 'planned', optional: false });
  };
  return (
    <main>
      <header className="bar">
        <button aria-label="Voriger Tag" onClick={() => go(`#/tag/${addDays(date, -1)}`)}>‹</button>
        <h1>{longDay(date)}</h1>
        <button aria-label="Nächster Tag" onClick={() => go(`#/tag/${addDays(date, 1)}`)}>›</button>
      </header>
      <div className="row">
        {date !== today && <button onClick={() => go('#/')}>Heute</button>}
        <button onClick={() => go(`#/kalender/${date}`)}>Kalender</button>
      </div>
      {!list.length && (
        <section>
          <p>{date === today ? 'Heute ist nichts geplant.' : 'An diesem Tag ist nichts geplant.'}</p>
          {next && <a className="next" href={`#/tag/${next.date}`}>Als Nächstes: {next.label} am {dayMonth(next.date)}</a>}
        </section>
      )}
      {list.map((s) => <Session key={s.id} session={s} store={store} gates={{ backOk: !!settings.backOk }} now={now} />)}
      {!list.some((s) => s.kind === 'stretch') && <button className="wide" onClick={addStretch}>Dehnen ergänzen</button>}
      <Activities store={store} date={date} now={now} ai={ai} />
      <Meals store={store} date={date} settings={settings} now={now} ai={ai} />
      <Supplements store={store} date={date} creatineOk={!!settings.creatineOk}
        missing={date === today ? missingProtein(store.get('meals'), settings, date) : null} />
    </main>
  );
}
