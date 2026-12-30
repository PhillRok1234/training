import React, { useEffect, useState } from 'react';
import Ring from './Ring.jsx';
import { cuesFrom, positionAt, totalMs } from '../logic/timeline.js';

const TICK = 200;
export const clock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Rechnet immer mit der gespeicherten Startzeit, nie mit gezählten Ticks. */
export function useClock({ segments, startedAt, pausedAt = null, now, beeper }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!startedAt || pausedAt) return undefined;
    const elapsed = () => now().getTime() - startedAt;
    beeper.schedule(() => cuesFrom(segments, elapsed()));
    const timer = setInterval(() => {
      const upcoming = cuesFrom(segments, elapsed() - TICK)[0];
      document.body.classList.toggle('flash', !!upcoming && upcoming.inMs <= TICK);
      tick((n) => n + 1);
    }, TICK);
    return () => { clearInterval(timer); document.body.classList.remove('flash'); beeper.cancel(); };
    // Die Abschnitte gehören fest zur Startzeit.
  }, [startedAt, pausedAt]);
  const elapsedMs = (pausedAt ?? now().getTime()) - startedAt;
  return { ...positionAt(segments, elapsedMs), leftMs: Math.max(0, totalMs(segments) - elapsedMs) };
}

export function Dial({ segment, remainingMs }) {
  return (
    <Ring size={300} width={14} part={remainingMs / (segment.seconds * 1000)}>
      <p className="phase">{segment.label}</p>
      <p className="clock" role="timer">{clock(remainingMs)}</p>
    </Ring>
  );
}

export function SoundHint({ beeper }) {
  const [, tried] = useState(0);
  if (beeper.running()) return null;
  return <button className="wide pain" onClick={async () => { await beeper.start(); tried((n) => n + 1); }}>Ton einschalten</button>;
}

/** Uhr, die von selbst endet: Pause, Aufwärmen, Seitstütz. */
export default function Countdown({ segments, startedAt, now, beeper, skip, onDone, children }) {
  const at = useClock({ segments, startedAt, now, beeper });
  useEffect(() => { if (at.done) onDone(); }, [at.done]);
  return (
    <div className="timer">
      <Dial segment={segments[at.index]} remainingMs={at.remainingMs} />
      <SoundHint beeper={beeper} />
      {children}
      <button className="go" onClick={onDone}>{skip}</button>
    </div>
  );
}
