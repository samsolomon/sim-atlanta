import { expect, it } from 'vitest';
import { streamMode } from './mode';

it('streams unless asked not to', () => {
  expect(['', 'stream=1', 'stream=0', 'stream=eager', 'stream=yes'].map(q => streamMode(new URLSearchParams(q))))
    .toEqual(['on', 'on', 'off', 'eager', 'on']);
});
