import { existsSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { catalog } from '../src/data/catalog.js';

test.each(catalog.map((e) => [e.id, e.images]))('%s hat zwei Bilder unter 80 KB', (_, images) => {
  expect(images).toHaveLength(2);
  for (const file of images) {
    const path = `public/exercises/${file}`;
    expect(existsSync(path), path).toBe(true);
    expect(statSync(path).size, path).toBeLessThan(80 * 1024);
  }
});
