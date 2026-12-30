// In Supabase muss „Verify JWT with legacy secret“ für diese Funktion AUS sein: Der Rücksprung von Whoop
// bringt keine Anmeldung mit. Jeder POST prüft die Anmeldung selbst, der Rücksprung nur den einmaligen state.
import { createWhoopApi } from './api.js';
import { createDb, createGetUser } from './db.js';
import { createHandler } from './handler.js';

const env = (name: string) => Deno.env.get(name);
const url = env('SUPABASE_URL');
const publicKey = env('SUPABASE_ANON_KEY') ?? JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default;
const secretKey = env('SUPABASE_SERVICE_ROLE_KEY') ?? JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}').default;

Deno.serve(createHandler({
  api: createWhoopApi({ fetch, clientId: env('WHOOP_CLIENT_ID'), clientSecret: env('WHOOP_CLIENT_SECRET'), redirectUri: `${url}/functions/v1/whoop` }),
  db: createDb({ fetch, url, key: secretKey }),
  getUser: createGetUser({ fetch, url, key: publicKey }),
  now: () => Date.now(),
  app: 'https://phillrok1234.github.io/training/',
}));
