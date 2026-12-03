import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { clipAtWalls, deckCutWalls, joinWalls, lostDeck, lostDeckGround, lostDeckNodeSet, lostDeckWalls, nearDecks, walksToGrade } from '../terrain/lost-deck';
import { coveredPlans, mouthHeight, nearNsMouth } from './covered-span';
import { createDowntownTerrain } from '../terrain/model';
import { createSurfaceTransport } from '../terrain/transport';
import { Raycaster, Vector3, type Mesh } from 'three';
import { prepareEastCut } from './east-cut';
import { withoutTram } from './streetcar';
import { loadArterials } from './arterials';
import { applyRampDecks } from '../terrain/ramp-decks';
import { applyLids } from '../terrain/lids';
import { cityRoadHeight } from './road-height';
import fixture from './fixtures/lost-deck-downtown.json';
import { GWCC_FRONT_Y } from '../terrain/lost-deck';
import { createCongressCenter, entrances } from './congress-center';

// The deck is switched off in production (lost-deck.ts `lostDeck`); these tests cover it switched on.
lostDeck.on = true;

const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'scene.json', 'ground.json', 'ground.i16', '../../ga/routes.json'].every(f => existsSync(resolve(dir, f)));
/** Where pipeline/scripts/lost_deck.py reads the caps this test writes (with LOST_DECK_CAPS set). */
const CAPS = resolve(__dirname, 'fixtures/lost-deck-caps.json');

/** The staged file; the vignette comes as City hands it on (the CTR's footways and service ways on
 * the raised ground are ground, not decks: walksToGrade). */
const json = (f: string) => {
  const data = JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
  if (f !== 'vignette.json') return data;
  const m = JSON.parse(readFileSync(resolve(dir, 'ground.json'), 'utf8')), nodes = lostDeckNodeSet(m), b = m.bounds;
  const raised = (x: number, z: number) => nodes.has(Math.round((z - b.minZ) / m.stepM) * m.cols + Math.round((x - b.minX) / m.stepM));
  data.roads = walksToGrade(data.roads, raised, (r: any) => !!r.bridge, (r: any) => ({ ...r, bridge: false }));
  data.terrainTransport.roads = walksToGrade(data.terrainTransport.roads, raised, (r: any) => r.kind === 'bridge', (r: any) => ({ ...r, kind: 'ground' }));
  return data;
};

describe('lost-deck ground under the decks City draws', () => {
  // The lidar surface includes the real decks and footbridges; City draws its own. A raised node
  // standing through a drawn deck shows as ground through the street (audit, 2026-11-29: 362
  // asphalt samples, worst 2.48 m, before the caps).
  it.skipIf(!staged)('raises no node through a road or rail deck', () => {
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
    const joined = joinWalls(cut, edge);
    const area = createDowntownTerrain(grid, plain, [], { quality: 'high', bottomY: -48, yields: joined.yields });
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
    const ramps: string[] = [];
    for (const w of [...cut.walls, ...edge.walls]) {
      const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[1] + w.b[1]) / 2, dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l, top = (w.top[0] + w.top[1]) / 2 - 0.3;
      const sides = [area.groundAt(mx + nx * 0.6, mz + nz * 0.6), area.groundAt(mx - nx * 0.6, mz - nz * 0.6)].filter((y): y is number => y !== null);
      if (sides.length === 2 && Math.max(...sides) < top - 0.6) ramps.push(`${mx.toFixed(0)},${mz.toFixed(0)} ${(Math.max(...sides) - top).toFixed(2)}`);
    }
    expect(ramps).toEqual([]);
  }, 180_000);

  // Sam's stadium-side creases (2026-11-30): five short walls with gaps between them, and the 5 m
  // staircase of raised nodes zig-zagging across the line, drew a ragged edge, teeth along each
  // coping and a column of ground at the service way. The edge is one wall, and the ground agrees.
  it.skipIf(!staged)('keeps the stadium side one clean wall', () => {
    const ctx: object = new Proxy({}, { get: () => () => ctx });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    const city = json('vignette.json'), m = json('ground.json');
    const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
    const edge = lostDeckWalls(m, undefined, nearDecks([...city.terrainTransport.roads, ...city.terrainTransport.rail]));
    const area = createDowntownTerrain(grid, { ...city, buildings: [], roads: [], rail: [] }, [], { quality: 'high', bottomY: -48, yields: edge.yields });
    const runs = (fixture.walls as number[][][]).filter(run => run.some(([x, z]) => x > -800 && x < -700 && z > -516 && z < -300));
    const drawn = edge.walls.filter(w => w.a[0] > -800 && w.a[0] < -700);
    const gaps: number[] = [];
    for (let z = -306; z >= -512; z -= 1) {
      if (!drawn.some(w => (w.a[1] - z) * (w.b[1] - z) <= 0)) gaps.push(z);
    }
    expect(gaps, 'z with no wall').toEqual([]);
    // Its south end is one straight piece (the traced outline bulged either way into a knot).
    const [from, to] = [[-768.04, -304.6], [-767.7, -324.3]];
    const off = (p: [number, number]) => Math.abs((p[0] - from[0]) * (to[1] - from[1]) - (p[1] - from[1]) * (to[0] - from[0])) / Math.hypot(to[0] - from[0], to[1] - from[1]);
    const atEnd = drawn.filter(w => { const z = (w.a[1] + w.b[1]) / 2; return z > -323 && z < -306 && (w.a[0] + w.b[0]) / 2 < -755; });
    expect(atEnd.filter(w => Math.max(off(w.a), off(w.b)) > 0.3)).toEqual([]);
    expect(atEnd.length).toBeGreaterThan(0);
    const bad: string[] = [];
    for (const run of runs) for (let i = 1; i < run.length; i++) {
      const [ax, az, at, af, anx, anz] = run[i - 1], [bx, bz, bt, bf, bnx, bnz] = run[i];
      const len = Math.hypot(bx - ax, bz - az);
      let nx = -(bz - az) / len, nz = (bx - ax) / len;
      if (nx * (anx + bnx) + nz * (anz + bnz) < 0) { nx = -nx; nz = -nz; }
      // Clear of the corners, where the neighbouring piece's side takes over.
      for (let s = 3; s <= len - 3; s += 1) {
        const t = s / len, x = ax + (bx - ax) * t, z = az + (bz - az) * t, top = at + (bt - at) * t, foot = af + (bf - af) * t;
        for (let d = 0.5; d <= 7.5; d += 0.5) {
          const high = area.groundAt(x - nx * d, z - nz * d), low = area.groundAt(x + nx * d, z + nz * d);
          if (high !== null && high < top - 0.8) bad.push(`pit behind ${x.toFixed(0)},${z.toFixed(0)} d${d} ${(high - top).toFixed(1)}`);
          if (low !== null && low > foot + 2) bad.push(`tooth in front ${x.toFixed(0)},${z.toFixed(0)} d${d} +${(low - foot).toFixed(1)}`);
        }
      }
    }
    expect(bad).toEqual([]);
    // Nor does the shading draw teeth: the hidden step behind the face shared the flat deck's
    // vertices, and its vertical normal darkened every triangle along the edge (59 of 115 beside
    // the straight wall, 2026-11-30).
    let flat = 0, tilted = 0;
    area.group.traverse(o => {
      const g = (o as Mesh).geometry;
      if (!g?.index || !g.attributes.normal) return;
      const p = g.attributes.position, n = g.attributes.normal;
      for (let t = 0; t < g.index.count; t += 3) {
        const v = [0, 1, 2].map(k => g.index!.getX(t + k));
        if (!v.every(i => p.getX(i) > -723.6 && p.getX(i) < -713 && p.getZ(i) > -448 && p.getZ(i) < -412)) continue;
        const [a, b, c] = v.map(i => new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
        if (b.sub(a).cross(c.sub(a)).normalize().y < 0.99) continue; // only faces that lie flat
        flat++;
        if (v.some(i => n.getY(i) < 0.9)) tilted++;
      }
    });
    expect(flat).toBeGreaterThan(50);
    expect(tilted).toBe(0);
  }, 60_000);

  // The arterial bake names roads by their index in vignette.json. Clipping inserted pieces in
  // place and shifted them: 142 of the 155 runs found no road, so downtown lost its traffic (Codex).
  it.skipIf(!staged || !existsSync(resolve(dir, 'arterials.json')))('keeps every arterial run on its road', () => {
    const city = json('vignette.json'), file = json('arterials.json');
    applyRampDecks(city);
    applyLids(city);
    const before = loadArterials(file, city), after = loadArterials(file, { roads: clipAtWalls(city.roads) });
    const runs = (a: typeof before) => a.corridors.flatMap(c => c.runs.map(r => r.run)).sort((p, q) => p - q);
    expect(runs(before).length).toBeGreaterThan(100);
    // Mitchell Street Southwest (run 528) too: it was cut where raised ground filled its underpass.
    expect(runs(after)).toEqual(runs(before));
  });

  // Between the Gulch mouth's two parking decks the scan saw the deck over the service ramps; the
  // ground raised to it stood 2.2 m through the ramps City draws 8 m below (a row of green peaks).
  it.skipIf(!staged)('leaves the service ramps at the Gulch mouth clear', () => {
    const ctx: object = new Proxy({}, { get: () => () => ctx });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    const city = json('vignette.json'), spec = json('scene.json'), routes = json('../../ga/routes.json'), m = json('ground.json');
    const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
    const area = createDowntownTerrain(grid, { ...city, buildings: [], roads: [], rail: [] }, [], { quality: 'high', bottomY: -48 });
    const transport = createSurfaceTransport(withoutTram(city), grid, area.groundAt, prepareEastCut(routes, spec, grid, city.terrainTransport.rail));
    const through: string[] = [];
    let sampled = 0;
    for (const r of city.terrainTransport.roads) {
      if (r.kind !== 'bridge' || r.cls !== 'service') continue;
      for (let i = 1; i < r.pts.length; i++) {
        const [p, q] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        // Across the ramp's width, not only its centreline: the peaks stood through its edges.
        for (let d = 0; d <= l; d += 1) for (let o = -3; o <= 3; o += 1) {
          const x = p[0] + (q[0] - p[0]) * d / (l || 1) - (q[1] - p[1]) / (l || 1) * o, z = p[1] + (q[1] - p[1]) * d / (l || 1) + (q[0] - p[0]) / (l || 1) * o;
          if (x < -290 || x > -235 || z < -340 || z > -270) continue;
          const deck = transport.deckAt(x, z, r), y = area.groundAt(x, z);
          if (deck === null || y === null) continue;
          sampled++;
          if (y > deck + 0.15) through.push(`${x.toFixed(0)},${z.toFixed(0)} +${(y - deck).toFixed(1)}`);
        }
      }
    }
    expect(sampled).toBeGreaterThan(50);
    expect(through).toEqual([]);
  });

  // The three decks meeting on Centennial Olympic Park Drive started at 1.66, 0.63 and 2.03 m: a slot
  // in the roadway, the ground standing through it (the audit's worst street site, 1.9 m).
  it.skipIf(!staged)('seats the Centennial Olympic Park Drive junction on one level, clear of the ground', () => {
    const ctx: object = new Proxy({}, { get: () => () => ctx });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    const city = json('vignette.json'), spec = json('scene.json'), routes = json('../../ga/routes.json'), m = json('ground.json');
    const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
    const area = createDowntownTerrain(grid, { ...city, buildings: [], roads: [], rail: [] }, [], { quality: 'high', bottomY: -48 });
    const surface = withoutTram(city);
    const transport = createSurfaceTransport(surface, grid, area.groundAt, prepareEastCut(routes, spec, grid, city.terrainTransport.rail));
    const node = [-593.48, -175.44];
    const meeting = surface.terrainTransport!.roads.filter((r: { kind: string; cls: string; pts: [number, number][] }) => r.kind === 'bridge' && r.cls === 'tertiary' &&
      [r.pts[0], r.pts[r.pts.length - 1]].some((p: [number, number]) => Math.hypot(p[0] - node[0], p[1] - node[1]) < 0.05));
    expect(meeting).toHaveLength(3);
    const levels: number[] = [], through: string[] = [];
    for (const r of meeting) {
      const pts = Math.hypot(r.pts[0][0] - node[0], r.pts[0][1] - node[1]) < 0.05 ? r.pts : [...r.pts].reverse();
      const [p, q] = [pts[0], pts[1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      levels.push(transport.deckAt(p[0] + (q[0] - p[0]) * 0.3 / l, p[1] + (q[1] - p[1]) * 0.3 / l, r)!);
      for (let d = 0.3; d <= Math.min(l, 8); d += 0.5) for (let o = -3; o <= 3; o += 1) {
        const x = p[0] + (q[0] - p[0]) * d / l - (q[1] - p[1]) / l * o, z = p[1] + (q[1] - p[1]) * d / l + (q[0] - p[0]) / l * o;
        const deck = transport.deckAt(x, z, r), y = area.groundAt(x, z);
        if (deck !== null && y !== null && y > deck + 0.05) through.push(`${x.toFixed(1)},${z.toFixed(1)} +${(y - deck).toFixed(2)}`);
      }
    }
    expect(Math.max(...levels) - Math.min(...levels), levels.join()).toBeLessThan(0.05);
    expect(through).toEqual([]);
    // And the walkway crossing the road there lies over it and over its paint (3 cm above the
    // tread), not level with either (they flickered).
    const level: string[] = [];
    let crossings = 0;
    const walks = surface.terrainTransport!.roads.filter((r: { kind: string; cls: string; pts: [number, number][] }) => r.kind === 'bridge' && r.cls === 'footway' &&
      r.pts.some(p => Math.hypot(p[0] - node[0], p[1] - node[1]) < 25));
    for (const w of walks) for (let i = 1; i < w.pts.length; i++) {
      const [p, q] = [w.pts[i - 1], w.pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let d = 0.5; d < l; d += 1) {
        const x = p[0] + (q[0] - p[0]) * d / l, z = p[1] + (q[1] - p[1]) * d / l, over = transport.deckAt(x, z, w);
        for (const r of meeting) {
          const under = transport.deckAt(x, z, r);
          if (over === null || under === null || Math.abs(over - under) > 0.3) continue;
          crossings++;
          if (over - under < 0.045) level.push(`${x.toFixed(1)},${z.toFixed(1)} ${(over - under).toFixed(3)}`);
        }
      }
    }
    expect(crossings).toBeGreaterThan(3);
    expect(level).toEqual([]);
  });

  // Mitchell Street's cars ride the height City gives them. Raised ground under the bridge (the
  // lidar's view of its deck) once stood 6.5 m over the street there: resolving the arterial run
  // alone does not see that.
  it.skipIf(!staged)('runs Mitchell Street at its real grade under the bridge', () => {
    const ctx: object = new Proxy({}, { get: () => () => ctx });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    const city = json('vignette.json'), spec = json('scene.json'), routes = json('../../ga/routes.json'), m = json('ground.json');
    applyRampDecks(city);
    applyLids(city);
    const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
    const bare = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const walls = lostDeckWalls(m, undefined, nearDecks([...city.terrainTransport.roads, ...city.terrainTransport.rail]));
    const area = createDowntownTerrain(grid, { ...city, buildings: [], roads: [], rail: [] }, [], { quality: 'high', bottomY: -48, yields: walls.yields });
    const transport = createSurfaceTransport(withoutTram(city), grid, area.groundAt, prepareEastCut(routes, spec, grid, city.terrainTransport.rail));
    const road = clipAtWalls(city.roads)[528] as typeof city.roads[number];
    expect(road.name).toBe('Mitchell Street Southwest');
    const height = cityRoadHeight(city, area.groundAt, transport.deckAt);
    const bridges = city.terrainTransport.roads.filter((r: { kind: string }) => r.kind === 'bridge');
    const off: string[] = [], low: string[] = [];
    let sampled = 0, covered = 0;
    for (let i = 1; i < road.pts.length; i++) {
      const [p, q] = [road.pts[i - 1], road.pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let d = 0; d < l; d += 1) {
        const x = p[0] + (q[0] - p[0]) * d / l, z = p[1] + (q[1] - p[1]) * d / l;
        if (x < -690 || x > -632) continue;
        const y = height(x, z, road)!, real = bare.sample(x, z)! - m.vertical.sceneZeroNavd88M;
        sampled++;
        if (Math.abs(y - real) > 0.3) off.push(`${x.toFixed(0)},${z.toFixed(0)} ${(y - real).toFixed(1)}`);
        for (const r of bridges) {
          const deck = transport.deckAt(x, z, r);
          if (deck === null) continue;
          covered++;
          if (deck - y < 4) low.push(`${x.toFixed(0)},${z.toFixed(0)} ${(deck - y).toFixed(1)}`);
        }
      }
    }
    expect(sampled).toBeGreaterThan(40);
    expect(covered).toBeGreaterThan(5);
    expect(off).toEqual([]);
    expect(low).toEqual([]);
    expect(road.pts.length).toBe(city.roads[528].pts.length); // not cut at a wall
  });

  // South of the stadium, raised ground filled under its footprint stood in a blocky bank beside
  // Martin Luther King Jr. Drive and over its edge at the bridge landing. The ground there is the
  // DEM again, south of one wall along the forecourt's end.
  it.skipIf(!staged)('keeps the bare ground south of the stadium, below one wall', () => {
    const ctx: object = new Proxy({}, { get: () => () => ctx });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
    const city = json('vignette.json'), m = json('ground.json');
    const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
    const bare = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const walls = lostDeckWalls(m, undefined, nearDecks([...city.terrainTransport.roads, ...city.terrainTransport.rail]));
    const plain = { ...city, buildings: [], roads: [], rail: [] };
    const draw = (g: GroundGrid, yields = walls.yields) => createDowntownTerrain(g, plain, [], { quality: 'high', bottomY: -48, yields });
    const area = draw(grid), was = draw(bare, []);
    const proud: string[] = [];
    for (let x = -850; x <= -730; x += 2) for (let z = -94; z <= -32; z += 2) {
      const y = area.groundAt(x, z), real = was.groundAt(x, z);
      if (y !== null && real !== null && y - real > 0.3) proud.push(`${x},${z} +${(y - real).toFixed(1)}`);
    }
    expect(proud).toEqual([]);
    // The wall along the forecourt's end is drawn from end to end.
    const gaps: number[] = [];
    for (let x = -774; x <= -728; x += 1) {
      if (!walls.walls.some(w => (w.a[0] - x) * (w.b[0] - x) <= 0 && Math.abs(w.a[1] + 107) < 3)) gaps.push(x);
    }
    expect(gaps).toEqual([]);
    // No at-grade way climbs the step left east of the cleared ground: a sidewalk whose wall cut was
    // clipped away rose 8.6 m in 14 m (Codex).
    const ways = clipAtWalls([...city.roads, ...city.terrainTransport.roads.filter((r: { kind: string }) => r.kind === 'ground')]
      .filter((r: { bridge?: boolean; tunnel?: boolean; kind?: string }) => !r.bridge && !r.tunnel));
    const climbs: string[] = [];
    for (const r of ways) {
      let last: number | null = null;
      for (let i = 1; i < r.pts.length; i++) {
        const [p, q] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let d = 0; d < l; d += 1) {
          const x = p[0] + (q[0] - p[0]) * d / l, z = p[1] + (q[1] - p[1]) * d / l;
          // To x -718: a service way's end at the wall further east climbed before this change.
          if (x < -745 || x > -718 || z < -125 || z > -20) { last = null; continue; }
          const y = area.groundAt(x, z)!;
          if (last !== null && Math.abs(y - last) > 0.9) climbs.push(`${x.toFixed(0)},${z.toFixed(0)} ${(y - last).toFixed(1)}`);
          last = y;
        }
      }
    }
    expect(climbs).toEqual([]);
  });

  // The raised plaza buried the Congress Center's entrance canopies: the lidar surface there is the
  // canopies themselves, 9 m over the doors (Sam, 2026-12-01). The forecourt stays at the plaza's
  // level and the doors stand on it.
  it.skipIf(!staged)('keeps the Congress Center doors on their forecourt, nothing raised past them', () => {
    const m = JSON.parse(readFileSync(resolve(dir, 'ground.json'), 'utf8'));
    const grid = new GroundGrid(m, lostDeckGround(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer));
    const zero = m.vertical.sceneZeroNavd88M, datum = grid.sample(-778, -750)! - zero;
    const doors = entrances(GWCC_FRONT_Y - datum);
    expect(doors).toHaveLength(2);
    for (const e of doors) {
      expect(datum + e.floor).toBeCloseTo(GWCC_FRONT_Y, 5);
      const off: string[] = [];
      for (let x = e.x - e.width / 2 + 1; x < e.x + e.width / 2; x += 2) for (let z = e.z - 3; z <= e.z + 12; z += 1) {
        const y = grid.sample(x, z)! - zero;
        if (y > GWCC_FRONT_Y + 0.15 || y < GWCC_FRONT_Y - 1) off.push(`${x},${z} ${(y - GWCC_FRONT_Y).toFixed(1)}`);
      }
      expect(off).toEqual([]);
    }
    // ...and the landmark as drawn stands them there: the underside of a ray dropped on each
    // canopy's lowest step is 7.16 m over its door sill.
    const model = createCongressCenter(json('vignette.json').buildings, grid)!;
    model.group.updateMatrixWorld(true);
    for (const e of doors) {
      const hit = new Raycaster(new Vector3(e.x + 2, 100, e.z + 7.6), new Vector3(0, -1, 0)).intersectObject(model.group)[0];
      expect(hit.point.y).toBeCloseTo(GWCC_FRONT_Y + 7.16, 1);
      // A lobby roof as high as the glass stands behind it, over any raised ground there.
      for (let x = e.x - e.width / 2 + 3; x < e.x + e.width / 2; x += 6) for (let z = e.z - 26; z <= e.z - 5; z += 4) {
        const roof = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(model.group)[0];
        if (!roof) continue; // outside the campus outline
        expect(roof.point.y, `roof ${x},${z}`).toBeGreaterThanOrEqual(datum + e.top - 0.1);
        expect(grid.sample(x, z)! - zero, `ground ${x},${z}`).toBeLessThan(roof.point.y);
      }
    }
  });

  // The raise stood over the Congress Center's low roofs, 3 to 7.5 m under the street it restores
  // (2026-12-03). The model's top surface, seen from above over the whole footprint, is under the
  // ground only where the plaza off buries it too, or in the two door forecourts (paving).
  it.skipIf(!staged)('buries no Congress Center roof outside the door forecourts', () => {
    const json = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
    const city = json('vignette.json'), m = json('ground.json'), zero = m.vertical.sceneZeroNavd88M;
    const bytes = () => Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer;
    const bare = new GroundGrid(m, bytes()), grid = new GroundGrid(m, lostDeckGround(m, bytes()));
    const campus = city.buildings.find((b: { name?: string }) => b.name === 'Georgia World Congress Center');
    const model = createCongressCenter(city.buildings, grid)!;
    model.group.updateMatrixWorld(true);
    const ray = new Raycaster(), down = new Vector3(0, -1, 0), buried: string[] = [];
    const xs = campus.rings[0].map((p: number[]) => p[0]), zs = campus.rings[0].map((p: number[]) => p[1]);
    let sampled = 0;
    // 4 m over the footprint, and 1 m along the south band, where a 1 m strip once slipped between.
    const at: [number, number][] = [];
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 4) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 4) at.push([x, z]);
    for (let x = -752; x <= -430; x += 1) for (let z = -565; z <= -482; z += 1) at.push([x + 0.5, z]);
    for (const [x, z] of at) {
      // The two door forecourts, and the paving along the foot of the B octagon (z south of -482).
      const forecourt = (x >= -552 && x <= -455 && z > -537) || (x >= -718 && x <= -660 && z > -504) || z > -482;
      if (forecourt) continue;
      ray.set(new Vector3(x, 80, z), down);
      const hit = ray.intersectObject(model.group)[0], h = grid.sample(x, z), was = bare.sample(x, z);
      if (!hit || h === null || was === null) continue;
      sampled++;
      // Raised there, and the raise covers it by more than a kerb.
      if (h - was > 0.1 && h - zero - hit.point.y > 1) buried.push(`${x.toFixed(0)},${z.toFixed(0)} ${(h - zero - hit.point.y).toFixed(1)}`);
    }
    expect(sampled).toBeGreaterThan(1000);
    expect(buried).toEqual([]);
  }, 120_000);
});
