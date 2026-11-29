import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ownersShipped, ownerSnapshot } from './connector-corridor';

// City applies the shipped resolution at load (connector-corridor.ts): what it applies must be
// exactly what connector-owners.json describes (connector-owners.test.ts checks the file is fresh).
it('applies the shipped one-surface-owner resolution as recorded', () => {
  expect(ownersShipped).toBe(true);
  const shipped = JSON.parse(readFileSync(new URL('./connector-owners.json', import.meta.url), 'utf8'));
  expect(JSON.parse(JSON.stringify(ownerSnapshot()))).toEqual(shipped);
});
