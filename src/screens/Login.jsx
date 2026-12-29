import React, { useState } from 'react';

const message = ({ status }) => {
  if (status === 429) return 'Zu viele Versuche. Bitte in ein paar Minuten noch einmal.';
  if (status >= 500) return 'Die Anmeldung ist gerade gestört. Bitte später noch einmal.';
  if (!status) return 'Kein Netz. Bitte später noch einmal.';
  return 'Mailadresse oder Passwort stimmt nicht.';
};

export default function Login({ auth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setAlert('');
    const { error } = await auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setAlert(message(error));
  };

  return (
    <main className="login">
      <h1>Training</h1>
      <form onSubmit={submit}>
        <label>Mailadresse<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Passwort<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="go" disabled={busy}>Anmelden</button>
      </form>
      {alert && <p role="alert">{alert}</p>}
    </main>
  );
}
