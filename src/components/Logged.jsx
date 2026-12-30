import React, { useState } from 'react';
import { formatNumber } from '../logic/numbers.js';
import { removeSet } from '../logic/setno.js';

export const setsSaved = (n) => `${n} ${n === 1 ? 'Satz' : 'Sätze'} gespeichert.`;
export const countSets = (entries) => entries.reduce((n, e) => n + (e.type === 'strength' ? e.sets.length : 0), 0);
const describe = (s) => `${s.weightKg ? `${formatNumber(s.weightKg)} kg × ` : ''}${s.reps ?? `${s.seconds} Sek.`}`;

/** Gemachte Sätze je Übung, einzeln löschbar. */
export default function Logged({ store, sets }) {
  const [removing, setRemoving] = useState(false);
  const list = sets.filter((s) => s.kind !== 'warmup' && (s.reps ?? s.seconds) != null).sort((a, b) => a.setNo - b.setNo);
  if (!list.length) return null;
  const names = [...new Set(list.map((s) => s.exerciseName))];
  return (
    <>
      {names.map((name) => {
        const mine = list.filter((s) => s.exerciseName === name);
        return (
          <div key={name}>
            <p className="logged">{name}<small>{mine.map(describe).join(' · ')}</small></p>
            {removing && <div className="row">{mine.map((s) => <button key={s.id} aria-label={`${name}, Satz ${s.setNo} löschen`} onClick={() => removeSet(store, s)}>{describe(s)} löschen</button>)}</div>}
          </div>
        );
      })}
      <button className="plain" onClick={() => setRemoving(!removing)}>{removing ? 'Fertig' : 'Sätze löschen'}</button>
    </>
  );
}
