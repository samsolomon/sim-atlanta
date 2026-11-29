import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { lostDeckGround, lostDeckNodeSet } from '../terrain/lost-deck';
import { createSurfaceTransport } from '../terrain/transport';
import { prepareEastCut } from './east-cut';
import { withoutTram } from './streetcar';

const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'scene.json', 'ground.json', 'ground.i16', '../../ga/routes.json'].every(f => existsSync(resolve(dir, f)));
/** Where pipeline/scripts/lost_deck.py reads the caps this test writes (with LOST_DECK_CAPS set). */
const CAPS = resolve(__dirname, 'fixtures/lost-deck-caps.json');

describe('lost-deck ground under the decks City draws', () => {
  // The lidar surface includes the real decks and footbridges; City draws its own. A raised node
  // standing through a drawn deck shows as ground through the street (audit, 2026-11-29: 362
  // asphalt samples, worst 2.48 m, before the caps).
  it.skipIf(!staged)('raises no node through a road or rail deck', () => {
    const json = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
    const city = json('vignette.json'), spec = json('scene.json'), routes = json('../../ga/routes.json');
    const m = json('ground.json');
    const raw = Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer;
    const bare = new GroundGrid(m, raw.slice(0));
    const grid = new GroundGrid(m, lostDeckGround(m, raw));
    const zero = m.vertical.sceneZeroNavd88M, b = m.bounds;
    const ground = (x: number, z: number) => { const y = grid.sample(x, z); return y === null ? null : y - zero; };
    const transport = createSurfaceTransport(withoutTram(city), grid, ground, prepareEastCut(routes, spec, grid, city.terrainTransport.rail));
    const decks = [...city.terrainTransport.roads, ...city.terrainTransport.rail].filter(r => r.kind === 'bridge' && r.pts.length > 1);
    const caps = new Map<number, [number, number, number]>();
    for (const key of lostDeckNodeSet(m)) {
      const row = Math.floor(key / m.cols), col = key % m.cols, x = b.minX + col * 5, z = b.minZ + row * 5;
      const y = grid.sample(x, z)! - zero;
      // Only what the lost deck raised: a deck under the bare ground was there before.
      if (y <= bare.sample(x, z)! - zero + 0.05) continue;
      // The node and its triangles' reach either side.
      for (const r of decks) for (const [dx, dz] of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) {
        const deck = transport.deckAt(x + dx, z + dz, r);
        if (deck === null || y <= deck + 0.05) continue;
        const cap = deck - 0.2, old = caps.get(key);
        if (!old || cap < old[2]) caps.set(key, [row, col, +cap.toFixed(2)]);
      }
    }
    if (process.env.LOST_DECK_CAPS) {
      const before: [number, number, number][] = existsSync(CAPS) ? JSON.parse(readFileSync(CAPS, 'utf8')) : [];
      const all = new Map(before.map(c => [c[0] * m.cols + c[1], c]));
      for (const [k, c] of caps) if (!all.has(k) || c[2] < all.get(k)![2]) all.set(k, c);
      writeFileSync(CAPS, JSON.stringify([...all.values()]));
    }
    expect([...caps.values()].map(([r, c]) => [b.minX + c * 5, b.minZ + r * 5])).toEqual([]);
  });
});
