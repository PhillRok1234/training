import React, { useState } from 'react';

const MIN = 10;
const message = (e) => {
  if (e.code === 'same_password') return 'Das ist schon dein Passwort.';
  if (e.code === 'weak_password') return 'Dieses Passwort ist zu leicht zu erraten.';
  if (e.code === 'reauthentication_needed') return 'Melde dich bitte ab und wieder an, dann klappt es.';
  return 'Das hat nicht geklappt. Bitte später noch einmal.';
};

export default function Password({ onChange }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [state, setState] = useState({});
  const save = async (e) => {
    e.preventDefault();
    if (text.length < MIN) { setState({ alert: `Bitte mindestens ${MIN} Zeichen.` }); return; }
    setState({ busy: true });
    const error = await onChange(text).catch((x) => x);
    if (error) { setState({ alert: message(error) }); return; }
    setText('');
    setOpen(false);
    setState({ done: true });
  };
  if (!open) return <>{state.done && <p role="status">Dein Passwort ist geändert.</p>}<button className="wide" onClick={() => { setOpen(true); setState({}); }}>Passwort ändern</button></>;
  return (
    <form onSubmit={save}>
      <label className="field">Neues Passwort<input type="password" autoComplete="new-password" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {state.alert && <p role="alert">{state.alert}</p>}
      <button className="go" disabled={state.busy}>Passwort speichern</button>
      <button type="button" className="plain wide" onClick={() => setOpen(false)}>Abbrechen</button>
    </form>
  );
}
