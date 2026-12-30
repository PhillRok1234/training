import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Password from '../src/components/Password.jsx';

afterEach(cleanup);
const change = async (text, answer) => {
  const onChange = vi.fn(answer);
  render(<Password onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: 'Passwort ändern' }));
  await userEvent.type(screen.getByLabelText('Neues Passwort'), text);
  await userEvent.click(screen.getByRole('button', { name: 'Passwort speichern' }));
  return onChange;
};
test('ändern', async () => {
  const onChange = await change('nur ein Test', async () => null);
  expect(onChange).toHaveBeenCalledWith('nur ein Test');
  expect(await screen.findByText('Dein Passwort ist geändert.')).toBeTruthy();
});
test('zu kurz wird nicht gesendet', async () => {
  expect(await change('kurz', async () => null)).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toMatch(/mindestens 10/);
});
test.each([[async () => ({ code: 'same_password' }), /schon dein Passwort/], [async () => { throw new Error('Netz'); }, /nicht geklappt/]])('Fehler wird erklärt', async (answer, text) => {
  await change('nur ein Test', answer);
  expect((await screen.findByRole('alert')).textContent).toMatch(text);
});
