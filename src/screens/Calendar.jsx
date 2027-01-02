import React, { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { addDays } from '../logic/schedule.js';
import { addMonths, dayMonth, monthCells, monthTitle, weekday } from '../logic/dates.js';
import { byOrder } from './Day.jsx';

export default function Calendar({ store, today, start }) {
  const [month, setMonth] = useState((start ?? today).slice(0, 7));
  const sessions = store.get('sessions').filter((s) => s.status !== 'skipped');
  return (
    <main>
      <header className="bar">
        <button className="round" aria-label="Voriger Monat" onClick={() => setMonth(addMonths(month, -1))}><Icon name="back" /></button>
        <h1>{monthTitle(month)}</h1>
        <button className="round" aria-label="Nächster Monat" onClick={() => setMonth(addMonths(month, 1))}><Icon name="next" /></button>
      </header>
      <section className="month"><div className="grid">
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => <b key={d}>{d}</b>)}
        {monthCells(month).map((day, i) => {
          if (!day) return <span key={`leer${i}`} />;
          const list = sessions.filter((s) => s.date === day).sort(byOrder);
          const done = list.filter((s) => s.status === 'done').length;
          const state = !done ? '' : done === list.length ? 'erledigt' : 'teilweise erledigt';
          const label = [dayMonth(day), ...(list.length ? list.map((s) => s.label) : ['frei']), state].filter(Boolean).join(', ');
          return (
            <a key={day} href={`#/tag/${day}`} aria-label={label} aria-current={day === today ? 'date' : undefined}
              className={state === 'erledigt' ? 'done' : list.length ? '' : 'free'}>
              {Number(day.slice(8))}
              <i>{state === 'erledigt' ? <Icon name="check" size={13} /> : list.map((s) => <em key={s.id} className={`${s.kind.split('_')[0]}${s.status === 'done' ? ' ok' : ''}`} />)}</i>
            </a>
          );
        })}
      </div></section>
      <p className="legend">{[['strength', 'Kraft'], ['intervals', 'Intervalle'], ['easy', 'Locker'], ['core', 'Rücken'], ['stretch', 'Dehnen'], ['sport', 'Termin']]
        .filter(([kind]) => !['core', 'sport'].includes(kind) || sessions.some((s) => s.kind === kind)).map(([kind, name]) => <span key={kind}><em className={kind} />{name}</span>)}</p>
      {[['Heute', today], ['Morgen', addDays(today, 1)]].map(([name, day]) => (
        <a key={name} className="card link" href={`#/tag/${day}`}>
          <span><small>{name}, {weekday(day)}</small><b>{sessions.filter((s) => s.date === day).sort(byOrder).map((s) => s.label).join(', ') || 'frei'}</b></span><Icon name="next" />
        </a>
      ))}
    </main>
  );
}
