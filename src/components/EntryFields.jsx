import React from 'react';
import { formatNumber, parseNumber } from '../logic/numbers.js';

const INTENSITY = [['easy', 'locker'], ['medium', 'mittel'], ['hard', 'hart']];
const texts = (o, keys) => Object.fromEntries(keys.map((k) => [k, formatNumber(o[k])]));
const FIELDS = { sport: ['minutes', 'hardMinutes', 'kcal'], sauna: ['rounds', 'minutes', 'tempC'] };

/** Entwurf: wie der Eintrag, aber Zahlen als Text, damit man sie bearbeiten kann. */
export const toDraft = (entry) => (entry.type === 'strength'
  ? { ...entry, sets: entry.sets.map((s) => texts(s, ['weightKg', 'reps', 'seconds'])) }
  : { ...entry, ...texts(entry, FIELDS[entry.type]) });

const whole = (text, max) => { const n = parseNumber(text); return n === null || (Number.isInteger(n) && n > 0 && n <= max) ? n : NaN; };

/** Liefert {entry} oder {error}. */
export function readDraft(draft, catalog) {
  if (draft.type === 'strength') {
    const exercise = catalog.find((e) => e.id === draft.exerciseId);
    const sets = draft.sets.map((s) => ({ weightKg: parseNumber(s.weightKg), reps: whole(s.reps, 200), seconds: whole(s.seconds, 3600) }));
    if (sets.some((s) => Number.isNaN(s.weightKg) || (exercise?.kind === 'weight' && !s.weightKg))) return { error: `${draft.name}: Bitte ein Gewicht eintragen.` };
    const time = exercise?.kind === 'time';
    if (sets.some((s) => Number.isNaN(s.reps) || Number.isNaN(s.seconds) || (exercise ? !s[time ? 'seconds' : 'reps'] : !s.reps && !s.seconds))) {
      return { error: `${draft.name}: Bitte ganze ${time ? 'Sekunden' : 'Wiederholungen'} eintragen.` };
    }
    return { entry: { ...draft, sets: exercise ? sets.map((s) => (time ? { ...s, reps: null } : { ...s, seconds: null })) : sets } };
  }
  if (draft.type === 'sauna') {
    const [rounds, minutes, tempC] = [whole(draft.rounds, 20), whole(draft.minutes, 240), whole(draft.tempC, 130)];
    if (!rounds || !minutes || Number.isNaN(tempC)) return { error: 'Sauna: Bitte Gänge und Minuten je Gang eintragen.' };
    return { entry: { type: 'sauna', rounds, minutes, tempC } };
  }
  const [minutes, hard] = [whole(draft.minutes, 1440), parseNumber(draft.hardMinutes)];
  if (!draft.name.trim() || !minutes) return { error: 'Bitte Sportart und Minuten eintragen.' };
  if (hard !== null && !(Number.isInteger(hard) && hard <= minutes)) return { error: 'Die harten Minuten können nicht mehr sein als alle Minuten.' };
  const kcal = whole(draft.kcal, 10000);
  if (Number.isNaN(kcal)) return { error: 'Bitte die Kalorien als ganze Zahl eintragen.' };
  return { entry: { type: 'sport', name: draft.name.trim(), minutes, intensity: draft.intensity ?? null, hardMinutes: hard, kcal } };
}

const Num = ({ label, value, onChange }) => (
  <label>{label}<input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /></label>
);

export function EntryFields({ draft, onChange, catalog }) {
  const set = (part) => onChange({ ...draft, ...part });
  if (draft.type === 'sauna') {
    return (
      <div className="fields">
        <Num label="Gänge" value={draft.rounds} onChange={(rounds) => set({ rounds })} />
        <Num label="Minuten je Gang" value={draft.minutes} onChange={(minutes) => set({ minutes })} />
        <Num label="Temperatur in Grad" value={draft.tempC} onChange={(tempC) => set({ tempC })} />
      </div>
    );
  }
  if (draft.type === 'sport') {
    return (
      <>
        <label className="field">Sportart<input value={draft.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <Num label="Minuten" value={draft.minutes} onChange={(minutes) => set({ minutes })} />
        <div className="row">
          {INTENSITY.map(([key, name]) => <button key={key} aria-pressed={draft.intensity === key} onClick={() => set({ intensity: key })}>{name}</button>)}
        </div>
        <div className="field"><Num label="Davon richtig hart, in Minuten" value={draft.hardMinutes} onChange={(hardMinutes) => set({ hardMinutes })} /></div>
        <div className="field"><Num label="Kalorien laut Whoop" value={draft.kcal} onChange={(kcal) => set({ kcal })} /></div>
      </>
    );
  }
  const exercise = catalog.find((e) => e.id === draft.exerciseId);
  const setAt = (i, part) => set({ sets: draft.sets.map((s, k) => (k === i ? { ...s, ...part } : s)) });
  const time = exercise ? exercise.kind === 'time' : draft.sets.some((s) => s.seconds);
  const key = time ? 'seconds' : 'reps';
  return (
    <>
      <label className="field">Übung
        <select value={draft.exerciseId ?? ''} onChange={(e) => set({ exerciseId: e.target.value || null })}>
          <option value="">{exercise ? 'Eigene Übung' : draft.name}</option>
          {catalog.filter((e) => e.kind !== 'stretch').map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </label>
      {draft.sets.map((s, i) => (
        <div className="set" key={i}>
          {(!exercise || exercise.kind === 'weight') && <Num label={`Gewicht Satz ${i + 1}`} value={s.weightKg} onChange={(weightKg) => setAt(i, { weightKg })} />}
          <Num label={`${time ? 'Sekunden' : 'Wdh.'} Satz ${i + 1}`} value={s[key]} onChange={(v) => setAt(i, { [key]: v })} />
          {draft.sets.length > 1 && <button className="plain" aria-label={`Satz ${i + 1} entfernen`} onClick={() => set({ sets: draft.sets.filter((_, k) => k !== i) })}>×</button>}
        </div>
      ))}
      {exercise?.perHand && <p>Gewicht je Hantel.</p>}
    </>
  );
}
