import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { northConnectorTransport } from '../square-board/connector-ground';
import { southConnectorTransport } from '../square-board/south-connector-decks';
import { Builder } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { deckSurfaceAt, drawStreetBridges, KERB_RETURN_M, rampMouthCuts, rampMouths } from './street-bridges';
import { GroundSurface } from './surface';
import { GroundGrid } from './grid';
import { createSurfaceTransport } from './transport';
import type { TerrainCity, TransportRun } from './transport-data';

const root = new URL('../../../pipeline/prototypes/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root));
const loadGrid = (path: string) =>
  new GroundGrid(
    JSON.parse(read(path + '/ground.json').toString()),
    Uint8Array.from(read(path + '/ground.i16')).buffer,
  );
const grid = loadGrid('downtown-ground'),
  zero = grid.manifest.vertical.sceneZeroNavd88M;
const ground = (x: number, z: number) => {
  const h = grid.sample(x, z);
  return h === null ? null : h - zero;
};
const decatur: TransportRun = {
  cls: 'secondary',
  kind: 'bridge',
  pts: [
    [803.92, 449.42],
    [817.68, 452.25],
    [833.03, 453.64],
    [857.01, 454],
    [920.09, 454.95],
  ],
};
const north: TransportRun = {
  cls: 'footway',
  sub: 'sidewalk',
  kind: 'bridge',
  pts: [
    [921.92, 446.53],
    [878.91, 444.3],
    [837.59, 443.31],
    [809.96, 440.02],
    [802.52, 437.55],
  ],
};
const south: TransportRun = {
  cls: 'footway',
  sub: 'sidewalk',
  kind: 'bridge',
  pts: [
    [801.87, 457.66],
    [815.7, 460.5],
    [843.92, 462.35],
    [900.08, 461.96],
    [917.54, 461.97],
  ],
};
const city = (roads: TransportRun[], bounds = grid.manifest.bounds): TerrainCity => ({
  bounds,
  roads: [],
  rail: [],
  buildings: [],
  terrainTransport: { version: 1, roads, rail: [] },
});

describe('Decatur Street beam deck', () => {
  it('carries both curbs and every interval between them above the freeway', () => {
    const deck = createSurfaceTransport(city([decatur, north, south]), grid, ground);
    try {
      deck.group.updateMatrixWorld(true);
      for (let z = 442.5; z <= 462; z += 0.25) {
        const x = 856,
          ray = new THREE.Raycaster(new THREE.Vector3(x, 100, z), new THREE.Vector3(0, -1, 0));
        const hit = ray.intersectObject(deck.group, true)[0];
        expect(hit?.point.y, 'open slot at z=' + z).toBeGreaterThan(ground(x, z)! + 7);
      }
      for (const [z, owner] of [
        [443.8, north],
        [454, decatur],
        [462, south],
      ] as const) {
        const y = deck.deckAt(856, z, owner);
        expect(y).not.toBeNull();
        expect(y! + zero).toBeCloseTo(310.9, 0);
      }
      expect(deck.deckAt(856, 454, north)).toBeNull();
      expect(deck.deckAt(856, 443.8, decatur)).toBeNull();
      expect(deck.deckAt(856, 437, north)).toBeNull();
    } finally {
      deck.dispose();
    }
  });

  it('keeps an independent pedestrian span on its own grade', () => {
    const separate: TransportRun = {
      cls: 'footway',
      kind: 'bridge',
      pts: [
        [598.95, 490.2],
        [636.76, 446.54],
      ],
    };
    const deck = createSurfaceTransport(city([decatur, north, south, separate]), grid, ground);
    try {
      expect(deck.deckAt(617.855, 468.37, separate)).not.toBeNull();
      expect(deck.deckAt(617.855, 468.37, decatur)).toBeNull();
      expect(deck.deckAt(854, 450, separate)).toBeNull();
    } finally {
      deck.dispose();
    }
  });
});

it('shares the Peachtree grade across the downtown and north-band cut', () => {
  const peer = loadGrid('square-board/north-band');
  const mount = (g: GroundGrid, pts: TransportRun['pts']) => {
    const road: TransportRun = { cls: 'secondary', kind: 'bridge', pts };
    const groundAt = (x: number, z: number) => {
      const h = g.sample(x, z);
      return h === null ? null : h - zero;
    };
    return { road, deck: createSurfaceTransport(city([road], g.manifest.bounds), g, groundAt) };
  };
  const a = mount(grid, [
    [557.97, -1234.74],
    [559.66, -1241.96],
    [562.2, -1254.51],
    [564.42, -1267.12],
    [566.08, -1278.79],
    [567.47, -1300],
  ]);
  const b = mount(peer, [
    [567.47, -1300],
    [567.83, -1305.47],
    [567.99, -1321.2],
  ]);
  try {
    for (const x of [560, 564, 570, 574]) {
      const ay = a.deck.deckAt(x, -1300, a.road),
        by = b.deck.deckAt(x, -1300, b.road);
      expect(ay).not.toBeNull();
      expect(by).toBeCloseTo(ay!, 4);
    }
  } finally {
    a.deck.dispose();
    b.deck.dispose();
  }
});

const stagedDowntown = new URL('../../public/data/scene/downtown/vignette.json', import.meta.url);
it.skipIf(!existsSync(stagedDowntown))('mounts the staged streets and both sidewalks on every covered board', () => {
  const downtown: TerrainCity = JSON.parse(readFileSync(stagedDowntown, 'utf8'));
  const band = (name: string) => JSON.parse(read('square-board/' + name + '/context.json').toString());
  const boards = [
    [downtown, 4, 6], // Decatur, the two MLK ways, and the downtown half of Peachtree
    [northConnectorTransport(band('north-band')), 2, 4], // Peachtree and Ted Turner
    [southConnectorTransport(band('south-band')), 1, 2], // Capitol
  ] as const;
  for (const [board, streets, walks] of boards) {
    const replaced = [...drawStreetBridges(board, zero, () => null, new Builder(), new Map())];
    expect(replaced.filter(r => r.cls === 'footway')).toHaveLength(walks);
    expect(replaced.filter(r => r.cls !== 'footway')).toHaveLength(streets);
  }
});

it('samples the Ted Turner banks without pulling its first interior section down to the freeway', () => {
  const context = JSON.parse(read('square-board/north-band/context.json').toString());
  const board = northConnectorTransport(context);
  const grid = loadGrid('square-board/north-band');
  const road = board.terrainTransport!.roads.find(r => r.name === 'Ted Turner Drive Northwest' && r.kind === 'bridge')!;
  // First interior cross-section of the survey, 5.7 m from the skew abutment.
  const x = 308.76, z = -1416.89;
  const deck = createSurfaceTransport(board, grid, (px, pz) =>
    Math.hypot(px - x, pz - z) < 12 && pz < -1415 && px > 299 ? 285 - zero : 303.2 - zero);
  try {
    expect(deck.deckAt(x, z, road)! + zero).toBeCloseTo(303.7, 0);
  } finally {
    deck.dispose();
  }
});

// Jackson Street NE over Freedom Parkway (NBI 000000012104290): one 18.9 m deck
// with a 13.4 m roadway and 2.4 m raised sidewalks behind ~0.35 m parapets. It was
// drawn as a 9 m roadway and two 1.95 m walk strips standing off it over open gaps.
it('draws Jackson Street as one deck with its sidewalks on the slab', async () => {
  const { auburnTransport } = await import('../city/sweet-auburn-transport');
  const context = JSON.parse(read('square-board/north-corner/context.json').toString());
  const city = auburnTransport(context);
  const corner = loadGrid('square-board/north-corner'), z0 = corner.manifest.vertical.sceneZeroNavd88M;
  const builder = new Builder(), treads = new Map<TransportRun, number[]>();
  const replaced = drawStreetBridges(city, z0, (x, z) => (corner.sample(x, z) ?? z0) - z0, builder, treads);
  const runs = [...replaced];
  expect(runs.filter(r => r.cls === 'tertiary' && r.pts.some(([x, z]) => Math.hypot(x - 1598.4, z + 697) < 35))).toHaveLength(1);
  expect(runs.filter(r => r.cls === 'footway' && r.pts.some(([x, z]) => Math.abs(x - 1590.6) < 1.5 || Math.abs(x - 1606.5) < 1.5))).toHaveLength(2);
  const survey = JSON.parse(readFileSync(new URL('connector-footprint/street-bridges.json', root), 'utf8'));
  const jackson = survey.find((d: { outline: number }) => d.outline === 1451196894);
  for (const r of jackson.rows) {
    const width = Math.hypot(r[3] - r[0], r[4] - r[1]);
    expect(width).toBeGreaterThan(18.6);
    expect(width).toBeLessThan(19.8);
    expect((r[8] - r[6]) * width).toBeCloseTo(13.4, 0);
  }
});

it('draws every row 1 street bridge as one deck, its sidewalks on the slab', async () => {
  // Sam, row 1 first look (2026-11-30): Fulton's sidewalks stood as decks of their own beside the
  // street deck. Fulton, Capitol, Hill and Cherokee each carry every mapped bridge sidewalk.
  const { auburnTransport } = await import('../city/sweet-auburn-transport');
  const row = 'square-board/summerhill-north';
  const city = auburnTransport(JSON.parse(read(row + '/context.json').toString()));
  const g = loadGrid(row), z0 = g.manifest.vertical.sceneZeroNavd88M;
  const replaced = drawStreetBridges(city, z0, (x, z) => (g.sample(x, z) ?? z0) - z0, new Builder(), new Map());
  const own = city.terrainTransport!.roads.filter(r => r.kind === 'bridge' && !r.cls.startsWith('motorway') && !replaced.has(r));
  expect(own.map(r => `${r.cls} ${r.name ?? r.sub} ${r.pts[0].map(Math.round)}`)).toEqual([]);
  const names = new Set([...replaced].map(r => r.name).filter(Boolean));
  for (const n of ['Fulton Street Southwest', 'Capitol Avenue Southeast', 'Hill Street Southeast', 'Cherokee Avenue Southeast']) expect(names).toContain(n);
  expect([...replaced].filter(r => r.cls === 'footway').length).toBeGreaterThanOrEqual(14);
});

// Fulton's three ramp mouths (Sam, row 1 first look): the ramps end on the street deck, and each
// one's parapets and lines ran into Fulton's roadway while Fulton's sidewalk and parapet ran across it.
describe('ramp mouths', () => {
  const boardCity = async (name: string) => {
    const { auburnTransport } = await import('../city/sweet-auburn-transport');
    const context = JSON.parse(read('square-board/' + name + '/context.json').toString());
    return name === 'north-band' ? northConnectorTransport(context)
      : name === 'south-band' ? southConnectorTransport(context) : auburnTransport(context);
  };

  it('finds three, all on Fulton Street, and none on any other board with a street deck', async () => {
    for (const name of ['north-band', 'north-corner', 'south-band']) expect(rampMouths(await boardCity(name)), name).toEqual([]);
    const mouths = rampMouths(await boardCity('summerhill-north'));
    expect(mouths.map(m => m.deck.name)).toEqual(Array(3).fill('Fulton Street Southwest'));
    expect(mouths.map(m => m.run.pts[m.end].map(Math.round).join()).sort()).toEqual(['-59,1332', '41,1332', '41,1332']);
    // Each meets the deck within a few centimetres; the ramps passing under it are 11 m below.
    for (const m of mouths) expect(Math.abs(m.gapM)).toBeLessThan(.2);
  });

  it('keeps each ramp under Fulton and opens its edge across the ramp slab', async () => {
    const city = await boardCity('summerhill-north');
    const g = loadGrid('square-board/summerhill-north'), z0 = g.manifest.vertical.sceneZeroNavd88M;
    const floor = new GroundSurface(g, 'high');
    const cuts = [...rampMouthCuts(city).values()].flat();
    expect(cuts).toHaveLength(3);
    const built = createSurfaceTransport(city, g, floor.sampleScene.bind(floor));
    try {
      const points: THREE.Vector3[] = [];
      for (const mesh of built.group.children) {
        if (!(mesh instanceof THREE.Mesh)) continue;
        const p = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
        const n = index ? index.count : p.count;
        const at = (i: number) => new THREE.Vector3().fromBufferAttribute(p, index ? index.getX(i) : i);
        for (let i = 0; i < n; i += 3) {
          const t = [at(i), at(i + 1), at(i + 2)];
          // Corners, edge midpoints and the centre, each drawn a little inside its triangle.
          const centre = t[0].clone().add(t[1]).add(t[2]).divideScalar(3);
          for (const v of [t[0], t[1], t[2], t[0].clone().lerp(t[1], .5), t[1].clone().lerp(t[2], .5), t[2].clone().lerp(t[0], .5)])
            points.push(v.clone().lerp(centre, .01));
          points.push(centre);
        }
      }
      for (const cut of cuts) {
        const { deck, side } = cut;
        // Deck coordinates of a plan point: the row station whose cross line passes through it, and
        // its share of the way across from the ramp's side.
        const across = (x: number, z: number) => {
          for (let i = 1; i < deck.rows.length; i++) {
            const a = deck.rows[i - 1], b = deck.rows[i];
            const at = (t: number) => [0, 1, 3, 4].map(k => a[k] + t * (b[k] - a[k]));
            const off = (t: number) => { const [px, pz, qx, qz] = at(t); return (x - px) * (qz - pz) - (z - pz) * (qx - px); };
            let lo = 0, hi = 1;
            if (off(lo) * off(hi) > 0) continue;
            for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (off(lo) * off(mid) <= 0) hi = mid; else lo = mid; }
            const [px, pz, qx, qz] = at(lo), f = ((x - px) * (qx - px) + (z - pz) * (qz - pz)) / ((qx - px) ** 2 + (qz - pz) ** 2);
            return { u: i - 1 + lo, f: side ? 1 - f : f };
          }
          return null;
        };
        const inset = .03 / 24;
        const over = points.filter(v => {
          const on = deckSurfaceAt(deck, v.x, v.z);
          if (on === null || v.y <= on - z0 + .12 + .021) return false;
          const c = across(v.x, v.z);
          if (!c) return false;
          // The mouth: the ramp's slab from the deck's edge to the middle of the street.
          // Walls may end on the edge itself: from 10 cm in (the deck is 25.6 m across).
          return c.u > cut.open[0] + inset && c.u < cut.open[1] - inset && c.f > .004 && c.f < .5;
        });
        expect(over.slice(0, 5).map(v => [v.x, v.y + z0, v.z].map(n => +n.toFixed(2))), `mouth ${cut.cross[0]}`).toEqual([]);
        // The sidewalk is at road level across the slab and a kerb return either side, no wider
        // (it dropped over the whole 24 m mapped crossing).
        const metres = (u: number) => {
          const i = Math.min(Math.floor(u), deck.rows.length - 2), t = u - i, k = side ? 3 : 0;
          return deck.rows[i][k] + t * (deck.rows[i + 1][k] - deck.rows[i][k]);
        };
        for (const end of [0, 1] as const) expect(Math.abs(metres(cut.drop[end]) - metres(cut.open[end]))).toBeCloseTo(KERB_RETURN_M, 1);
        expect(cut.drop[0]).toBeLessThan(cut.open[0]);
        expect(cut.drop[1]).toBeGreaterThan(cut.open[1]);
        expect(side).toBeGreaterThanOrEqual(0);
      }
    } finally {
      built.dispose();
    }
  });
});

it('paints Capitol Avenue as three lanes each way, between its curbs, and no other deck', async () => {
  const { auburnTransport } = await import('../city/sweet-auburn-transport');
  const row = 'square-board/summerhill-north';
  const city = auburnTransport(JSON.parse(read(row + '/context.json').toString()));
  const g = loadGrid(row), z0 = g.manifest.vertical.sceneZeroNavd88M;
  const builder = new Builder();
  drawStreetBridges(city, z0, (x, z) => (g.sample(x, z) ?? z0) - z0, builder, new Map());
  const white = new THREE.Color(PAL.lineWhite);
  const survey = JSON.parse(readFileSync(new URL('connector-footprint/street-bridges.json', root), 'utf8'));
  const capitol = survey.find((d: { name: string }) => d.name === 'Capitol Avenue Southeast');
  expect(capitol.lanes).toEqual([3, 3]);
  const shares = new Set<number>();
  for (let i = 0; i < builder.pos.length; i += 9) {
    if (Math.abs(builder.col[i] - white.r) > 1e-4 || Math.abs(builder.col[i + 2] - white.b) > 1e-4) continue;
    const x = (builder.pos[i] + builder.pos[i + 3] + builder.pos[i + 6]) / 3,
      z = (builder.pos[i + 2] + builder.pos[i + 5] + builder.pos[i + 8]) / 3;
    expect(x > 338 && x < 369 && z > 998 && z < 1164, `white paint at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
    const r = capitol.rows.reduce((best: number[], q: number[]) => Math.abs((q[1] + q[4]) / 2 - z) < Math.abs((best[1] + best[4]) / 2 - z) ? q : best);
    const f = (x - r[0]) / (r[3] - r[0]);
    expect(f).toBeGreaterThan(r[6]);
    expect(f).toBeLessThan(r[8]);
    shares.add(Math.round((f - r[6]) / (r[8] - r[6]) * 6));
  }
  // Two lane lines on each side of the centre (sixths 1, 2, 4 and 5 of the roadway).
  expect([...shares].sort()).toEqual([1, 2, 4, 5]);
});

it('gives every surveyed sidewalk landing some length', () => {
  const survey = JSON.parse(readFileSync(new URL('connector-footprint/street-bridges.json', root), 'utf8'));
  for (const deck of survey) for (const approach of deck.approaches) for (const quad of approach.walks) {
    const area = Math.abs(quad.reduce((n: number, p: number[], i: number) => {
      const q = quad[(i + 1) % quad.length];
      return n + p[0] * q[1] - q[0] * p[1];
    }, 0)) / 2;
    // Cherokee's south-east corner had a 0.015 m² landing: its sidewalk goes on only as a crossing.
    expect(area, `${deck.name} ${quad[0]}`).toBeGreaterThan(.5);
  }
});
