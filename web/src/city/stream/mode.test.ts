import { expect, it } from 'vitest';
import { streamMode } from './mode';

it('streams unless asked not to', () => {
  expect(['', 'stream=1', 'stream=0', 'stream=eager', 'stream=yes'].map(q => streamMode(new URLSearchParams(q))))
    .toEqual(['on', 'on', 'off', 'eager', 'on']);
});

it('road-lint --east runs with streaming and the east rows on, and no hold', async () => {
  const { eastRowsOn } = await import('./mode');
  const q = new URLSearchParams('view=city&q=low&t=2026-11-20T14:00:00-05:00&open=board&east=1');
  expect([streamMode(q), eastRowsOn(q), q.get('streamhold')]).toEqual(['on', true, null]);
});
