import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { outlinesFile, outlinesPath } from '../../src/city/parked-outlines';

it('measures the light bodies', () => {
  const { text, notes } = outlinesFile();
  // CI bakes before it tests: writing there would hide a stale file from the test that looks for one.
  if (process.env.CI) expect(readFileSync(outlinesPath, 'utf8'), 'Run pnpm data:cars and commit parked-outlines.json').toBe(text);
  else writeFileSync(outlinesPath, text);
  console.log(notes.join('\n'));
});
