import React from 'react';
import { formatNumber } from '../logic/numbers.js';

export const setsSaved = (n) => `${n} ${n === 1 ? 'Satz' : 'Sätze'} gespeichert.`;
export const countSets = (entries) => entries.reduce((n, e) => n + (e.type === 'strength' ? e.sets.length : 0), 0);

/** Gemachte Sätze je Übung, nur zum Lesen. */
export default function Logged({ sets }) {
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
