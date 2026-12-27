import { expect, it } from 'vitest';
import { runSync, type Build } from '../core/slice';
import { CUTTING, cuttingYields, cuttingYieldsSteps, type BallastQuad } from '../terrain/cutting';
import { GroundGrid, type GroundManifest } from '../terrain/grid';
import { GroundSurface, type GroundYield } from '../terrain/surface';
import type { TerrainCity } from '../terrain/transport-data';
import { Builder, rng } from '../vignette/geom';
import { eastLandingYields, seatLandingEdges } from '../../../pipeline/prototypes/highway-four-ground/landing';
import { eastHighwayApproaches } from '../../../pipeline/prototypes/highway-four/east';
import sections from '../../../pipeline/prototypes/highway-four/east-sections.json';
import { formationEnvelope } from './north-formation-ends';

// V8 marks its heap in steps that follow allocation, and the slicer can only end a frame at a
// yield, so a unit that allocates a lot collects all the marking of a frame (#1276: 27 steps,
// 172 ms). These count the work between two yields, which is what each split bounds.

/** The most `count()` grows between two yields, with the build's result. */
function largestUnit<T>(build: Build<T>, count: () => number) {
  let most = 0, last = count();
  for (;;) {
    const r = build.next(), now = count();
    most = Math.max(most, now - last);
    last = now;
    if (r.done) return { most, value: r.value };
  }
}

function flat(rows = 41) {
  const manifest: GroundManifest = { version: 1, rows, cols: rows, stepM: 5, bounds: { minX: 0, maxX: 5 * (rows - 1), minZ: 0, maxZ: 5 * (rows - 1) },
    scaleM: .1, offsetM: 0, noData: -32768, encoding: 'signed int16 little-endian', vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 300 }, sha256: 'synthetic' };
  return new GroundGrid(manifest, new Int16Array(rows * rows).fill(3000).buffer);
}

it('checks a long list of ground cuts a few at a time', () => {
  const surface = new GroundSurface(flat(), 'low');
  let read = 0;
  const cuts = Array.from({ length: 200 }, (_, i): GroundYield => {
    const x = 20 + 6 * (i % 20), z = 20 + 10 * Math.floor(i / 20);
    const ring = [[x, z], [x + 2, z], [x + 2, z + 2]] as const;
    return { get ring() { read++; return ring; }, floor: () => -1 };
  });
  // Only the filter: stop when it hands over to the rebuild.
  const build = surface.carveSteps(cuts);
  let most = 0, last = 0;
  for (let r = build.next(); !r.done && r.value === 'ground filter'; r = build.next()) { most = Math.max(most, read - last); last = read; }
  expect(last).toBeGreaterThan(150);
  expect(most).toBeLessThanOrEqual(16);
  build.return();
});

it('shapes the North Line formation a few stations at a time, with the same cuts', () => {
  let samples = 0;
  const profile = { line: { length: 400, at: (s: number) => ({ x: 100 + 20 * Math.sin(s / 40), z: 20 + s * .4, nx: 1, nz: 0 }) }, at: (s: number) => { samples++; return 2 + Math.sin(s / 15); } };
  const grid = { bounds: { minX: 0, maxX: 200, minZ: 0, maxZ: 200 }, stepM: 5 };
  const build = () => formationEnvelope(profile, [[0, 400]], () => 3, grid, true);
  const whole = runSync(build());
  const total = samples;
  samples = 0;
  const { most, value } = largestUnit(build(), () => samples);
  expect(value.map(y => y.ring)).toEqual(whole.map(y => y.ring));
  expect(most).toBeLessThan(total / 10);
});

it('grades a track cutting a few quads at a time, with the same cuts in the same order', () => {
  const quads: BallastQuad[] = [];
  for (let x = 10; x < 610; x += 2) quads.push([[x, 0, 32], [x, 0, 28], [x + 2, 0, 28], [x + 2, 0, 32]]);
  const inside = { minX: 5, maxX: 605, minZ: 5, maxZ: 195 };
  const args = [[quads], () => 1, inside, CUTTING.width, false] as const;
  const whole = cuttingYields(...args);
  let units = 0;
  const steps = cuttingYieldsSteps(...args);
  let r = steps.next();
  for (; !r.done; r = steps.next()) units++;
  expect(r.value.map(y => y.ring)).toEqual(whole.map(y => y.ring));
  expect(whole.length).toBeGreaterThan(1000);
  // Both passes pause: the overlap check, then the clip.
  expect(units).toBeGreaterThan(1.5 * whole.length / 64);
});

it('pauses while clipping coplanar beds, where each merged pair advances the index twice', () => {
  // Flat ballast under ground too low to carry side slopes' overlaps: every bed is a merged pair.
  const quads: BallastQuad[] = [];
  for (let x = 10; x < 610; x += 2) quads.push([[x, 0, 32], [x, 0, 28], [x + 2, 0, 28], [x + 2, 0, 32]]);
  const inside = { minX: 5, maxX: 605, minZ: 5, maxZ: 195 };
  // Clipping reads the bounds once a polygon: count those between yields.
  let clips = 0;
  const counted = { ...inside, get minX() { clips++; return inside.minX; } };
  const { most, value } = largestUnit(cuttingYieldsSteps([quads], () => 1, counted, CUTTING.width, true), () => clips);
  expect(value.map(y => y.ring)).toEqual(cuttingYields([quads], () => 1, inside, CUTTING.width, true).map(y => y.ring));
  expect(value.some(y => y.ring.length === 4)).toBe(true);
  expect(most).toBeLessThanOrEqual(130);
});

it('gives a builder the normals three computes, bit for bit', () => {
  const random = rng(5), b = new Builder();
  const p = () => [random() * 900 - 450, random() * 40, random() * 900 - 6000];
  for (let i = 0; i < 4000; i++) b.tri(p(), p(), p(), '#fff');
  const same = [1, 2, 3];
  b.tri(same, same, same, '#fff');
  const g = b.geometry(), own = g.getAttribute('normal').array as Float32Array;
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  expect(Buffer.from(own.buffer).equals(Buffer.from((g.getAttribute('normal').array as Float32Array).buffer))).toBe(true);
});

it('seats the landing edges in small units', () => {
  // A dense patch inside the landing's window, and one landing face over it.
  const pos: number[] = [];
  for (let i = 0; i < 3000; i++) pos.push(1480 + i % 60, 300, -6290 + (i / 60) % 80);
  const faces = eastLandingYields([{ way: 38983384, points: [[1475, 290, -6295], [1540, 290, -6295], [1475, 290, -6200]] }]);
  let units = 0;
  for (const _ of seatLandingEdges(pos, faces)) units++;
  expect(units).toBeGreaterThanOrEqual(23);
  expect(pos.filter((y, i) => i % 3 === 1 && y < 300).length).toBeGreaterThan(500);
});

it('draws a fitted carriageway the same in steps, a few metres a unit', () => {
  const drawn = eastHighwayApproaches({ bounds: { minX: 1000, maxX: 3500, minZ: -6500, maxZ: -5700 },
    roads: sections.flatMap(p => p.owners.map(o => ({ cls: 'motorway', pts: o.fromEnd ? [[0, 0], o.tie] : [o.tie, [0, 0]] }))),
    terrainTransport: { version: 1, roads: [], rail: [] } } as unknown as TerrainCity).terrainTransport!.roads.map(r => r.drawTread!);
  expect(drawn.length).toBeGreaterThan(0);
  for (const draw of drawn) {
    const whole = new Builder(), stepped = new Builder();
    const top = draw(whole, 250, () => 20);
    const build = draw.steps!(stepped, 250, () => 20);
    let last = 0, most = 0, r = build.next();
    for (; !r.done; r = build.next()) { most = Math.max(most, stepped.pos.length / 9 - last); last = stepped.pos.length / 9; }
    expect(r.value).toEqual(top);
    expect(stepped.pos).toEqual(whole.pos);
    expect(most).toBeLessThan(whole.pos.length / 9 / 3);
  }
});
