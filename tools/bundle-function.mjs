// Fasst jede Server-Funktion zu einer Datei zusammen, die sich in den Editor von Supabase einfügen lässt.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

for (const name of ['analyze', 'whoop']) {
  const outfile = `private/${name}.ts`;
  await build({ entryPoints: [`supabase/functions/${name}/index.ts`], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', charset: 'utf8', external: ['npm:*'], outfile });
  console.log(outfile, createHash('sha256').update(readFileSync(outfile)).digest('hex'));
}
