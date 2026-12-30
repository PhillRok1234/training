const ORIGINS = ['https://phillrok1234.github.io', 'http://localhost:5199'];

/** Freigabe nur für die eigene App. */
export function cors(req) {
  const origin = req.headers.get('origin');
  return {
    vary: 'Origin',
    ...(ORIGINS.includes(origin) && {
      'access-control-allow-origin': origin,
      'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
      'access-control-allow-methods': 'POST, OPTIONS',
    }),
  };
}
