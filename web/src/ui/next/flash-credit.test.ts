// On phones the controls card flashes above the map credit, which sits above the dock. Both must
// ride the same bottom inset: a fixed `bottom` covered the credit under a tall gesture bar.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('./next.css', import.meta.url), 'utf8');
const lift = (selector: string) => {
  const found = [...css.matchAll(new RegExp(`\\${selector} \\{ bottom: calc\\(max\\(34px, env\\(safe-area-inset-bottom\\)\\) \\+ (\\d+)px\\)`, 'g'))];
  return Number(found.at(-1)?.[1]);
};

it('keeps the phone controls card above the map credit', () => {
  const line = Number(/\.a2-credit \{[^}]*line-height: (\d+)px; \}/.exec(css)?.[1]);
  expect(lift('.a2-flash')).toBeGreaterThanOrEqual(lift('.a2-credit') + line);
});
