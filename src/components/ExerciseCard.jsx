import React from 'react';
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

export default function ExerciseCard({ exercise, target, sets }) {
  return (
    <details className="exercise">
      <summary><span>{exercise.name}</span><small>{targetText(exercise, target, sets)}</small></summary>
      <Pictures exercise={exercise} />
      {exercise.cue && <p>{exercise.cue}</p>}
      {exercise.backNote && <p className="back">Rücken: {exercise.backNote}</p>}
    </details>
  );
}
