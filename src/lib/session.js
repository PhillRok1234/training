/** Ohne Netz liefert Supabase bei abgelaufenem Token keine Sitzung, obwohl die Anmeldung noch gilt. */
export function signedInAfter(before, event, session, hasToken) {
  if (session) return true;
  if (event === 'SIGNED_OUT') return false;
  return hasToken ? before : false;
}
