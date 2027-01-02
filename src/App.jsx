import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Calendar from './screens/Calendar.jsx';
import Day from './screens/Day.jsx';
import Progress from './screens/Progress.jsx';
import Settings from './screens/Settings.jsx';
import Strength from './screens/Strength.jsx';
import Timed from './screens/Timed.jsx';
import { usePublish } from './components/Compare.jsx';
import Nav from './components/Nav.jsx';
import Overview from './screens/Overview.jsx';
import Welcome, { Loading } from './screens/Welcome.jsx';
import { ticks } from './logic/appointments.js';
import { dayInBerlin, isDay } from './logic/dates.js';
import { isStrength } from './logic/schedule.js';

export default function App({ store, now, beeper, onLogout, onPassword, update, ai, whoop, compare }) {
  useSyncExternalStore(store.subscribe, store.version);
  const [hash, setHash] = useState(window.location.hash);
  const [, refresh] = useState(0);
  useEffect(() => {
    const read = () => setHash(window.location.hash);
    // Nach einer Nacht im Hintergrund muss „heute“ neu berechnet werden.
    const seen = () => refresh((n) => n + 1);
    window.addEventListener('hashchange', read);
    document.addEventListener('visibilitychange', seen);
    return () => { window.removeEventListener('hashchange', read); document.removeEventListener('visibilitychange', seen); };
  }, []);
  const go = useCallback((to) => { window.location.hash = to; setHash(to); }, []);

  const today = dayInBerlin(now());
  // Zum Beispiel #/tag/2027-01-05/essen/neu: Seite, Tag, Reiter, gleich zu öffnendes Formular
  const [, route, arg, tab, action] = decodeURIComponent(hash).split('/');
  // Ein Formular holt sich selbst ins Bild.
  useEffect(() => { if (!action) window.scrollTo?.(0, 0); }, [route, arg, tab]);
  const day = isDay(arg ?? '') ? arg : today;
  // Wer „Heute“ geöffnet hat, will nach Mitternacht den neuen Tag. Bewusst geöffnete Tage bleiben.
  const opened = useRef({});
  if (opened.current.hash !== hash) opened.current = { hash, today };
  const outdated = route === 'tag' && day !== today && opened.current.today === day;
  useEffect(() => {
    const typing = document.querySelector('main textarea, main input:not([type=checkbox])');
    if (outdated && !typing) go(`#/tag/${today}`);
  }, [outdated, today, go]);
  useEffect(() => {
    const running = store.get('sessions').filter((s) => Object.keys(store.run(s.id)).length).map((s) => s.id);
    const data = Object.fromEntries(['sessions', 'sets', 'activities', 'whoopWorkouts', 'decisions'].map((t) => [t, store.get(t)]));
    for (const { session, by, endAt } of ticks({ ...data, running })) {
      store.put('sessions', { ...session, status: 'done', finishedAt: endAt ?? now().toISOString() });
      store.put('decisions', { id: `tick:${session.id}`, date: today, choice: 'taken', sessionId: session.id, triggerId: by.id, undo: null });
    }
  });
  usePublish(store, today, compare);
  if (!store.get('settings')[0]) {
    return store.loaded() ? <Welcome store={store} today={today} go={go} /> : <Loading store={store} onLogout={onLogout} />;
  }
  const session = route === 'einheit' && store.get('sessions').find((s) => s.id === arg);
  if (session && session.kind !== 'sport') {
    const Screen = isStrength(session.kind) ? Strength : Timed;
    return <Screen key={arg} store={store} session={session} now={now} beeper={beeper} go={go} ai={ai} />;
  }
  return (
    <>
      {update && <button className="wide update" onClick={update}>Neue Version laden</button>}
      {outdated && <p role="note" className="outdated">Diese Seite ist nicht mehr heute. <a href={`#/tag/${today}`}>Zu heute</a></p>}
      {route === 'kalender' ? <Calendar store={store} today={today} start={day} go={go} />
        : route === 'fortschritt' ? <Progress store={store} today={today} tab={arg} compare={compare} />
        : route === 'einstellungen' ? <Settings store={store} go={go} onLogout={onLogout} onPassword={onPassword} whoop={whoop} arg={arg} year={Number(today.slice(0, 4))} />
          : route === 'tag' || session ? <Day key={`${session?.date ?? day}/${tab}`} store={store} date={session?.date ?? day} tab={tab} action={action} today={today} now={now} go={go} ai={ai} />
            : <Overview store={store} today={today} />}
      <Nav route={route} day={day} today={today} go={go} />
    </>
  );
}
