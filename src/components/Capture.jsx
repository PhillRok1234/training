import React, { useEffect, useRef, useState } from 'react';

const ERRORS = {
  offline: 'Keine Verbindung. Deine Eingabe bleibt hier stehen.',
  limit: 'Heute sind alle 30 Analysen verbraucht. Du kannst Werte von Hand eintragen.',
  nothing_found: 'Darin habe ich nichts erkannt. Beschreib es bitte etwas genauer.',
  auth: 'Deine Anmeldung ist abgelaufen. Melde dich in den Einstellungen ab und wieder an.',
};
const OTHER = 'Die Auswertung hat nicht geklappt. Deine Eingabe bleibt hier stehen.';
const QUIET = [null, 'aborted', 'no-speech'];

function Photo({ label, camera, onFile }) {
  return (
    <label className="file">{label}
      <input type="file" accept="image/*" {...(camera && { capture: 'environment' })}
        onChange={(e) => { const [file] = e.target.files; e.target.value = ''; if (file) onFile(file); }} />
    </label>
  );
}

/** Text, Sprache oder Foto erfassen und auswerten lassen. onResult(ergebnis, herkunft) */
export default function Capture({ mode, label, ai, extra, onResult, onClose }) {
  const [text, setText] = useState('');
  const [image, setImage] = useState(null);
  const [spoken, setSpoken] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [asked, setAsked] = useState(null); // Ergebnis mit Rückfrage
  const [answer, setAnswer] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; ai.speech.stop?.(); }; }, []);

  const source = image ? 'photo' : spoken ? 'voice' : 'text';
  const send = async (reply) => {
    ai.speech.stop?.();
    setBusy(true);
    setError(null);
    try {
      const result = await ai.analyze({ mode, ...extra, ...(text.trim() && { text: text.trim() }), ...(image && { image }), ...reply });
      if (!alive.current) return;
      if (result.question && !reply) setAsked(result); else onResult(result, source);
    } catch (e) {
      if (alive.current) setError(ERRORS[e.code] ?? OTHER);
    } finally { if (alive.current) setBusy(false); }
  };
  const listen = () => {
    const before = text.trim() ? `${text.trim()} ` : '';
    setError(null);
    setSpoken(true);
    setListening(true);
    ai.speech.listen((t) => setText((before + t).slice(0, 2000)), (code) => {
      if (!alive.current) return;
      setListening(false);
      if (!QUIET.includes(code)) setError('Das Mikrofon geht hier nicht. Nimm das Mikrofon auf der Tastatur.');
    });
  };
  const pick = async (file) => {
    setError(null);
    try {
      const small = await ai.shrink(file);
      if (alive.current) setImage(small);
    } catch { if (alive.current) setError('Das Foto lässt sich nicht lesen. Nimm bitte ein anderes.'); }
  };
  const alert = error && <p role="alert">{error}</p>;

  if (asked) {
    const usable = (asked.items ?? asked.entries).length > 0;
    return (
      <div className="capture">
        <label className="field">{asked.question}<input value={answer} maxLength={500} onChange={(e) => setAnswer(e.target.value)} /></label>
        {alert}
        <button className="go" disabled={busy || !answer.trim()} onClick={() => send({ question: asked.question, answer: answer.trim() })}>{busy ? 'Einen Moment …' : 'Antworten'}</button>
        <div className="row">
          {usable && <button disabled={busy} onClick={() => onResult(asked, source)}>Schätzung nehmen</button>}
          <button className="plain" onClick={onClose}>Abbrechen</button>
        </div>
      </div>
    );
  }
  return (
    <div className="capture">
      <label className="field">{label}<textarea rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="row">
        {mode === 'meal' && !image && <><Photo label="Foto aufnehmen" camera onFile={pick} /><Photo label="Foto wählen" onFile={pick} /></>}
        {ai.speech.available && <button onClick={listening ? () => ai.speech.stop() : listen}>{listening ? 'Aufnahme beenden' : 'Einsprechen'}</button>}
      </div>
      {image && <div className="head"><p>Foto ist dabei</p><button onClick={() => setImage(null)}>Foto entfernen</button></div>}
      {!ai.speech.available && <p>Zum Diktieren nimm das Mikrofon auf der Tastatur.</p>}
      {alert}
      <button className="go" disabled={busy || (!text.trim() && !image)} onClick={() => send()}>{busy ? 'Einen Moment …' : error ? 'Noch einmal' : 'Auswerten'}</button>
      <button className="plain wide" onClick={onClose}>Abbrechen</button>
    </div>
  );
}
