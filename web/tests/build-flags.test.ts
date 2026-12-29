// The browser tests are skipped in CI (no GPU), so this plain check runs there instead: a test's own
// Vite server without the shared flags stops City with a ReferenceError (#1264 broke eleven files).
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildFlags } from '../build-flags';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const count = (code: string, pattern: RegExp) => code.match(pattern)?.length ?? 0;

const servers = readdirSync(new URL('tests/', root)).filter(f => f.endsWith('.test.ts') && f !== 'build-flags.test.ts')
  .map(f => ({ f, code: read('tests/' + f) })).filter(({ code }) => /\bcreateServer\(/.test(code));

it('gives every browser test server the shared build flags', () => {
  expect(servers.length).toBeGreaterThan(10);
  // A server that reads vite.config.ts gets the flags from there.
  const missing = servers.filter(({ code }) => count(code, /configFile:\s*false/g) !== count(code, /define:\s*buildFlags\b/g));
  expect(missing.map(({ f }) => f), 'start Vite with configFile: false but without define: buildFlags').toEqual([]);
});

it('starts every browser test server on a free port', () => {
  // port: 0 is not free either: Vite reads it as unset and starts from 5173.
  const fixed = servers.filter(({ code }) => count(code, /\bcreateServer\(/g) !== count(code, /server: await localServer\(/g));
  expect(fixed.map(({ f }) => f), 'use server: await localServer()').toEqual([]);
});

it('gives every browser test server a cache folder of its own', () => {
  // In the default one, two tests that start with it empty rebuild it over each other, and a page then never loads.
  const shared = servers.filter(({ code }) => count(code, /\bcreateServer\(/g) !== count(code, /\bcacheDir: (dir|join\(dir, 'vite'\)),/g)
    || !/\bconst dir = mkdtempSync\(/.test(code));
  expect(shared.map(({ f }) => f), "use cacheDir: join(dir, 'vite') with const dir = mkdtempSync(...)").toEqual([]);
});

it('lists every flag the app declares, and vite.config.ts uses the list', () => {
  const files = readdirSync(new URL('src/', root), { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts'));
  const declared = files.flatMap(f => [...read('src/' + f).matchAll(/^declare const (__\w+__)/gm)].map(m => m[1]));
  expect(declared.length).toBeGreaterThan(0);
  expect([...new Set(declared)].filter(name => !(name in buildFlags))).toEqual([]);
  expect(read('vite.config.ts')).toMatch(/define: buildFlags\b/);
});
