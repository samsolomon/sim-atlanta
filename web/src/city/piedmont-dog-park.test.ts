import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { Builder, type P2 } from '../vignette/geom';
import { drawSmallDogParkFence, smallDogParkRing } from './piedmont-dog-park';

it('keeps the complete archived small enclosure in node order', () => {
  type Record = { type: 'node'; id: number; lat: number; lon: number }
    | { type: 'way'; id: number; nodes: number[] } | { type: 'relation'; id: number };
  const archive = new URL('../../../pipeline/prototypes/square-board/source-east/east-s4.json.gz', import.meta.url);
  const { elements } = JSON.parse(gunzipSync(readFileSync(archive)).toString()) as { elements: Record[] };
  const small = elements.find(e => e.type === 'way' && e.id === 182396488);
  if (small?.type !== 'way') throw new Error('Small dog park way missing');
  const nodes = new Map(elements.flatMap(e => e.type === 'node' ? [[e.id, e] as const] : []));
  const scale = Math.PI / 180 * 6371008.8;
  const eastScale = Math.cos(33.7539 * Math.PI / 180) * scale;
  const ring: P2[] = small.nodes.map(id => {
    const { lat, lon } = nodes.get(id)!;
    return [Math.round((lon + 84.3916) * eastScale * 100) / 100, Math.round((33.7539 - lat) * scale * 100) / 100];
  });
  expect(smallDogParkRing).toEqual(ring);
});

it('samples the ground at the posts and leaves the concrete approach open', () => {
  const mesh = new Builder();
  drawSmallDogParkFence(mesh, (x, z) => (x - 1800) / 35 + (z + 3900) / 70);
  expect(mesh.pos.length).toBeGreaterThan(0);
  let gapVertices = 0;
  for (let i = 0; i < mesh.pos.length; i += 3) {
    const [x, y, z] = mesh.pos.slice(i, i + 3);
    const base = (x - 1800) / 35 + (z + 3900) / 70;
    expect(y - base).toBeGreaterThanOrEqual(-.004);
    expect(y - base).toBeLessThanOrEqual(1.254);
    if (Math.hypot(x - 1905.65, z + 3855.63) < 1.9) gapVertices++;
  }
  expect(gapVertices).toBe(0);
});
