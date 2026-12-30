import React from 'react';
import { Intake } from '../components/Meals.jsx';
import Suggestions from '../components/Suggestions.jsx';
import Supplements from '../components/Supplements.jsx';
import { activitiesOf, bonusOf } from '../logic/activity.js';
import { dayMonth, longDay } from '../logic/dates.js';
import { missingProtein } from '../logic/nutrition.js';
import { history, weekStats } from '../logic/week.js';
import { nextWeek } from '../logic/schedule.js';
import { about, byOrder, nextSession } from './Day.jsx';

const ROWS = [
  ['strength', 'Krafttraining'], ['hardMinutes', 'Harte Minuten'], ['easyMinutes', 'Lockere Minuten'], ['core', 'Rückenblock'],
  ['stretch', 'Dehnen'], ['proteinDays', 'Tage mit genug Eiweiß'], ['sport', 'Sport'], ['sauna', 'Sauna'],
];
const span = ({ monday, sunday }) => (monday.slice(0, 7) === sunday.slice(0, 7)
  ? `${Number(monday.slice(8))}. bis ${dayMonth(sunday)}` : `${dayMonth(monday)} bis ${dayMonth(sunday)}`);

/** Werte von heute. Was Whoop noch nicht ausgewertet hat, fehlt. */
function Whoop({ day }) {
  const values = day ? [
    ['Erholung', day.recovery, (n) => `${n} %`], ['Schlaf', day.sleepMin, (n) => `${Math.floor(n / 60)} Std. ${n % 60} Min.`],
    ['Ruhepuls', day.restingHr, String], ['Schritte', day.steps, (n) => n.toLocaleString('de-DE')],
  ].filter(([, n]) => n != null) : [];
  if (!values.length) return null;
  return (
    <section>
      <h2>Whoop</h2>
      <table><tbody>{values.map(([name, n, show]) => <tr key={name}><th scope="row">{name}</th><td>{show(n)}</td></tr>)}</tbody></table>
    </section>
  );
}

export default function Overview({ store, today }) {
  const settings = store.get('settings')[0] ?? {};
  const data = { sessions: store.get('sessions'), activities: activitiesOf(store), meals: store.get('meals'), settings };
  const list = data.sessions.filter((s) => s.date === today && s.status !== 'skipped').sort(byOrder);
  const next = nextSession(data.sessions, today);
  const week = weekStats(data, today);
  const more = nextWeek(data.sessions, today);
  // Eiweißtage allein machen noch keine Trainingswoche.
  const rows = ROWS.filter(([key]) => week[key].done > 0 || (week[key].target && key !== 'proteinDays'));
  if (rows.length && week.proteinDays.target && !rows.some(([k]) => k === 'proteinDays')) rows.push(ROWS.find(([k]) => k === 'proteinDays'));
  return (
    <main>
      <header className="bar left"><h1>Übersicht</h1><a className="plainlink" href="#/einstellungen">Einstellungen</a></header>
      <Suggestions store={store} today={today} />
      <section>
        <h2>{longDay(today)}</h2>
        {!list.length && <p>Heute ist nichts geplant.</p>}
        {!list.length && next && <a className="next" href={`#/tag/${next.date}`}>Als Nächstes: {next.label} am {dayMonth(next.date)}</a>}
        {list.map((s) => (
          <div key={s.id} className="head item">
            <p>{s.label}{about(s) && <small>{about(s)}</small>}</p>
            {s.status === 'done' ? <span>erledigt</span> : <a className="go" aria-label={`${s.label} starten`} href={`#/einheit/${s.id}`}>Start</a>}
          </div>
        ))}
      </section>
      <section>
        <h2>Essen</h2>
        <Intake short meals={data.meals} settings={settings} date={today} bonus={bonusOf(store, today)} />
        <a className="next" href={`#/tag/${today}`}>Essen eintragen</a>
      </section>
      <Supplements store={store} date={today} creatineOk={!!settings.creatineOk} missing={missingProtein(data.meals, settings, today)} />
      <Whoop day={store.get('whoopDays').find((d) => d.date === today)} />
      <section>
        <h2>Diese Woche</h2>
        {rows.length ? (
          <table><tbody>
            {rows.map(([key, name]) => (
              <tr key={key} className={week[key].target && week[key].done >= week[key].target ? 'reached' : ''}><th scope="row">{name}</th>
                <td>{week[key].target ? `${week[key].done} von ${week[key].target}` : week[key].done}</td></tr>
            ))}
          </tbody></table>
        ) : <p>Diese Woche ist nichts geplant.</p>}
        {more?.length > 0 && <button className="wide" onClick={() => more.forEach((s) => store.put('sessions', s))}>Nächste Woche planen</button>}
      </section>
      <section>
        <h2>Verlauf</h2>
        <table><tbody>
          {history(data).map((w) => (
            <tr key={w.monday}><th scope="row">{span(w)}</th>
              <td>{w.done} von {w.planned} Einheiten<small>{w.proteinDays === 1 ? '1 Eiweißtag' : `${w.proteinDays} Eiweißtage`}</small></td></tr>
          ))}
        </tbody></table>
      </section>
    </main>
  );
}
