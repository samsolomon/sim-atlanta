import { afterEach, expect, it, vi } from 'vitest';
import type { P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { pathConcrete, pathWidth, westsideName } from './westside-path';
import { ga13Rim, groundMap, groundMapSize } from './ground-map';
// Loaded at collection: importing the sections module takes about a second.
import { bounds, isWhiteRow } from '../square-board/sections';
import type { TerrainCity } from './transport-data';

afterEach(() => vi.unstubAllGlobals());

it('paints lot markings inside their polygon and crossing ways only once over ground streets', () => {
  const draws: { color: string; width: number; points: P2[]; dash: number[] }[] = [];
  let points: P2[] = [], dash: number[] = [];
  const ctx = { strokeStyle: '', lineWidth: 0, scale() {}, translate() {}, rotate() {}, fillRect() {}, closePath() {},
    fill: vi.fn(), clip: vi.fn(), restore() {}, save() {},
    beginPath() { points = []; }, moveTo(x: number, z: number) { points.push([x, z]); },
    lineTo(x: number, z: number) { points.push([x, z]); }, setLineDash(pattern: number[]) { dash = pattern; },
    stroke() { draws.push({ color: this.strokeStyle, width: this.lineWidth, points, dash }); } };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const road = { cls: 'secondary', name: null, bridge: false, tunnel: false, pts: [[0,15], [99,15]] as P2[] };
  const city: TerrainCity = { bounds: { minX: 0, maxX: 100, minZ: 0, maxZ: 100 }, rail: [], buildings: [],
    ground: [{ kind: 'parking', name: null, sub: null,
      rings: [[[0,30],[80,30],[80,90],[0,90]], [[20,40],[30,40],[30,50],[20,50]]] }],
    roads: [road, { ...road, name: westsideName, cls: 'footway', pts: [[2, 0], [2, 30]] }, { ...road, cls: 'footway', sub: 'crosswalk', pts: [[10,10],[10,20]] },
      { ...road, bridge: true, pts: [[0,25],[99,25]] }],
    points: { crossing: [[10,15],[60,15],[70,25]] } };
  const map = groundMap(city, 'low');
  expect(ctx.fill).toHaveBeenCalledWith('evenodd');
  expect(ctx.clip).toHaveBeenCalledWith('evenodd');
  const zebra = draws.filter(d => d.color === PAL.lineWhite && d.dash.length);
  expect(zebra).toHaveLength(2); // one mapped way, one point, none on the bridge
  expect(zebra[0].points).toEqual([[10,10],[10,20]]);
  expect(zebra[1].points[0][0]).toBe(60);
  const path = draws.findIndex(d => d.color === pathConcrete && d.width === pathWidth);
  const asphalt = draws.findIndex(d => d.color === PAL.asphalt);
  expect(path).toBeGreaterThanOrEqual(0);
  expect(asphalt).toBeGreaterThan(path);
  expect(draws.indexOf(zebra[0])).toBeGreaterThan(asphalt);
  map.dispose();
});

it('paints a ground stub as road, over its pale verge', () => {
  const draws: { color: string; points: P2[] }[] = [];
  let points: P2[] = [];
  const ctx = { strokeStyle: '', lineWidth: 0, scale() {}, translate() {}, rotate() {}, fillRect() {}, closePath() {},
    fill() {}, clip() {}, restore() {}, save() {}, setLineDash() {},
    beginPath() { points = []; }, moveTo(x: number, z: number) { points.push([x, z]); },
    lineTo(x: number, z: number) { points.push([x, z]); },
    stroke() { draws.push({ color: this.strokeStyle, points }); } };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  // The paint a deck toe lays past its bridge way, which the map would otherwise leave grass.
  const pts: P2[] = [[10, 50], [14, 50]];
  const map = groundMap({ bounds: { minX: 0, maxX: 100, minZ: 0, maxZ: 100 }, rail: [], buildings: [], ground: [], roads: [], points: {},
    groundStubs: [{ cls: 'secondary', pts }] }, 'low');
  expect(draws.filter(d => String(d.points) === String(pts)).map(d => d.color)).toEqual([PAL.sidewalk, PAL.asphalt]);
  map.dispose();
});

it('keeps the rectangle ground maps within each tier budget on the GPU', () => {
  // RGBA8 with a full mip chain, every board of the rectangle mounted (the phone default).
  // South and east rows stay white on the full board (they mount only when wanted), so they are not part of it.
  const mb = (quality: 'low' | 'high') => Object.entries(bounds).filter(([id]) => !isWhiteRow(id))
    .reduce((sum, [, b]) => { const { width, height } = groundMapSize(b, quality); return sum + width * height * 4 * 4 / 3; }, 0) / 2 ** 20;
  // Low: about 1.4 m texels (was 1 m and 101.7 MB; 50.8 MB before r16). High is pinned until its own budget:
  // 406.4 MB before r16, 454.2 MB with it (one more 2.8 km x 0.8 km board, same texel density, 2026-11-25).
  expect(mb('low')).toBeLessThanOrEqual(75);
  expect(mb('low')).toBeGreaterThan(40);   // not silently blurred further
  expect(mb('high')).toBeLessThanOrEqual(455);
});

it('keeps North Avenue sidewalks under the covers and Marietta sidewalks on top', async () => {
  const { northAvenue } = await import('./north-ave');
  const ctx = {
    depth: 0,
    first: [0, 0] as P2,
    moves: 0,
    strokes: [] as { first: P2; clipped: boolean }[],
    save() {
      this.depth++;
    },
    restore() {
      this.depth--;
    },
    clip() {},
    rect() {},
    beginPath() {
      this.moves = 0;
    },
    moveTo(x: number, z: number) {
      if (!this.moves++) this.first = [x, z];
    },
    lineTo() {},
    closePath() {},
    scale() {},
    translate() {},
    fill() {},
    fillRect() {},
    setLineDash() {},
    stroke() {
      this.strokes.push({ first: this.first, clipped: this.depth > 0 });
    },
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const walk = (a: P2, b: P2) => ({
    cls: 'footway',
    name: null,
    sub: 'sidewalk',
    bridge: false,
    tunnel: false,
    pts: [a, b],
  });
  const lower = walk(northAvenue.point(95, 10), northAvenue.point(155, 10));
  const upper = walk(northAvenue.point(10, -22), northAvenue.point(12, 22));
  groundMap(
    {
      bounds: { minX: -1000, maxX: -600, minZ: -2000, maxZ: -1750 },
      buildings: [],
      rail: [],
      roads: [lower, upper],
    },
    'low',
    northAvenue,
  ).dispose();
  expect(ctx.strokes).toContainEqual({ first: lower.pts[0], clipped: true });
  expect(ctx.strokes).toContainEqual({ first: upper.pts[0], clipped: false });
});

it('paves commercial and retail landuse beneath mapped lawns and leaves campuses for a separate step', async () => {
  const { PAVE_CAMPUS_LANDUSE } = await import('./ground-map');
  const fills: string[] = [];
  const ctx = { strokeStyle: '', fillStyle: '', lineWidth: 0, scale() {}, translate() {}, rotate() {}, fillRect() {}, closePath() {},
    fill() { fills.push(this.fillStyle); }, clip() {}, restore() {}, save() {}, beginPath() {}, moveTo() {}, lineTo() {},
    setLineDash() {}, stroke() {} };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const ring: P2[][] = [[[10, 10], [90, 10], [90, 90], [10, 90]]];
  const ground = ['grass', 'university', 'retail', 'commercial'].map(kind => ({ kind, name: null, sub: null, rings: ring }));
  const map = groundMap({ bounds: { minX: 0, maxX: 100, minZ: 0, maxZ: 100 }, rail: [], buildings: [], ground, roads: [], points: {} }, 'low');
  // Both paved kinds draw before the lawn, so a mapped lawn inside a commercial block stays green.
  expect(fills.slice(0, 2)).toEqual([PAL.sidewalk, PAL.sidewalk]);
  expect(fills[2]).not.toBe(PAL.sidewalk);
  expect(PAVE_CAMPUS_LANDUSE).toBe(false); // flipping it is Sam's call (see docs/log/ui/landuse-paving)
  expect(fills).toHaveLength(3);
  map.dispose();
});

it('paves the Robinson College frontage after City has removed the skinned Empire Building', () => {
  const fills: { color: string; points: P2[] }[] = [];
  let points: P2[] = [];
  const ctx = { strokeStyle: '', fillStyle: '', lineWidth: 0, scale() {}, translate() {}, rotate() {}, fillRect() {}, closePath() {},
    fill() { fills.push({ color: this.fillStyle, points }); }, clip() {}, restore() {}, save() {}, beginPath() { points = []; },
    moveTo(x: number, z: number) { points.push([x, z]); }, lineTo(x: number, z: number) { points.push([x, z]); },
    setLineDash() {}, stroke() {} };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  // City's landmark skins drop the footprint they replace before the ground is painted.
  const paint = (area: TerrainCity['bounds'], lawn: P2[][]) => groundMap({ bounds: area, rail: [], buildings: [], roads: [], points: {},
    ground: [{ kind: 'grass', name: null, sub: null, rings: lawn }] }, 'low').dispose();
  const frontage = (f: { points: P2[] }) => f.points[0]?.[0] === 119.6 && f.points[0]?.[1] === -118.43;
  paint({ minX: 0, maxX: 300, minZ: -300, maxZ: 0 }, [[[110, -170], [175, -170], [175, -110], [110, -110]]]);
  expect(fills.filter(frontage).map(f => f.color)).toEqual([PAL.sidewalk]);
  expect(fills.findIndex(frontage)).toBe(0); // beneath mapped lawns
  expect(fills.length).toBeGreaterThan(1);
  // A board that does not hold the whole strip never paints it.
  fills.length = 0;
  paint({ minX: 0, maxX: 100, minZ: 0, maxZ: 100 }, [[[10, 10], [90, 10], [90, 90], [10, 90]]]);
  expect(fills.filter(frontage)).toHaveLength(0);
});

it('covers the full GA 13 deck rim in East S1 without extending traffic or unrelated paint', () => {
  const b = { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -5700 };
  for (const [x,u,v,left,right] of [[2174.93,2139.88,-6479.75,2160.7,2187.35],
                                   [2199.42,2158.24,-6475.43,2187.35,2213.325]]) {
    const pts: P2[] = [[x,-6500],[u,v]];
    const road = { name: 'Buford-Spring Connector', cls: 'motorway', pts };
    const extended = ga13Rim(road,b);
    const [a,z] = extended[0];
    expect(z).toBeLessThan(-6507);
    expect((a-x)/(z+6500)).toBeCloseTo((u-x)/(v+6500));
    // Half of a 14 m stroke projected onto the clipped row. Allow half a texel.
    const half = 7*Math.hypot(u-x,v+6500)/(v+6500);
    expect(x-half).toBeLessThanOrEqual(left+.5);
    expect(x+half).toBeGreaterThanOrEqual(right-.5);
    expect(ga13Rim({...road,pts:[...pts].reverse()},b)).toEqual([...extended].reverse());
    expect(pts).toHaveLength(2);
    expect(ga13Rim({...road,name:'Northeast Expressway'},b)).toBe(pts);
    expect(ga13Rim(road,{...b,minX:0})).toBe(pts);
  }
});

it.each([
  { pts: [[2174.93,-6500],[2139.88,-6479.75]], starts: [2163.94,2170.65,2177.4,2184.11], phase: [0,8.73,2.77,0] },
  { pts: [[2158.24,-6475.43],[2199.42,-6500]], starts: [2210.09,2203.38,2196.79,2190.42], phase: [0,-.42,-6.71,0] },
])('matches the GA 13 stripe centres and dash phase at $pts', ({pts,starts,phase}) => {
  const draws: { color: unknown; points: P2[]; dash: number[]; offset: number }[] = [];
  let points: P2[] = [], dash: number[] = [];
  const ctx = { lineDashOffset: 0, strokeStyle: '', scale() {}, translate() {}, rotate() {}, fillRect() {}, closePath() {},
    fill() {}, clip() {}, restore() {}, save() {}, setLineDash(pattern: number[]) { dash = pattern; },
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    beginPath() { points = []; }, moveTo(x: number, z: number) { points.push([x,z]); },
    lineTo(x: number, z: number) { points.push([x,z]); },
    stroke() { draws.push({ color: this.strokeStyle, points, dash, offset: this.lineDashOffset }); } };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const map = groundMap({ bounds: { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -5700 },
    rail: [], buildings: [], ground: [], points: {},
    roads: [{ cls: 'motorway', name: 'Buford-Spring Connector', bridge: false, tunnel: false, pts: pts as P2[] }] }, 'low');
  try {
    const asphalt = draws.find(d => d.color === PAL.asphaltHwy)!;
    expect(asphalt.points).toHaveLength(3);
    expect(Math.min(...asphalt.points.map(p=>p[1]))).toBeLessThan(-6507);
    const fades = draws.filter(d => typeof d.color === 'object');
    expect(fades.map(d => d.dash)).toEqual([[],[3,9],[3,9],[],[4,8]]);
    expect(fades.slice(0,4).map(d => d.points[0][0])).toEqual(starts);
    expect(fades.slice(0,4).map(d=>d.offset)).toEqual(phase);
    expect(fades[4].points).toEqual(pts);
  } finally { map.dispose(); }
});
