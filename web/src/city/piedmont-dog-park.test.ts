import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { roadWidth } from '../terrain/transport-data';
import { Builder, type P2 } from '../vignette/geom';
import { drawSmallDogParkFence, smallDogParkRing } from './piedmont-dog-park';

function archivedWay(wayId: number): P2[] {
  type Record = { type: 'node'; id: number; lat: number; lon: number }
    | { type: 'way'; id: number; nodes: number[] } | { type: 'relation'; id: number };
  const archive = new URL('../../../pipeline/prototypes/square-board/source-east/east-s4.json.gz', import.meta.url);
  const { elements } = JSON.parse(gunzipSync(readFileSync(archive)).toString()) as { elements: Record[] };
  const way = elements.find(e => e.type === 'way' && e.id === wayId);
  if (way?.type !== 'way') throw new Error(`Missing OSM way ${wayId}`);
  const nodes = new Map(elements.flatMap(e => e.type === 'node' ? [[e.id, e] as const] : []));
  const scale = Math.PI / 180 * 6371008.8;
  const eastScale = Math.cos(33.7539 * Math.PI / 180) * scale;
  return way.nodes.map(id => {
    const { lat, lon } = nodes.get(id)!;
    return [Math.round((lon + 84.3916) * eastScale * 100) / 100, Math.round((33.7539 - lat) * scale * 100) / 100];
  });
}

it('keeps the complete archived small enclosure in node order', () => {
  expect(smallDogParkRing).toEqual(archivedWay(182396488));
});

it('samples the ground at the posts and leaves the concrete approach open', () => {
  const mesh = new Builder();
  drawSmallDogParkFence(mesh, (x, z) => (x - 1800) / 35 + (z + 3900) / 70);
  expect(mesh.pos.length).toBeGreaterThan(0);
  const path = archivedWay(182302110);
  const pathHalfWidth = roadWidth({ cls: 'footway' }) / 2;
  let nearest = Infinity;
  for (let i = 0; i < mesh.pos.length; i += 3) {
    const [x, y, z] = mesh.pos.slice(i, i + 3);
    const base = (x - 1800) / 35 + (z + 3900) / 70;
    expect(y - base).toBeGreaterThanOrEqual(-.004);
    expect(y - base).toBeLessThanOrEqual(1.254);
    for (let segment = 1; segment < path.length; segment++) {
      const [ax, az] = path[segment - 1], [bx, bz] = path[segment];
      const dx = bx - ax, dz = bz - az;
      const along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      nearest = Math.min(nearest, Math.hypot(x - (ax + dx * along), z - (az + dz * along)));
    }
  }
  expect(nearest).toBeGreaterThan(pathHalfWidth);
});
