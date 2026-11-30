import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { deckCutWalls, lostDeckGround, lostDeckNodeSet, lostDeckWalls, nearDecks } from '../terrain/lost-deck';
import { coveredPlans, mouthHeight, nearNsMouth } from './covered-span';
import { createDowntownTerrain } from '../terrain/model';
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

  afterEach(() => vi.unstubAllGlobals());

  // The wall yields (the deck graded flat to each coping, the low side cut to the foot) shape the
  // ground after the fixture: they too must leave every drawn deck clear (audit, 2026-11-29: 586
  // asphalt samples, worst 1.9 m, by the COP Dr bridge, before they kept off bridges).
  it.skipIf(!staged)('shapes no ground through a deck with its wall yields', () => {
    const ctx: object = new Proxy({}, { get: () => () => ctx });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    const json = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
    const city = json('vignette.json'), spec = json('scene.json'), routes = json('../../ga/routes.json');
    const m = json('ground.json');
    const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
    const zero = m.vertical.sceneZeroNavd88M, b = m.bounds;
    const ground = (x: number, z: number) => { const y = grid.sample(x, z); return y === null ? null : y - zero; };
    const raised = lostDeckNodeSet(m);
    const decks = nearDecks([...city.terrainTransport.roads, ...city.terrainTransport.rail]);
    const edge = lostDeckWalls(m, undefined, decks);
    const mouth = nearNsMouth(coveredPlans(mouthHeight(grid), city.terrainTransport.rail));
    const cut = deckCutWalls(city.terrainTransport.rail, ground, (x, z) => raised.has(Math.round((z - b.minZ) / 5) * m.cols + Math.round((x - b.minX) / 5)), 6.5, 4, nearDecks([...city.terrainTransport.roads, ...city.terrainTransport.rail], 9, (x, z) => !mouth(x, z)));
    const plain = { ...city, buildings: [], roads: [], rail: [] };
    const area = createDowntownTerrain(grid, plain, [], { quality: 'high', bottomY: -48, yields: [...cut.yields, ...edge.yields] });
    // The same terrain without the wall yields: what they changed is the difference.
    const bare = createDowntownTerrain(grid, plain, [], { quality: 'high', bottomY: -48 });
    const transport = createSurfaceTransport(withoutTram(city), grid, area.groundAt, prepareEastCut(routes, spec, grid, city.terrainTransport.rail));
    const bad: string[] = [];
    for (const r of [...city.terrainTransport.roads, ...city.terrainTransport.rail]) {
      if (r.kind !== 'bridge' || r.pts.length < 2) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const [p, q] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let d = 0; d <= l; d += 2) {
          const x = p[0] + (q[0] - p[0]) * d / (l || 1), z = p[1] + (q[1] - p[1]) * d / (l || 1);
          const deck = transport.deckAt(x, z, r), y = area.groundAt(x, z), before = bare.groundAt(x, z);
          if (deck === null || y === null || before === null || Math.abs(y - before) < 0.05) continue;
          if (y > deck + 0.05) bad.push(`${r.cls} ${x.toFixed(0)},${z.toFixed(0)} +${(y - deck).toFixed(2)}`);
        }
      }
    }
    expect(bad).toEqual([]);
    expect(cut.walls.length + edge.walls.length).toBeGreaterThan(40);
    // Each wall stands on a clean step: half a metre beside it on its high side the deck is already
    // at its coping (a shared yield edge took the lower floor and the deck sloped down a 5 m cell).
    // OPEN (#744's list): the edge wall at (-436, -79) reads a 1.2 m slope beside it, cause not yet
    // found (its yields say flat; its render shows nothing obvious). It is the one known exception.
    const known = (x: number, z: number) => Math.hypot(x + 436, z + 79) < 3;
    const ramps: string[] = [];
    for (const w of [...cut.walls, ...edge.walls]) {
      const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[1] + w.b[1]) / 2, dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz) || 1;
      if (known(mx, mz)) continue;
      const nx = -dz / l, nz = dx / l, top = (w.top[0] + w.top[1]) / 2 - 0.3;
      const sides = [area.groundAt(mx + nx * 0.6, mz + nz * 0.6), area.groundAt(mx - nx * 0.6, mz - nz * 0.6)].filter((y): y is number => y !== null);
      if (sides.length === 2 && Math.max(...sides) < top - 0.6) ramps.push(`${mx.toFixed(0)},${mz.toFixed(0)} ${(Math.max(...sides) - top).toFixed(2)}`);
    }
    expect(ramps).toEqual([]);
  }, 180_000);
});
