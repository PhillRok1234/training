import React, { useEffect, useState } from 'react';

const MESSAGES = {
  setup: 'Whoop ist noch nicht eingerichtet. Es fehlen die beiden Schlüssel in Supabase.',
  back: 'Die Verbindung mit Whoop hat nicht geklappt. Bitte noch einmal versuchen.',
  other: 'Whoop ist gerade nicht erreichbar.',
};

/** Verbinden und Trennen in den Einstellungen. `result`: Ergebnis des Rücksprungs von Whoop. */
export default function WhoopBlock({ whoop, store, result }) {
  const [connected, setConnected] = useState(null); // null: noch unbekannt
  const [problem, setProblem] = useState(result === 'fehler' ? 'back' : null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let gone = false;
    whoop.sync().then((r) => {
      if (r.days || r.workouts) store.load();
      if (!gone) setConnected(r.connected);
    }, (e) => { if (!gone) setProblem(e.code === 'setup' ? 'setup' : 'other'); });
    return () => { gone = true; };
  }, [whoop, store]);
  const run = async (step) => {
    setBusy(true);
    setProblem(null);
    try { await step(); } catch (e) { setProblem(e.code === 'setup' ? 'setup' : 'other'); }
    setBusy(false);
  };
  const connect = () => run(async () => whoop.leave((await whoop.connect()).url));
  const disconnect = () => run(async () => { setConnected((await whoop.disconnect()).connected); setAsking(false); });
  return (
    <section>
      <h2>Whoop</h2>
      {problem && <p role="alert">{MESSAGES[problem]}</p>}
      {connected === null && !problem && <p>Einen Moment …</p>}
      {connected === false && (
        <>
          <p>Holt Erholung, Schlaf, Ruhepuls, Schritte und Aktivitäten. Whoop wird nur gelesen.</p>
          <button className="go" disabled={busy} onClick={connect}>Mit Whoop verbinden</button>
        </>
      )}
      {connected && !asking && (
        <>
          <p>Verbunden. Neue Werte kommen beim Öffnen der App.</p>
          <button className="wide" onClick={() => setAsking(true)}>Whoop trennen</button>
        </>
      )}
      {connected && asking && (
        <>
          <p>Wirklich trennen? Schon geholte Werte bleiben in der App.</p>
          <div className="row">
            <button disabled={busy} onClick={disconnect}>Ja, trennen</button>
            <button onClick={() => setAsking(false)}>Abbrechen</button>
          </div>
        </>
      )}
    </section>
  );
}
