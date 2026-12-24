import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('./next.css', import.meta.url), 'utf8');

it('keeps the WebKit vertical range thumb independent of the native theme', () => {
  const slider = /@supports selector\(::-webkit-slider-thumb\)\s*\{\s*\.a2-tilt\s*\{([^}]*)\}/.exec(css)?.[1];
  const thumb = /\.a2-tilt::-webkit-slider-thumb\s*\{([^}]*)\}/.exec(css)?.[1];

  expect(slider).toMatch(/\bappearance:\s*none;/);
  expect(thumb).toMatch(/-webkit-appearance:\s*none;/);
  expect(thumb).toMatch(/\bwidth:\s*(\d+px);\s*height:\s*\1;/);
  expect(thumb).toMatch(/\bborder-radius:\s*50%;/);
});
