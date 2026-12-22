import { describe, expect, it } from 'vitest';
import s6 from '../../../pipeline/prototypes/square-board/east-s6/context.json';
import { Builder, Line, pointInRing, segDist, type P2 } from '../vignette/geom';
import { drawEastTrail, eastTrail, eastTrailDecks, eastTrailLamps, eastTrailLights, eastTrailOpening, northAvenuePlaza, PCM_LINK, PONCE_RAMP, TRAIL_BRIDGES, TRAIL_DECK_WIDTH, TRAIL_WIDTH, trailDeck } from './eastside-trail';
import type { TerrainCity, TransportRun } from './transport-data';

const name = 'Atlanta Beltline Eastside Trail';
const bridge: P2[] = [[2493.02, -2180.19], [2499.75, -2148.04]];
const north: P2[] = [[2434, -2500], bridge[0]];
const south: P2[] = [bridge[1], [2553, -1930]];
const centreline = [north, bridge, south];

function city(row: string, bounds = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 }) {
  const roads = [
    { cls: 'cycleway', name, bridge: false, tunnel: false, pts: north },
    { cls: 'cycleway', name: 'Atlanta BeltLine Eastside Trail', bridge: true, tunnel: false, pts: bridge },
    { cls: 'cycleway', name, bridge: false, tunnel: false, pts: south },
  ];
  const run: TransportRun = { cls: 'cycleway', name, pts: bridge, kind: 'bridge' };
  return { name: row, bounds, roads, buildings: [], terrainTransport: { version: 1, roads: [run], rail: [] } } as unknown as TerrainCity;
}
const ground = () => -48;
/** Metres west of the nearest trail segment; negative to the east. */
function west(x: number, z: number, paths = centreline) {
  let best = Infinity, sign = 1;
  for (const line of paths) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], d = segDist(x, z, a, b);
    if (d >= best) continue;
    best = d;
    const at = a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]);
    sign = x < at ? 1 : -1;
  }
  return best * sign;
}

describe('the Eastside Trail', () => {
  it('leaves every other city alone', () => {
    const other = city('midtown-south');
    expect(eastTrailDecks(other, 323.8)).toBe(other);
    expect(eastTrailLights(other)).toBeUndefined();
    expect(eastTrailLamps(other)).toEqual([]);
    const mesh = new Builder();
    drawEastTrail(other, ground, mesh);
    expect(mesh.pos).toEqual([]);
    expect(eastTrail(other, { cls: 'cycleway', name })).toBe(false);
    expect(eastTrail(city('east-s6'), { cls: 'cycleway', name: 'Beltline Access Line' })).toBe(false);
  });

  it('runs the bridge deck on past both mapped ends, with a height at every node', () => {
    const run = eastTrailDecks(city('east-s6'), 323.8).terrainTransport!.roads[0];
    expect(run.pts).toHaveLength(4);
    expect(run.pts.slice(1, 3)).toEqual(bridge);
    expect(run.pts[0][1]).toBeLessThan(bridge[0][1]);
    expect(run.pts[3][1]).toBeGreaterThan(bridge[1][1]);
    expect(run.deckNavd88M).toHaveLength(4);
    expect(run.deckNavd88M![0]).toBeCloseTo(323.8 + TRAIL_BRIDGES[0].y[0], 6);
    expect(run.deckNavd88M![3]).toBeCloseTo(323.8 + TRAIL_BRIDGES[0].y[1], 6);
    const deck = trailDeck(city('east-s6'), { pts: bridge }, TRAIL_BRIDGES[0]);
    expect(deck.span[1] - deck.span[0]).toBeCloseTo(Math.hypot(6.73, 32.15), 1);
  });

  it("stops North Avenue's walls at S7's north edge and still closes the street face there", () => {
    const row = city('east-s7', { minX: 1800, maxX: 3500, minZ: -1930, maxZ: -1300 });
    Object.assign(row, { roads: [{ cls: 'cycleway', name, bridge: true, tunnel: false, pts: [[2552.73, -1930], [2562.62, -1902]] }] });
    const mesh = new Builder();
    drawEastTrail(row, (x, z) => z < -1930 ? null : -48, mesh);
    const floor: number[] = [];
    for (let i = 0; i < mesh.pos.length; i += 3) if (Math.abs(mesh.pos[i + 1] + 48.4) < .01) floor.push(mesh.pos[i + 2]);
    // The walls' feet: none past the edge (but for the deck's own skew), some right on it.
    expect(Math.min(...floor)).toBeGreaterThanOrEqual(-1930.01);
    expect(floor.some(z => z < -1929)).toBe(true);
  });

  it('joins both North Avenue landings across the S6/S7 seam and ends on the four receiving ways', () => {
    const toeNorth: P2[] = [[2554.4, -1942.57], [2557.8, -1940.62]];
    const seam: P2[] = [[2552.73, -1930], [2570.19, -1930]];
    const toeSouth: P2[] = [[2571.46, -1893.32], [2578.39, -1896.97]];
    const spans: P2[][] = [[seam[0], [2562.62, -1902]], [[2570.62, -1928.63], [2576.05, -1906.62], [2576.97, -1902.8]]];
    const upper = city('east-s6', { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1930 });
    Object.assign(upper, { roads: [
      { cls: 'cycleway', name, pts: [toeNorth[0], seam[0]] },
      { cls: 'cycleway', name, pts: [[2561.45, -1944.2], [2564.96, -1940.62], [2566.66, -1937.92]] },
      { cls: 'cycleway', name, pts: [[2566.66, -1937.92], [2569.76, -1931.36], seam[1]] },
    ] });
    upper.terrainTransport!.roads = [];
    const lower = city('east-s7', { minX: 1800, maxX: 3500, minZ: -1930, maxZ: -1300 });
    lower.terrainTransport!.roads = spans.map(pts => ({ cls: 'cycleway', kind: 'bridge', name, pts }));
    const plaza = northAvenuePlaza(upper);
    const from = eastTrailDecks(plaza, 323.8).terrainTransport!.roads;
    const to = eastTrailDecks(lower, 323.8).terrainTransport!.roads;
    expect(from).toHaveLength(2);
    expect(to).toHaveLength(2);
    for (let i = 0; i < 2; i++) {
      expect(from[i].pts[0]).toEqual(toeNorth[i]);
      expect(from[i].pts.at(-1)).toEqual(seam[i]);
      expect(to[i].pts[0]).toEqual(seam[i]);
      expect(to[i].pts.at(-1)).toEqual(toeSouth[i]);
      expect(from[i].deckNavd88M!.at(-1)).toBeCloseTo(to[i].deckNavd88M![0], 8);
      expect(from[i].rampToe).toBe('start');
      expect(to[i].rampToe).toBe('end');
      const [x, z] = seam[i], a = from[i].pts.at(-2)!, b = to[i].pts[1];
      expect((x - a[0]) / (z - a[1])).toBeCloseTo((b[0] - x) / (b[1] - z), 2);
    }
    expect(plaza.roads[1].pts[1]).toEqual(toeNorth[1]);
    expect(plaza.roads[1].pts.at(-1)).toEqual(plaza.roads[2].pts[0]);

    const office = s6.buildings.find(b => b.id === 'osm:way:741961703')!.rings[0] as P2[];
    const approach = new Line(from[1].pts);
    const through = [[toeNorth[0], [2552.78, -1936.43], seam[0], spans[0][1]]] as P2[][];
    for (let s = 0; s <= approach.length; s += .25) {
      const { x, z, nx, nz } = approach.at(s);
      for (const d of [-TRAIL_DECK_WIDTH / 2, TRAIL_DECK_WIDTH / 2]) {
        const px = x + d * nx, pz = z + d * nz;
        expect(pointInRing(px, pz, office)).toBe(false);
        expect(west(px, pz, through)).toBeLessThanOrEqual(4.5 - 1.243);
      }
    }
  });

  it('holds the Ponce ramp at the deck it leaves and opens the parapet at its mouth', () => {
    const c = city('east-s6');
    const pts: P2[] = [PONCE_RAMP.from, [2486.2, -2181.55], [2475.6, -2240.64]];
    c.terrainTransport!.roads.push({ cls: 'cycleway', kind: 'bridge', pts });
    const ramp = eastTrailDecks(c, 323.8).terrainTransport!.roads[1];
    expect(ramp.pts).toEqual([PONCE_RAMP.mouth, ...pts]);
    expect(ramp.deckNavd88M).toHaveLength(4);
    expect(Math.abs(ramp.deckNavd88M![0] - 323.8 - TRAIL_BRIDGES[0].y[0])).toBeLessThan(.05);
    // The deck's edge runs through the mouth; its other edge is a deck width away.
    const [x, z] = PONCE_RAMP.mouth, deck = { cls: 'cycleway', name }, unnamed = { cls: 'cycleway' };
    expect(eastTrailOpening(c, deck, [x + .4, 0, z - 2], [x - .4, 0, z + 2])).toBe(true);
    expect(eastTrailOpening(c, deck, [x + 5.9, 0, z - 2], [x + 5.1, 0, z + 2])).toBe(false);
    // The ramp loses only its stubs: its walls past the first mapped node stay.
    expect(eastTrailOpening(c, unnamed, [x - .1, 0, z + 2], [x - .5, 0, z + 2])).toBe(true);
    expect(eastTrailOpening(c, unnamed, [x - .5, 0, z + 2], [x - 3.6, 0, z + 2])).toBe(false);
    expect(eastTrailOpening(city('midtown-south'), deck, [x + .4, 0, z - 2], [x - .4, 0, z + 2])).toBe(false);
  });

  it('holds the Ponce City Market footbridge level out to the bank, clear of the rail strip', () => {
    const c = city('east-s6'), pts: P2[] = [PCM_LINK.from, [2486.49, -2081.91]];
    c.terrainTransport!.roads.push({ cls: 'footway', kind: 'bridge', pts });
    const link = eastTrailDecks(c, 323.8).terrainTransport!.roads[1];
    expect(link.pts).toEqual([...pts, PCM_LINK.bank]);
    expect(link.deckNavd88M).toEqual([PCM_LINK.y, PCM_LINK.y, PCM_LINK.y].map(y => y + 323.8));
    // The trail passes x 2513.5 here; the strip reaches 14.5 m west of it.
    expect(2513.53 - PCM_LINK.bank[0]).toBeGreaterThan(14.5 + 2);
    const other = city('midtown-south');
    other.terrainTransport!.roads.push({ cls: 'footway', kind: 'bridge', pts });
    expect(eastTrailDecks(other, 323.8)).toBe(other);
  });

  it('follows the trail across a way boundary when a run-on is longer than the first way', () => {
    const c = city('east-s6'), roads = c.roads as { cls: string; name: string; bridge: boolean; pts: P2[] }[];
    const [x, z] = bridge[0];
    roads[0] = { ...roads[0], pts: [[x, z - 5], bridge[0]] };
    roads.push({ cls: 'cycleway', name, bridge: false, pts: [[x - 20, z - 5], [x, z - 5]] });
    const deck = trailDeck(c, { pts: bridge }, TRAIL_BRIDGES[0]);
    expect(deck.pts[0][0]).toBeCloseTo(x - 4, 6);
    expect(deck.pts[0][1]).toBeCloseTo(z - 5, 6);
  });

  it('keeps every vertex out of the rail strip, 4.5 m and more west of the centreline', () => {
    const mesh = new Builder();
    drawEastTrail(city('east-s6'), (x, z) => (Math.abs(z + 2164) < 20 ? -48 : -42), mesh);
    expect(mesh.pos.length).toBeGreaterThan(0);
    for (let i = 0; i < mesh.pos.length; i += 3) expect(west(mesh.pos[i], mesh.pos[i + 2])).toBeLessThan(4.5);
  });

  it('stands lamps on the west shoulder, off the bridge, about 25 m of northing apart', () => {
    const lamps = eastTrailLamps(city('east-s6'));
    expect(lamps.length).toBeGreaterThan(15);
    for (const { at: [x, z] } of lamps) {
      expect(west(x, z)).toBeGreaterThan(TRAIL_WIDTH / 2);
      expect(west(x, z)).toBeLessThan(4.5);
      expect(z > -2192 && z < -2136).toBe(false);
    }
  });

  it('leaves no lamp on a path or street that joins the trail', () => {
    const plain = eastTrailLamps(city('east-s6'));
    const crossed = city('east-s6'), [x, z] = plain[3].at;
    (crossed.roads as { cls: string; pts: P2[] }[]).push({ cls: 'footway', pts: [[x - 10, z], [x + 10, z]] });
    expect(eastTrailLamps(crossed).map(l => l.at)).toEqual(plain.map(l => l.at).filter((_, i) => i !== 3));
  });

  it('keeps every light pool clear of the row seams', () => {
    for (const { at } of eastTrailLights(city('east-s6'))!.pools) {
      for (const seam of [-2500, -1700]) expect(Math.abs(at[1] - seam)).toBeGreaterThan(9);
    }
  });

  it('stands no lamp under a deck that crosses S8, and keeps the other pools on the row', () => {
    const plain = eastTrailLamps(city('east-s8'));
    const crossed = city('east-s8'), [x, z] = plain[3].at;
    (crossed.roads as { cls: string; bridge?: boolean; pts: P2[] }[]).push({ cls: 'trunk', bridge: true, pts: [[x - 10, z], [x + 10, z]] });
    expect(eastTrailLamps(crossed).map(l => l.at)).toEqual(plain.map(l => l.at).filter((_, i) => i !== 3));
    const extra = [{ at: [2851, -1219] as P2, r: 14 }];
    expect(eastTrailLights(city('east-s8'), extra)!.pools.slice(0, 1)).toEqual(extra);
    expect(eastTrailLights(city('east-s8'), extra)!.pools).toHaveLength(plain.length + 1);
  });

  it('gives two rows that share a way the same lamps, each only its own side of the seam', () => {
    const whole = eastTrailLamps(city('east-s6'));
    const a = eastTrailLamps(city('east-s6', { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -2300 }));
    const b = eastTrailLamps(city('east-s7', { minX: 1800, maxX: 3500, minZ: -2300, maxZ: -1700 }));
    expect([...a, ...b].map(l => l.at)).toEqual(whole.map(l => l.at));
  });
});
