import { signedInAfter } from '../src/lib/session.js';
const s = { user: {} };
test('angemeldet', () => expect(signedInAfter(false, 'SIGNED_IN', s, true)).toBe(true));
test('abgemeldet', () => expect(signedInAfter(true, 'SIGNED_OUT', null, false)).toBe(false));
test('Start ohne Netz mit abgelaufenem Token: App bleibt offen', () => expect(signedInAfter(true, 'INITIAL_SESSION', null, true)).toBe(true));
test('Start ohne gespeicherte Anmeldung: Login', () => expect(signedInAfter(true, 'INITIAL_SESSION', null, false)).toBe(false));
