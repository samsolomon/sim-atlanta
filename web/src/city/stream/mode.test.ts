import { expect, it } from 'vitest';
import { streamMode } from './mode';

it('streams unless asked not to', () => {
  expect(['', 'stream=1', 'stream=0', 'stream=eager', 'stream=yes'].map(q => streamMode(new URLSearchParams(q))))
    .toEqual(['on', 'on', 'off', 'eager', 'on']);
});

it('road-lint --east runs with streaming and the east rows on, and no hold', async () => {
  const { eastRowsOn } = await import('./mode');
  const { readFileSync } = await import('node:fs');
  const script = readFileSync(new URL('../../../../scripts/road-lint.mjs', import.meta.url), 'utf8');
  // The navigation the script makes, evaluated with its east option on and off.
  const template = /url: (`\$\{base\}\/\?[^`]*`)/.exec(script)?.[1] ?? '';
  const url = (east: boolean) => new Function('base', 'q', 'EAST', 'arg', `return ${template}`)('http://x', 'low', east ? { 'east-s6': [0, 0] } : {}, (_: string, d: string) => d) as string;
  const on = new URL(url(true)).searchParams, off = new URL(url(false)).searchParams;
  expect([streamMode(on), eastRowsOn(on), on.get('streamhold')]).toEqual(['on', true, null]);
  expect(off.has('east')).toBe(false);
  expect(eastRowsOn(off)).toBe(true);
});
