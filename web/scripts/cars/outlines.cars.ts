import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { outlinesFile, outlinesPath } from '../../src/city/parked-outlines';

it('measures the light bodies', () => {
  const { text, notes } = outlinesFile();
  writeFileSync(outlinesPath, text);
  console.log(notes.join('\n'));
});
