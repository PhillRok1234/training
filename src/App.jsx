import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Calendar from './screens/Calendar.jsx';
import Day from './screens/Day.jsx';
import Progress from './screens/Progress.jsx';
import Settings from './screens/Settings.jsx';
import Strength from './screens/Strength.jsx';
import Timed from './screens/Timed.jsx';
import Nav from './components/Nav.jsx';
import Overview from './screens/Overview.jsx';
import { dayInBerlin, isDay } from './logic/dates.js';
import { isStrength } from './logic/schedule.js';

export default function App({ store, now, beeper, onLogout, update, ai, whoop }) {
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
  useEffect(() => { window.scrollTo?.(0, 0); }, [hash]);
  const go = useCallback((to) => { window.location.hash = to; setHash(to); }, []);

  const today = dayInBerlin(now());
  const [, route, arg] = decodeURIComponent(hash).split('/');
  const day = isDay(arg ?? '') ? arg : today;
  // Wer „Heute“ geöffnet hat, will nach Mitternacht den neuen Tag. Bewusst geöffnete Tage bleiben.
  const opened = useRef({});
  if (opened.current.hash !== hash) opened.current = { hash, today };
  const outdated = route === 'tag' && day !== today && opened.current.today === day;
  useEffect(() => {
    const typing = document.querySelector('main textarea, main input:not([type=checkbox])');
    if (outdated && !typing) go(`#/tag/${today}`);
  }, [outdated, today, go]);
  const session = route === 'einheit' && store.get('sessions').find((s) => s.id === arg);
  if (session) {
    const Screen = isStrength(session.kind) ? Strength : Timed;
    return <Screen key={arg} store={store} session={session} now={now} beeper={beeper} go={go} ai={ai} />;
  }
  return (
    <>
      {update && <button className="wide update" onClick={update}>Neue Version laden</button>}
      {outdated && <p role="note" className="outdated">Diese Seite ist nicht mehr heute. <a href={`#/tag/${today}`}>Zu heute</a></p>}
      {route === 'kalender' ? <Calendar store={store} today={today} start={day} go={go} />
        : route === 'fortschritt' ? <Progress store={store} today={today} />
        : route === 'einstellungen' ? <Settings store={store} go={go} onLogout={onLogout} whoop={whoop} result={arg} year={Number(today.slice(0, 4))} />
          : route === 'tag' ? <Day key={day} store={store} date={day} today={today} now={now} go={go} ai={ai} />
            : <Overview store={store} today={today} />}
      <Nav route={route} day={day} today={today} />
    </>
  );
}
