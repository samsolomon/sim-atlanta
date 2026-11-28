import { expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';

// The one-surface-owner resolution ships precomputed (connector-corridor.ts, connector-owners.json).
// This resolves it afresh and fails when the shipped file differs: run `pnpm data:owners`.
it('ships the current one-surface-owner resolution', async () => {
  (globalThis as { __RESOLVE_OWNERS__?: boolean }).__RESOLVE_OWNERS__ = true;
  const m = await import('./connector-corridor');
  expect(m.ownersShipped).toBe(false);
  expect(new Set(m.ribbons.map(r => r.key)).size, 'ribbon keys are unique').toBe(m.ribbons.length);
  const fresh = JSON.parse(JSON.stringify(m.ownerSnapshot()));
  const path = new URL('./connector-owners.json', import.meta.url);
  if (process.env.WRITE_OWNERS) writeFileSync(path, JSON.stringify(fresh) + '\n');
  const shipped = JSON.parse(readFileSync(path, 'utf8'));
  expect(shipped, 'connector-owners.json is stale: run pnpm data:owners').toEqual(fresh);
});
