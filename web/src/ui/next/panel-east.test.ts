import { expect, it } from 'vitest';
import { eastCopy } from './panel';

const copy = (q: string) => eastCopy(new URLSearchParams(q));

it('says nothing about the east strip while it is off', () => {
  for (const q of ['east=0', 'east=1&stream=0', 'east=1&board=square', 'east=king-memorial'])
    expect(copy(q)).toEqual({ key: '', about: '', credits: '' });
});

it('names the tiers of the east strip while it is on', () => {
  expect(copy('')).toEqual(copy('east=1'));
  const { key, about, credits } = copy('');
  for (const text of [key, about]) {
    expect(text).toContain('inferred');
    expect(text).toContain('illustrative');
  }
  expect(credits).toContain('OpenStreetMap');
});
