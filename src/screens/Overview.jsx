import React from 'react';
import Icon from '../components/Icon.jsx';
import { Intake } from '../components/Meals.jsx';
import Suggestions from '../components/Suggestions.jsx';
import Supplements from '../components/Supplements.jsx';
import { bonusOf } from '../logic/activity.js';
import { dayMonth, weekday } from '../logic/dates.js';
import { sessionExercises } from '../logic/exercises.js';
import { isStrength, nextWeek } from '../logic/schedule.js';
import { mondayOf } from '../logic/week.js';
import { about, byOrder, nextSession } from './Day.jsx';

const hours = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`;

export default function Overview({ store, today }) {
  const settings = store.get('settings')[0] ?? {};
  const sessions = store.get('sessions').filter((s) => s.status !== 'skipped');
  const list = sessions.filter((s) => s.date === today).sort(byOrder);
  const next = nextSession(sessions, today);
  const more = nextWeek(store.get('sessions'), today);
  const whoop = store.get('whoopDays').find((d) => d.date === today);
  const week = sessions.filter((s) => mondayOf(s.date) === mondayOf(today) && !s.optional);
  const main = list.find((s) => s.status !== 'done');
  const rest = list.filter((s) => s !== main);
  const detail = (s) => {
    if (!isStrength(s.kind)) return about(s);
    const n = sessionExercises(s, { backOk: !!settings.backOk }, store.get('exercises')).length;
    return `${n} Übungen, ${s.place === 'home' ? 'zu Hause' : 'im Gym'}`;
  };
  // Was Whoop noch nicht ausgewertet hat, fehlt.
  const tiles = [
    whoop?.recovery != null && ['Erholung', `${whoop.recovery} %`, 'heart', 'c2'],
    whoop?.sleepMin != null && ['Schlaf', hours(whoop.sleepMin), 'moon', 'c1'],
    week.length > 0 && ['Einheiten', `${week.filter((s) => s.status === 'done').length} von ${week.length}`, 'sport', 'c3'],
  ].filter(Boolean);
  return (
    <main>
      <header className="hello">
        <div><p>{weekday(today)}, {dayMonth(today)}</p><h1>{settings.name ? `Hallo ${settings.name}` : 'Hallo'}</h1></div>
        <a className="round" href="#/einstellungen" aria-label="Profil und Einstellungen"><Icon name="person" /></a>
      </header>
      {tiles.length > 0 && (
        <div className="stats">
          {tiles.map(([name, value, icon, color]) => <div key={name}><i className={`dot ${color}`}><Icon name={icon} size={18} /></i><b>{value}</b><small>{name}</small></div>)}
        </div>
      )}
      <Suggestions store={store} today={today} />
      <section className="hero">
        <div className="head">
          {main ? <div><p>Heute dran</p><h2><a href={`#/tag/${today}`}>{main.label}</a></h2><p>{detail(main)}</p></div>
            : <div><p>Heute</p><h2>{list.length ? 'Alles geschafft' : 'Frei'}</h2><p>{list.length ? 'Gut gemacht.' : 'Heute ist nichts geplant.'}</p></div>}
          {main && main.kind !== 'sport' && <a className="play" aria-label={`${main.label} starten`} href={`#/einheit/${main.id}`}><Icon name="play" size={28} /></a>}
        </div>
        {!main && next && <a className="next" href={`#/tag/${next.date}`}>Als Nächstes: {next.label} am {dayMonth(next.date)}</a>}
        <Intake short meals={store.get('meals')} settings={settings} date={today} bonus={bonusOf(store, today)} />
      </section>
      <section className="plainbox">
        <h2>Heute noch</h2>
        {rest.map((s) => (
          <a key={s.id} className="card link" href={s.status === 'done' || s.kind === 'sport' ? `#/tag/${today}` : `#/einheit/${s.id}`} aria-label={s.status === 'done' || s.kind === 'sport' ? undefined : `${s.label} starten`}>
            {s.status === 'done' ? <b className="no ok"><Icon name="check" size={16} /></b> : <b className="no open" />}
            <span><b>{s.label}</b><small>{s.status === 'done' ? 'erledigt' : detail(s)}</small></span><Icon name="next" size={18} />
          </a>
        ))}
        <Supplements compact store={store} date={today} settings={settings} />
      </section>
      {more?.length > 0 && <button className="wide" onClick={() => more.forEach((s) => store.put('sessions', s))}>Nächste Woche planen</button>}
    </main>
  );
}
