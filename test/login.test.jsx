import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Login from '../src/screens/Login.jsx';

afterEach(cleanup);
const tryWith = async (error) => {
  const auth = { signInWithPassword: vi.fn(async () => ({ error })) };
  render(<Login auth={auth} />);
  await userEvent.type(screen.getByLabelText('Mailadresse'), ' ich@example.org ');
  await userEvent.type(screen.getByLabelText('Passwort'), ' test wort ');
  await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
  return auth;
};
const says = async (text) => expect(await screen.findByRole('alert')).toHaveProperty('textContent', text);

test('meldet mit Mail und Passwort an, Passwort bleibt unverändert', async () => {
  const auth = await tryWith(null);
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ich@example.org', password: ' test wort ' });
  expect(screen.queryByRole('alert')).toBeNull();
});
test('Passwortmanager erkennt die Felder', () => {
  render(<Login auth={{}} />);
  expect(screen.getByLabelText('Mailadresse').autocomplete).toBe('username');
  expect(screen.getByLabelText('Passwort').autocomplete).toBe('current-password');
  expect(screen.getByLabelText('Passwort').type).toBe('password');
});
test('falsche Daten: verrät nicht, was davon falsch ist', async () => {
  await tryWith({ status: 400, code: 'invalid_credentials' });
  await says('Mailadresse oder Passwort stimmt nicht.');
});
test('kein Netz', async () => {
  await tryWith({ name: 'AuthRetryableFetchError', status: 0 });
  await says('Kein Netz. Bitte später noch einmal.');
});
test('zu viele Versuche', async () => {
  await tryWith({ status: 429 });
  await says('Zu viele Versuche. Bitte in ein paar Minuten noch einmal.');
});
test('Server gestört', async () => {
  await tryWith({ status: 500 });
  await says('Die Anmeldung ist gerade gestört. Bitte später noch einmal.');
});
