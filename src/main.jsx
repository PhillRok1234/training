import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import Login from './screens/Login.jsx';
import { supabase, AUTH_KEY } from './lib/supabase.js';
import { createRemote } from './lib/remote.js';
import { createStore } from './lib/store.js';
import { createBeeper } from './lib/beeper.js';
import { createWakeLock } from './lib/wakelock.js';
import { createAnalyze } from './lib/analyze.js';
import { createWhoop } from './lib/whoop.js';
import { shrink } from './lib/photo.js';
import { createSpeech } from './lib/speech.js';
import { signedInAfter } from './lib/session.js';
import './styles.css';

const store = createStore({ remote: createRemote(supabase), storage: localStorage });
const now = () => new Date();
const beeper = createBeeper({ audioSession: navigator.audioSession, AudioContext: window.AudioContext ?? window.webkitAudioContext, document });
const screenOn = createWakeLock({ wakeLock: navigator.wakeLock, document });
const sound = {
  ...beeper,
  start() { screenOn.on(); return beeper.start(); },
  stop() { screenOn.off(); beeper.stop(); },
};
const ai = { analyze: createAnalyze(supabase), speech: createSpeech(window), shrink };
const whoop = createWhoop(supabase);
let showUpdate = () => {};
// Nie von selbst neu laden: das könnte mitten im Training passieren.
const updateSW = registerSW({ onNeedRefresh: () => showUpdate() });

function Root() {
  const [signedIn, setSignedIn] = useState(() => !!localStorage.getItem(AUTH_KEY));
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    showUpdate = () => setUpdate(true);
    const { data } = supabase.auth.onAuthStateChange((event, session) =>
      setSignedIn((before) => signedInAfter(before, event, session, !!localStorage.getItem(AUTH_KEY))));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!signedIn) return undefined;
    const sync = async () => {
      if (document.visibilityState !== 'visible') return;
      await store.load();
      // Fällt Whoop aus, läuft die App ohne neue Werte weiter. Den Grund zeigen die Einstellungen.
      const news = await whoop.sync().catch(() => null);
      if (news?.days || news?.workouts) store.load();
    };
    sync();
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', sync);
    return () => { window.removeEventListener('online', sync); document.removeEventListener('visibilitychange', sync); };
  }, [signedIn]);

  if (!signedIn) return <Login auth={supabase.auth} />;
  const logout = async () => { await supabase.auth.signOut({ scope: 'local' }); store.clear(); setSignedIn(false); };
  return <App store={store} now={now} beeper={sound} onLogout={logout} ai={ai} whoop={whoop} update={update ? () => updateSW(true) : null} />;
}

createRoot(document.getElementById('root')).render(<Root />);
