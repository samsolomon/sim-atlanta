import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import type { RowRailRun } from '../model/types';
import { groundTrack, TRACK_BED_WIDTH } from '../terrain/track-bed';
import { Builder, type P2 } from '../vignette/geom';
import { createEastFar, farRow } from './east-far';
import { encodeEastFar } from './east-far-data';
import { handoffPieces } from './east-far-rail';
import { hulseyTrackJoins } from './hulsey-track-joins';
import { hulseyGroundTracks } from './hulsey-yard';
import type { PlaceholderAreaData } from './placeholder-data';

vi.mock('../terrain/ground-map', () => ({ groundMap: () => new THREE.CanvasTexture({ getContext: () => ctx } as unknown as HTMLCanvasElement) }));
const ctx = { fillStyle: '', save() {}, restore() {}, clip() {}, rect() {}, setTransform() {}, beginPath() {}, moveTo() {},
  lineTo() {}, closePath() {}, arc() {}, fill() {}, fillRect() {}, drawImage() {}, clearRect() {} };

const bounds = {
  'east-s9': { minX: 1800, maxX: 3500, minZ: -520, maxZ: 280 },
  'east-s10': { minX: 1800, maxX: 3500, minZ: 280, maxZ: 1100 },
};
type Row = keyof typeof bounds;
type City = NonNullable<Parameters<typeof farRow>[4]>['city'];
const GROUND = -10.2;
function flat(row: Row): PlaceholderAreaData {
  const b = bounds[row], step = 40, cols = Math.ceil((b.maxX - b.minX) / step) + 1, rows = Math.ceil((b.maxZ - b.minZ) / step) + 1;
  return {
    area: { id: row, ox: b.minX, oz: b.minZ, bounds: b, bottomY: -30, ground: { step, cols, rows }, buildings: 0, ringVerts: 0, roofTris: 0 },
    ground: new Int16Array(cols * rows).fill(GROUND * 10), ringN: new Uint8Array(), y: new Int16Array(), xz: new Int16Array(), roof: new Uint8Array(),
  };
}
const runs = (row: Row): RowRailRun[] => hulseyGroundTracks(row).map(run => ({ ...run, kind: 'ground', mode: 'freight', cls: 'standard_gauge' }));
const vertices = (position: ArrayLike<number>) => Array.from({ length: position.length / 3 }, (_, i) =>
  [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);

it.each(['east-s9', 'east-s10'] as const)('ends every crossing track of %s square, on one line across the corridor', row => {
  const { pieces } = handoffPieces(row, runs(row))!;
  expect(pieces).toHaveLength(5);
  const city = { bounds: bounds[row], roads: [] } as unknown as City;
  const { handoff } = farRow(flat(row), new Uint8Array(), bounds[row], 323.8, { city, runs: runs(row), zero: 323.8, high: true });
  const drawn = vertices(handoff!.geometry.getAttribute('position').array);
  // The corridor runs east-north-east: about 20° off the row line.
  const heading = row === 'east-s9' ? [.938, -.346] : [-.938, .346];
  const station = ([x, z]: number[]) => x * heading[0] + z * heading[1];
  const seam: number[] = [], tips: number[] = [];
  for (const { id, pts } of pieces) {
    const outward = pts[0][1] === 280 ? pts : [...pts].reverse();
    seam.push(station(outward[0]));
    const full = runs(row).find(run => run.id === id)!.pts, tip = outward.at(-1)!;
    // A way that ends first hands over to the next mapped way.
    if (full.some(p => p[0] === tip[0] && p[1] === tip[1])) continue;
    tips.push(station(tip));
    const before = outward.at(-2)!, length = Math.hypot(tip[0] - before[0], tip[1] - before[1]);
    for (const side of [-TRACK_BED_WIDTH / 2, TRACK_BED_WIDTH / 2]) {
      const corner: P2 = [tip[0] - (tip[1] - before[1]) / length * side, tip[1] + (tip[0] - before[0]) / length * side];
      // The shoulder's toe sits straight across from the track's end, not along the row line.
      expect(drawn.some(([x, , z]) => Math.hypot(x - corner[0], z - corner[1]) < .01), id).toBe(true);
    }
  }
  expect(tips.length).toBeGreaterThanOrEqual(3);
  expect(Math.max(...tips) - Math.min(...tips)).toBeLessThan(.5);
  expect(Math.min(...tips)).toBeGreaterThan(Math.max(...seam) + 23);

  // A piece shorter than the section's own slant folds back on itself and shows its underside.
  const index = handoff!.geometry.index!;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => drawn[index.getX(i + k)]);
    const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    expect(normal[1] / Math.hypot(...normal)).toBeGreaterThan(-.5);
  }

  // Both MARTA decks get rails to their own square line, high above the freight.
  const rails = drawn.filter(p => p[1] > GROUND + 5);
  expect(rails.length).toBeGreaterThanOrEqual(16);
  expect(Math.max(...rails.map(([x, , z]) => station([x, z])))).toBeGreaterThan(station([row === 'east-s9' ? 1906.07 : 1892.99, 280]) + 20);

  // The near end is the built neighbour's own section, so the two meet with no gap or overlap.
  const next = row === 'east-s9' ? 'east-s10' : 'east-s9', ground = () => GROUND;
  const built = new Builder();
  for (const run of hulseyGroundTracks(next)) {
    if (!pieces.some(piece => piece.id === run.id)) continue;
    groundTrack(run.pts, ground, true, undefined, hulseyTrackJoins(next, run, ground))!.draw(built);
  }
  const onSeam = (points: number[][]) => points.filter(p => Math.abs(p[2] - 280) < 1e-3 && p[1] > GROUND && p[1] < GROUND + 5);
  const theirs = onSeam(vertices(built.pos)), ours = onSeam(drawn);
  const covered = (from: number[][], by: number[][]) =>
    from.every(p => by.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .01));
  expect(theirs.length).toBeGreaterThanOrEqual(20);
  expect(covered(theirs, ours) && covered(ours, theirs)).toBe(true);
});

it.each(['east-s9', 'east-s10'] as const)('keeps the %s hand-off level where the far ground drops away from the seam', row => {
  const data = flat(row), { cols, rows } = data.area.ground, seamRow = row === 'east-s9' ? rows - 1 : 0;
  for (let r = 0; r < rows; r++) if (r !== seamRow) data.ground.fill(-150, r * cols, (r + 1) * cols);
  const city = { bounds: bounds[row], roads: [] } as unknown as City;
  const { handoff } = farRow(data, new Uint8Array(), bounds[row], 323.8, { city, runs: runs(row), zero: 323.8, high: false });
  const heights = vertices(handoff!.geometry.getAttribute('position').array).map(p => p[1]);
  // Ties, rails and tread all stay within a hand's breadth of the shared section.
  expect(Math.min(...heights)).toBeGreaterThan(GROUND - .1);
  expect(Math.max(...heights.filter(y => y < GROUND + 5))).toBeLessThan(GROUND + .5);
});

it('draws the hand-off only beside a built neighbour, so two built or two far rows never double it', async () => {
  const mounted = new Set<string>(['east-s10']);
  const row = (url: string): Row => url.includes('east-s10') ? 'east-s10' : 'east-s9';
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => url.endsWith('.bin.gz')
    ? new Response(encodeEastFar(flat(row(url)), new Uint8Array()).buffer as ArrayBuffer)
    : Response.json({ bounds: bounds[row(url)], roads: [], terrainTransport: { rail: runs(row(url)) } }));
  const far = createEastFar({ dataRoot: '/data', quality: 'low', sceneZeroM: 323.8,
    strip: { minX: 1800, maxX: 3500, minZ: -520, maxZ: 1100 },
    view: () => ({ orbitM: 600, built: [...mounted], blocked: false, busy: false, visible: ['east-s9', 'east-s10'] }),
    mounted: id => mounted.has(id), white() {} });
  try {
    far.tick(0);
    await vi.waitFor(() => expect(far.rows).toHaveLength(1));
    far.tick(250);
    await vi.waitFor(() => expect(far.rows).toHaveLength(2));
    const masses = () => (far.group.children[1] as THREE.Mesh).geometry.index!.count;
    far.tick(500);
    const beside = masses();
    mounted.delete('east-s10');
    far.tick(501);
    const bothFar = masses();
    mounted.add('east-s10');
    far.tick(502);
    expect(masses()).toBe(beside);
    // The far form takes over before the row unloads: the hand-off leaves in that same rebuild.
    far.cover('east-s10');
    expect(masses()).toBe(bothFar);
    far.uncover('east-s10');
    expect(masses()).toBe(beside);
    const own = (id: Row) => farRow(flat(id), new Uint8Array(), bounds[id], 323.8,
      { city: { bounds: bounds[id], roads: [] } as unknown as City, runs: runs(id), zero: 323.8 }).masses.index!.count;
    expect(bothFar).toBe(own('east-s9') + own('east-s10'));
    expect(beside).toBeGreaterThan(own('east-s9'));
    mounted.add('east-s9');
    far.tick(503);
    expect((far.group.children[1] as THREE.Mesh).visible).toBe(false);
  } finally {
    far.dispose();
    vi.unstubAllGlobals();
  }
});
