import React, { useState } from 'react';
import Icon from './Icon.jsx';
import { formatNumber } from '../logic/numbers.js';

export function targetText(exercise, target, sets) {
  const side = exercise.perSide ? ' je Seite' : '';
  if (exercise.free) return `${sets} Sätze`;
  if (target.reason === 'test') return `${sets} Sätze, Startwert wird ermittelt`;
  if (exercise.kind === 'time') return `${sets} × ${target.seconds} Sek.${side}`;
  const weight = target.weightKg ? ` · ${formatNumber(target.weightKg)} kg${exercise.perHand ? ' je Hantel' : ''}` : '';
  return `${sets} × ${target.reps}${side}${weight}`;
}

export function Pictures({ exercise }) {
  return (
    <div className="pics">
      {exercise.images.map((file, i) => (
        <img key={file} src={`${import.meta.env.BASE_URL}exercises/${file}`} alt={`${exercise.name}, ${i ? 'Ende' : 'Start'}`}
          loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />
      ))}
    </div>
  );
}

/** Ein großes Bild, Antippen wechselt zwischen Anfang und Ende der Bewegung. */
export function BigPicture({ exercise }) {
  const [end, setEnd] = useState(true);
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  const name = end ? 'Ende' : 'Start';
  return (
    <button className="picture" aria-label={`Bild: ${name} der Bewegung. ${end ? 'Start' : 'Ende'} zeigen`} onClick={() => setEnd(!end)}>
      <img src={`${import.meta.env.BASE_URL}exercises/${exercise.images[end ? 1 : 0]}`} alt="" onError={() => setBroken(true)} />
      <span aria-hidden="true"><b className={end ? '' : 'on'}>Start</b><b className={end ? 'on' : ''}>Ende</b></span>
    </button>
  );
}

export default function ExerciseCard({ exercise, target, sets, no, done }) {
  return (
    <details className="exercise">
      <summary><b className={done ? 'no ok' : 'no'} aria-hidden="true">{done ? <Icon name="check" size={16} /> : no}</b><span>{exercise.name}</span><small>{targetText(exercise, target, sets)}</small></summary>
      <Pictures exercise={exercise} />
      {exercise.cue && <p>{exercise.cue}</p>}
      {exercise.backNote && <p className="back">Rücken: {exercise.backNote}</p>}
    </details>
  );
}
