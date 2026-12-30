import React, { useEffect, useState } from 'react';
import Capture from '../components/Capture.jsx';
import Countdown from '../components/Countdown.jsx';
import Icon from '../components/Icon.jsx';
import { BigPicture, targetText } from '../components/ExerciseCard.jsx';
import Logged, { countSets, setsSaved } from '../components/Logged.jsx';
import LogReview, { exerciseList } from '../components/LogReview.jsx';
import { alternativeFor, choices, keyOf, sessionExercises, toItems } from '../logic/exercises.js';
import { targetFor } from '../logic/history.js';
import { formatNumber, parseNumber } from '../logic/numbers.js';
import { nextSetNo, removeSet } from '../logic/setno.js';
import { floorTo } from '../logic/progression.js';

const CARDIO = [{ label: 'Crosstrainer, locker', seconds: 300, tone: 'easy' }];
const WARMUP = [{ share: 0.5, reps: 8 }, { share: 0.75, reps: 5 }];
const WARMUP_REST = 60;
const WHY = {
  same: 'Schaffst du alle 3 Sätze mit 12, gibt es nächstes Mal mehr Gewicht.',
  tested: 'Dein Startgewicht aus dem Test.',
  up: 'Letztes Mal geschafft, deshalb etwas mehr.',
  down: 'Zweimal zu schwer, deshalb 10 % weniger.',
  hold: 'Du bist heute schlecht erholt, deshalb keine Steigerung.',
  pain: 'Letztes Mal hat der Rücken gezogen, deshalb keine Steigerung.',
};
const isMeasured = (s) => (s.reps ?? s.seconds) != null;
const holdSegments = (exercise, seconds) => {
  const ready = (label) => ({ label, seconds: 5, tone: 'switch' });
  return exercise.perSide
    ? [ready('Gleich: links'), { label: 'Links', seconds, tone: 'work' }, ready('Gleich: rechts'), { label: 'Rechts', seconds, tone: 'work' }]
    : [ready('Gleich geht es los'), { label: 'Halten', seconds, tone: 'work' }];
};

/** Was steht bei dieser Übung als Nächstes an? */
function stepFor(exercise, index, mine, target) {
  const of = (kind) => mine.filter((s) => s.kind === kind);
  const work = of('work').filter(isMeasured);
  if (exercise.ended) return { type: 'done' };
  if (mine.some((s) => s.backPain)) return { type: 'pain' };
  if (work.length >= exercise.sets) return { type: 'done' };
  const tested = of('test').length > 0;
  const weighted = exercise.kind === 'weight' && !exercise.free;
  if (weighted && target.weightKg === null && !work.length) return { type: 'test', kind: 'test', setNo: 1, reps: null, weightKg: null };
  const warm = of('warmup').length;
  if (weighted && index < 2 && !tested && !work.length && warm < WARMUP.length) {
    const { share, reps } = WARMUP[warm];
    return { type: 'warmup', kind: 'warmup', setNo: warm + 1, reps, weightKg: floorTo(target.weightKg * share, exercise.stepKg) };
  }
  return {
    type: 'work', kind: 'work', setNo: nextSetNo(work), count: work.length + 1,
    reps: exercise.free ? null : target.reps, seconds: target.seconds,
    weightKg: work.length ? work.at(-1).weightKg : target.weightKg,
  };
}

/** Zahl mit Minus und Plus. Der Schritt landet immer auf einem Vielfachen, 11 kg + 2,5 ergibt 12,5. */
function Stepper({ label, name, value, onChange, by, decimal }) {
  const id = `feld-${name}`;
  const n = parseNumber(value);
  const move = (dir) => {
    const at = (Number.isNaN(n) ? 0 : n ?? 0) / by;
    const to = (dir > 0 ? Math.floor(at + 1 + 1e-9) : Math.ceil(at - 1 - 1e-9)) * by;
    onChange(formatNumber(Math.max(0, Math.round(to * 100) / 100)));
  };
  return (
    <div className="stepper">
      <label htmlFor={id}>{label}</label>
      <div>
        <button aria-label={`${name} weniger`} onClick={() => move(-1)}><Icon name="minus" /></button>
        <input id={id} inputMode={decimal ? 'decimal' : 'numeric'} value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} />
        <button aria-label={`${name} mehr`} onClick={() => move(1)}><Icon name="plus" /></button>
      </div>
    </div>
  );
}

function SetForm({ exercise, step, onSave, onHold, button }) {
  const time = exercise.kind === 'time';
  const hasWeight = exercise.kind === 'weight';
  const [weight, setWeight] = useState(formatNumber(step.weightKg));
  const [amount, setAmount] = useState(formatNumber(time ? step.seconds : step.reps));
  const [alert, setAlert] = useState('');
  const badAmount = () => setAlert(`Bitte ganze ${time ? 'Sekunden' : 'Wiederholungen'} eintragen.`);
  const isCount = (n) => Number.isInteger(n) && n > 0;
  const hold = () => { const n = parseNumber(amount); if (isCount(n)) onHold(n); else badAmount(); };
  const save = (reserve = null) => {
    const w = hasWeight ? parseNumber(weight) : null;
    const n = parseNumber(amount);
    if (Number.isNaN(w) || (hasWeight && !exercise.free && !w)) { setAlert('Bitte ein Gewicht eintragen.'); return; }
    if (!isCount(n)) { badAmount(); return; }
    onSave({ weightKg: w, reps: time ? null : n, seconds: time ? n : null, reserve });
  };
  const w = parseNumber(weight);
  return (
    <>
      <div className="fields">
        {hasWeight && <Stepper decimal name="Gewicht" label={exercise.perHand ? 'Gewicht je Hantel in kg' : 'Gewicht in kg'} value={weight} onChange={setWeight} by={exercise.stepKg || 1} />}
        <Stepper name={time ? 'Zeit' : 'Anzahl'} label={time ? 'Sekunden' : 'Wiederholungen'} value={amount} onChange={setAmount} by={time ? 5 : 1} />
      </div>
      {alert && <p role="alert">{alert}</p>}
      {time && onHold && <button className="wide" onClick={hold}>Uhr starten</button>}
      {step.type === 'test' ? (
        <>
          {w > 0 && <p>Vorher aufwärmen: {WARMUP.map(({ share, reps }) => `${formatNumber(floorTo(w * share, exercise.stepKg))} kg × ${reps}`).join(', dann ')}.</p>}
          <p className="phase">Wie viele hättest du noch geschafft?</p>
          <div className="row">
            {[0, 1, 2, 3, 4].map((n) => <button key={n} aria-label={n === 4 ? '4 oder mehr' : String(n)} onClick={() => save(n)}>{n === 4 ? '4+' : n}</button>)}
          </div>
        </>
      ) : <button className="go" onClick={() => save(step.reserve ?? null)}><Icon name="check" />{button}</button>}
    </>
  );
}

function Picker({ list, options, catalog, title, onPick, onClose }) {
  const [name, setName] = useState('');
  const free = name.trim();
  const same = (e) => e.name.toLowerCase() === free.toLowerCase();
  const taken = list.some(same);
  const known = options.find(same);
  // Sonst ließe sich die Rückensperre durch Eintippen umgehen.
  const blocked = !taken && !known && catalog.some(same);
  return (
    <section>
      <h2>{title}</h2>
      {options.map((e) => <button key={e.id} className="wide" onClick={() => onPick(e)}>{e.name}</button>)}
      <label className="field">Eigene Übung<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      {free && taken && <p role="alert">Steht schon in dieser Einheit.</p>}
      {blocked && <p role="alert">Diese Übung ist gesperrt oder hier nicht möglich.</p>}
      <div className="row">
        <button disabled={!free || taken || blocked} onClick={() => onPick(known ?? { id: null, name: free })}>Übernehmen</button>
        <button className="plain" onClick={onClose}>Abbrechen</button>
      </div>
    </section>
  );
}

const LoggedSets = ({ sets, onEdit }) => (
  <div className="row">
    {sets.filter((s) => s.kind === 'work' && isMeasured(s)).map((s) => (
      <button key={s.id} aria-label={`Satz ${s.setNo} ändern: ${s.reps ?? s.seconds}`} onClick={() => onEdit(s)}>
        {s.weightKg ? `${formatNumber(s.weightKg)} × ` : ''}{s.reps ?? `${s.seconds} Sek.`}
      </button>
    ))}
  </div>
);

export default function Strength({ store, session, now, beeper, go, ai }) {
  const [speaking, setSpeaking] = useState(null); // true: Aufnahme, Liste: Vorschlag
  const [spoken, setSpoken] = useState([]); // eben Eingesprochenes, für die Bestätigung
  const [picking, setPicking] = useState(null); // 'swap' | 'add'
  const [editing, setEditing] = useState(null);
  useEffect(() => () => beeper.stop(), []);

  const catalog = store.get('exercises');
  const gates = { backOk: !!store.get('settings')[0]?.backOk };
  const list = sessionExercises(session, gates, catalog);
  const allSets = store.get('sets');
  const run = store.run(session.id);
  const setRun = (change) => store.setRun(session.id, { ...store.run(session.id), ...change });
  const time = () => now().getTime();
  const setsOf = (e) => allSets.filter((s) => s.sessionId === session.id && (s.exerciseId ?? s.exerciseName) === keyOf(e)).sort((a, b) => a.setNo - b.setNo);

  // Zum Beispiel eine gesperrte Übung: gemacht, aber nicht Teil der Einheit.
  const keys = new Set(list.map(keyOf));
  const others = allSets.filter((s) => s.sessionId === session.id && !keys.has(s.exerciseId ?? s.exerciseName));

  const steps = list.map((e, i) => {
    const target = e.free ? { weightKg: null, reps: null, seconds: null, reason: 'free' } : targetFor(e, allSets, session.id, { hold: session.adjust === 'all' });
    return { exercise: e, mine: setsOf(e), target, step: stepFor(e, i, setsOf(e), target) };
  });
  const index = steps.findIndex((s) => s.step.type !== 'done');
  const current = steps[index];

  const setItems = (items) => store.put('sessions', { ...session, items: toItems(items) });
  const change = (i, part) => setItems(list.map((e, k) => (k === i ? { ...e, ...part } : e)));
  const replaceBy = (e) => {
    const fresh = { ...e, sets: 3 };
    // Schon gemachte Sätze bleiben stehen, die neue Übung kommt dahinter.
    setItems(list.flatMap((x, k) => (k !== index ? [x] : current.mine.length ? [{ ...x, ended: true }, fresh] : [fresh])));
    setRun({ rest: null });
    setPicking(null);
  };
  const log = (exercise, step, values) => store.put('sets', {
    id: `${session.id}-${keyOf(exercise)}-${step.kind}-${step.setNo}`, sessionId: session.id,
    exerciseId: exercise.id, exerciseName: exercise.name, setNo: step.setNo, kind: step.kind,
    backPain: false, deleted: false, doneAt: now().toISOString(), ...values,
  });
  const saveSet = (values) => {
    beeper.start();
    setSpoken([]);
    const { exercise, step } = current;
    log(exercise, step, values);
    const last = step.kind === 'work' && step.count >= exercise.sets && index === steps.findLastIndex((s) => s.step.type !== 'done');
    setRun({ rest: last ? null : { from: time(), seconds: step.kind === 'warmup' ? WARMUP_REST : exercise.restS, of: keyOf(exercise) } });
  };
  // Oft merkt man es erst in der Pause, deshalb gehört die Meldung zur genannten Übung, nicht zur nächsten.
  const pain = (key) => {
    const { exercise, target, mine } = steps.find((s) => keyOf(s.exercise) === key);
    const used = mine.filter((s) => s.kind === 'work').at(-1)?.weightKg ?? target.weightKg;
    store.put('sets', {
      id: `${session.id}-${keyOf(exercise)}-pain`, sessionId: session.id, exerciseId: exercise.id, exerciseName: exercise.name,
      setNo: mine.length + 1, kind: 'work', weightKg: used, reps: null, seconds: null, reserve: null, backPain: true, deleted: false, doneAt: now().toISOString(),
    });
    setRun({ rest: null, hold: null });
    setEditing(null);
  };
  const painButton = (key) => <button className="pain" onClick={() => pain(key)}>Zieht im Rücken</button>;
  const back = `#/tag/${session.date}`;
  const finish = () => {
    store.put('sessions', { ...session, status: 'done', finishedAt: now().toISOString() });
    store.setRun(session.id, null);
    go(back);
  };

  const body = () => {
    if (!run.startedAt) {
      return (
        <section>
          {steps.map(({ exercise, target }) => <p key={keyOf(exercise)}>{exercise.name}<small>{targetText(exercise, target, exercise.sets)}</small></p>)}
          <button className="go" onClick={() => {
            beeper.start();
            const t = time();
            setRun({ startedAt: t, cardio: steps.some((s) => s.mine.length) ? null : t });
          }}>Los</button>
        </section>
      );
    }
    if (editing) {
      const exercise = list.find((e) => keyOf(e) === (editing.exerciseId ?? editing.exerciseName));
      return (
        <section>
          <h2>{editing.exerciseName}, Satz {editing.setNo}</h2>
          <SetForm key={editing.id} exercise={exercise} step={{ ...editing, type: 'edit' }} button="Änderung speichern"
            onSave={(values) => { store.put('sets', { ...editing, ...values }); setEditing(null); }} />
          {painButton(keyOf(exercise))}
          <button className="wide" onClick={() => { removeSet(store, editing); setEditing(null); }}>Satz löschen</button>
          <button className="plain wide" onClick={() => setEditing(null)}>Abbrechen</button>
        </section>
      );
    }
    if (speaking) {
      const close = () => setSpeaking(null);
      return (
        <section>
          {speaking === true
            ? <Capture mode="log" label="Was hast du gemacht?" ai={ai} extra={{ exercises: exerciseList(catalog) }} onResult={(r) => setSpeaking(r.entries)} onClose={close} />
            : <LogReview entries={speaking} store={store} date={session.date} now={now} targetSessionId={session.id} onSaved={(saved) => { setRun({ rest: null }); setSpoken(saved); close(); }} onClose={close} />}
        </section>
      );
    }
    if (picking) {
      return (
        <Picker list={list} options={choices(list, session.place, gates, catalog)} catalog={catalog} onClose={() => setPicking(null)}
          title={picking === 'swap' ? 'Stattdessen' : 'Zusätzlich'}
          onPick={picking === 'swap' ? replaceBy : (e) => { setItems([...list, { ...e, sets: 3 }]); setPicking(null); }} />
      );
    }
    if (run.cardio) {
      return <Countdown key="cardio" segments={CARDIO} startedAt={run.cardio} now={now} beeper={beeper} skip="Crosstrainer überspringen" onDone={() => setRun({ cardio: null })} />;
    }
    if (!current) {
      return (
        <section>
          <p className="phase">Alle Übungen geschafft</p>
          {steps.map(({ exercise, mine }) => <div key={keyOf(exercise)}><p>{exercise.name}</p><LoggedSets sets={mine} onEdit={setEditing} /></div>)}
          <button className="wide" onClick={() => setPicking('add')}>Übung ergänzen</button>
          <p />
          <button className="go" onClick={finish}>Einheit beenden</button>
        </section>
      );
    }

    const { exercise, step, target, mine } = current;
    if (step.type === 'pain') {
      const alt = alternativeFor(exercise, list, session.place, gates, catalog);
      return (
        <section>
          <h2>{exercise.name} ist für heute beendet</h2>
          <p>Zieht es ins Bein oder wird etwas taub, hör ganz auf und lass es ärztlich abklären.</p>
          {alt && <button className="go" onClick={() => replaceBy(alt)}>{alt.name} machen</button>}
          <button className="wide" onClick={() => change(index, { ended: true })}>Ohne Ersatz weiter</button>
        </section>
      );
    }
    const title = { test: 'Startwert ermitteln', warmup: `Aufwärmsatz ${step.setNo} von ${WARMUP.length}`, work: `Satz ${step.count} von ${exercise.sets}` }[step.type];
    if (run.rest) {
      return (
        <Countdown key={`rest${run.rest.from}`} segments={[{ label: 'Pause', seconds: run.rest.seconds, tone: 'easy' }]} startedAt={run.rest.from}
          now={now} beeper={beeper} skip="Pause beenden" onDone={() => setRun({ rest: null })}>
          <p className="glass">Danach: {exercise.name}, {title}</p>
          {run.rest.of && painButton(run.rest.of)}
        </Countdown>
      );
    }
    if (run.hold) {
      return (
        <Countdown key={`hold${run.hold.from}`} segments={holdSegments(exercise, run.hold.seconds)} startedAt={run.hold.from}
          now={now} beeper={beeper} skip="Uhr beenden" onDone={() => setRun({ hold: null })}>
          {painButton(keyOf(exercise))}
        </Countdown>
      );
    }
    const harder = target.reason === 'harder' && !mine.length && choices(list, session.place, gates, catalog).find((e) => e.id === exercise.harderId);
    return (
      <div className="lift">
        <div className="steps" role="img" aria-label={`Übung ${index + 1} von ${steps.length}`}>{steps.map(({ exercise: e }, i) => <i key={keyOf(e)} className={i <= index ? 'on' : ''} />)}</div>
        {exercise.images && <BigPicture key={exercise.id} exercise={exercise} />}
        <div>
          <h2>{exercise.name}</h2>
          <p className="set-no">{title}</p>
          {step.type === 'test' && <p>Nimm ein Gewicht, das du 5 bis 10 Mal sauber schaffst, mit etwa 2 in Reserve. Kein Maximalversuch.</p>}
          {step.type === 'work' && WHY[target.reason] && <p>{WHY[target.reason]}</p>}
          {exercise.perSide && step.type !== 'test' && <p>Angabe je Seite. Ein Satz sind beide Seiten.</p>}
          {exercise.backNote && <p className="back">Rücken: {exercise.backNote}</p>}
        </div>
        {harder && <button className="wide" onClick={() => replaceBy(harder)}>Schwerer: {harder.name}</button>}
        <SetForm key={`${keyOf(exercise)}${step.kind}${step.setNo}`} exercise={exercise} button="Satz fertig" onSave={saveSet}
          step={run.held?.of === keyOf(exercise) ? { ...step, seconds: run.held.seconds } : step}
          onHold={(seconds) => { beeper.start(); setRun({ hold: { from: time(), seconds }, held: { of: keyOf(exercise), seconds } }); }} />
        <div className="row"><button onClick={() => setPicking('swap')}>Andere Übung</button>{painButton(keyOf(exercise))}</div>
        <LoggedSets sets={mine} onEdit={setEditing} />
        {exercise.cue && <p>{exercise.cue}</p>}
        <div className="row">
          <button className="plain" onClick={() => change(index, { sets: exercise.sets + 1 })}>Ein Satz mehr</button>
          <button className="plain" onClick={() => change(index, { ended: true })}>Übung auslassen</button>
        </div>
      </div>
    );
  };
  // Einsprechen geht nur, solange gerade eine Übung dran ist.
  const canSpeak = run.startedAt && current && !editing && !speaking && !picking && !run.cardio && !run.rest && !run.hold && current.step.type !== 'pain';

  return (
    <main>
      <header className="bar">
        <button className="round" aria-label="Zurück" onClick={() => go(back)}><Icon name="back" /></button><h1>{session.label}</h1>
        {canSpeak ? <button className="round" aria-label="Sätze einsprechen" onClick={() => { setSpoken([]); setSpeaking(true); }}><Icon name="mic" /></button> : <span />}
      </header>
      {countSets(spoken) > 0 && <p role="status">{setsSaved(countSets(spoken))}</p>}
      {spoken.some((e) => e.type === 'sauna') && <p role="status">Trink jetzt mindestens einen halben Liter Wasser.</p>}
      {body()}
      {others.length > 0 && <section><h2>Außerdem gemacht</h2><Logged store={store} sets={others} /></section>}
    </main>
  );
}
