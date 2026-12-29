import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { createHandler } from './handler.js';
import { createHttp, createTakeCall } from './http.js';

const env = (name: string) => Deno.env.get(name);
const key = env('SUPABASE_ANON_KEY') ?? JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default;
const claude = new Anthropic({ timeout: 100_000, maxRetries: 1 });
const takeCallFor = createTakeCall({ fetch, url: env('SUPABASE_URL'), key });

const askClaude = async (request: any) => {
  const message = await claude.beta.messages.create(request);
  console.log('analyze', message.stop_reason, message.usage.input_tokens, message.usage.output_tokens);
  return message;
};

Deno.serve(createHttp((authorization: string) => createHandler({ takeCall: takeCallFor(authorization), askClaude })));
