import React, { useEffect, useMemo } from 'react';
import { Pictures } from '../components/ExerciseCard.jsx';
import Icon from '../components/Icon.jsx';
import { clock, Dial, SoundHint, useClock } from '../components/Countdown.jsx';
import { coreTimeline, easyTimeline, intervalTimeline, stretchTimeline, totalMs } from '../logic/timeline.js';

const INTRO = {
  intervals: 'Hart heißt: nach 2 Minuten kannst du nur noch einzelne Wörter sagen. Locker heißt: Puls wieder runter.',
  easy: 'So locker, dass du dich dabei unterhalten könntest.',
  core: 'Anspannen und ruhig weiteratmen. Zieht es im Rücken oder ins Bein, auslassen.',
  stretch: 'Ziehen ist in Ordnung, Schmerz nicht. Dann die Übung auslassen.',
};
const BUILD = {
  intervals: (s) => intervalTimeline(s.rounds ?? 4),
  easy: (s) => easyTimeline(s.minutes ?? 40),
  core: (s) => coreTimeline(s.rounds ?? 1),
  stretch: stretchTimeline,
};
const build = (s) => BUILD[s.kind](s);

function Running({ segments, run, setRun, now, beeper, catalog, finish }) {
  const at = useClock({ segments, startedAt: run.startedAt, pausedAt: run.pausedAt, now, beeper });
  if (at.done) {
    return (
      <section>
        <p className="phase">Geschafft</p>
        <button className="go" onClick={finish}>Fertig, eintragen</button>
      </section>
    );
  }
  const segment = segments[at.index];
  const next = segments[at.index + 1];
  const exercise = segment.exerciseId && catalog.find((e) => e.id === segment.exerciseId);
  const time = () => now().getTime(); // erst beim Tippen lesen, die Anzeige kann stehen
  return (
    <div className={`timer ${segment.tone}`}>
      <Dial segment={segment} remainingMs={at.remainingMs} />
      <p>{next && segment.tone !== 'switch' ? `Danach: ${next.label.replace('Gleich: ', '')} · ` : ''}insgesamt noch {clock(at.leftMs)}</p>
      <div className="row">
        {run.pausedAt
          ? <button onClick={() => { beeper.start(); setRun({ startedAt: run.startedAt + time() - run.pausedAt }); }}>Weiter</button>
          : <button onClick={() => setRun({ ...run, pausedAt: time() })}>Anhalten</button>}
        <button onClick={() => setRun({ ...run, startedAt: run.startedAt - at.remainingMs })}>Überspringen</button>
      </div>
      {!run.pausedAt && <SoundHint beeper={beeper} />}
      {exercise && <><Pictures exercise={exercise} /><p>{exercise.cue}</p></>}
    </div>
  );
}

export default function Timed({ store, session, now, beeper, go }) {
  const segments = useMemo(() => build(session), [session.id]);
  const run = store.run(session.id);
  const setRun = (value) => store.setRun(session.id, value);
  const back = `#/tag/${session.date}`;
  useEffect(() => () => beeper.stop(), []);
  const finish = () => {
    store.put('sessions', { ...session, status: 'done', finishedAt: now().toISOString() });
    setRun(null);
    go(back);
  };
  return (
    <main>
      <header className="bar"><button className="round" aria-label="Zurück" onClick={() => go(back)}><Icon name="back" /></button><h1>{session.label}</h1><span /></header>
      {run.startedAt ? (
        <>
          <Running {...{ segments, run, setRun, now, beeper, finish }} catalog={store.get('exercises')} />
          <button className="plain wide" onClick={() => { setRun(null); go(back); }}>Abbrechen</button>
        </>
      ) : (
        <section>
          <p>{INTRO[session.kind]}</p>
          <p>Dauer {Math.round(totalMs(segments) / 60000)} Min. Drei kurze Töne kündigen den Wechsel an, der lange ist der Start.</p>
          <button className="go" onClick={() => { beeper.start(); setRun({ startedAt: now().getTime() }); }}>Los</button>
        </section>
      )}
    </main>
  );
}
