import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { drawHulseyFurniture, hulseyGroundTracks, hulseyStock } from './hulsey-yard';
import { drawHulseyWall } from './hulsey-wall';
import { Builder, segDist, type P2 } from '../vignette/geom';
import { siding, stacks } from './fixtures/hulsey-stock';
import { runSync } from '../core/slice';
import { drawRowRailGround, type RowTrackIndex } from '../square-board/row-rail';
import { FREIGHT_LENGTH, FREIGHT_TRUCK_SPACING, freightGeometry } from '../vignette/freight-stock';

function yardTracks(ground: (x: number, z: number) => number | null, high: boolean,
  bounds?: Parameters<typeof drawRowRailGround>[5]) {
  const tracks: RowTrackIndex = new Map();
  runSync(drawRowRailGround(new Builder(), hulseyGroundTracks('east-s9'), ground, high, tracks, bounds));
  return tracks;
}

it('keeps the four metre Krog trail approach clear of the wall', () => {
  const approach: P2[] = [[2597.48, 116.19], [2619.23, 174.28], [2629.50, 178.81]];
  const wall = new Builder();
  drawHulseyWall(wall, () => 0, false);
  let clearance = Infinity;
  for (let i = 0; i < wall.pos.length; i += 3) {
    const x = wall.pos[i], z = wall.pos[i + 2];
    clearance = Math.min(clearance, segDist(x, z, approach[0], approach[1]),
      segDist(x, z, approach[1], approach[2]));
  }
  expect(clearance).toBeGreaterThan(2);
});

it.each([false, true])('keeps every clipped paint triangle facing the trail (High=%s)', high => {
  const paint = new Builder();
  paint.quad = () => {}; // The shell is built with quads and the paint with triangles.
  drawHulseyWall(paint, () => 0, high);
  let leastArea = Infinity;
  for (let i = 0; i < paint.pos.length; i += 9) {
    const [ax, ay, , bx, by, , cx, cy] = paint.pos.slice(i, i + 9);
    leastArea = Math.min(leastArea, (bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  }
  expect(paint.vertices).toBeGreaterThan(0);
  expect(leastArea).toBeGreaterThan(0);
});

it('preserves the roof height, position and paint of each occupied slot on Low', () => {
  const flat = () => 0;
  const high = hulseyStock(flat, true, yardTracks(flat, true)), low = hulseyStock(flat, false, yardTracks(flat, false));
  const a = high.group.children[1] as InstancedMesh, b = low.group.children[1] as InstancedMesh;
  let box = 0, envelope = 0;
  a.geometry.computeBoundingBox();
  b.geometry.computeBoundingBox();
  const highRoof = new Vector3(0, a.geometry.boundingBox!.max.y, 0);
  const lowRoof = new Vector3(0, b.geometry.boundingBox!.max.y, 0);
  const ma = new Matrix4(), mb = new Matrix4();
  for (const row of stacks) for (const height of row.heights) {
    if (!height) continue;
    box += height;
    a.getMatrixAt(box - 1, ma);
    b.getMatrixAt(envelope, mb);
    expect(highRoof.clone().applyMatrix4(ma).distanceTo(lowRoof.clone().applyMatrix4(mb))).toBeLessThan(.001);
    expect(a.geometry.getAttribute('aLoad').getX(box - 1)).toBe(b.geometry.getAttribute('aLoad').getX(envelope));
    envelope++;
  }
  expect(envelope).toBe(b.count);
  expect(box).toBe(a.count);
  high.dispose();
  low.dispose();
});

it.each([false, true])('covers the occupied siding and all six storage bands (High %s)', high => {
  const flat = () => 0;
  const stock = hulseyStock(flat, high, yardTracks(flat, high));
  const [cars, boxes] = stock.group.children as InstancedMesh[];
  expect(cars.count).toBe(37);
  const loads = cars.geometry.getAttribute('aLoad');
  const paints = Array.from({ length: cars.count }, (_, i) => loads.getY(i));
  expect(new Set(paints)).toEqual(new Set([0, 1, 2]));
  expect(cars.geometry.getAttribute('aSlot').array).toContain(high ? -2 : -1);
  expect(boxes.count).toBe(high ? 329 : 179);
  const m = new Matrix4();
  cars.getMatrixAt(0,m);
  expect(m.elements[12]).toBeCloseTo(2355,-1);
  cars.getMatrixAt(36,m);
  expect(m.elements[12]).toBeCloseTo(3337,-1);
  const b = new Builder();
  drawHulseyFurniture(b, () => 0, high);
  const lab = freightGeometry('autorack', { low: !high });
  const position = cars.geometry.getAttribute('position'), labPosition = lab.getAttribute('position');
  const index = cars.geometry.index;
  expect(index?.count ?? position.count).toBe(labPosition.count);
  for (let i = 0; i < labPosition.count; i++) {
    const vertex = index ? index.getX(i) : i;
    expect(position.getX(vertex)).toBe(labPosition.getX(i));
    expect(position.getY(vertex)).toBe(labPosition.getY(i));
    expect(position.getZ(vertex)).toBe(labPosition.getZ(i));
  }
  const triangles = cars.count * labPosition.count / 3 + boxes.count * boxes.geometry.getAttribute('position').count / 3 + b.vertices / 3;
  expect(triangles).toBe(high ? 52656 : 22293);
  lab.dispose();
  stock.dispose();
});

it.each(['low', 'high'] as const)('seats every parked truck on the S9 spur railhead at %s', quality => {
  const dir = new URL('../../../pipeline/prototypes/square-board/east-s9/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
  const bytes = Uint8Array.from(readFileSync(new URL('ground.i16', dir)));
  const surface = new GroundSurface(new GroundGrid(manifest, bytes.buffer), quality);
  const ground = (x: number, z: number) => surface.sampleScene(x, z);
  const high = quality === 'high';
  const tracks = yardTracks(ground, high, manifest.bounds);
  expect(siding.way).toBe('osm:way:9260640');
  const [spur] = tracks.get(siding.way)!;
  const [other] = tracks.get('osm:way:9260538')!;
  expect(spur.line.pts).not.toEqual(other.line.pts);
  const stock = hulseyStock(ground, high, tracks);
  const cars = stock.group.children[0] as InstancedMesh;
  expect(cars.count).toBe(37);
  cars.geometry.computeBoundingBox();
  expect(cars.geometry.boundingBox!.min.y).toBeCloseTo(0, 4);
  const pitch = (siding.end - siding.start) / siding.count;
  const truck = FREIGHT_TRUCK_SPACING.autorack / 2;
  const halfSpan = truck * (pitch - .3) / FREIGHT_LENGTH.autorack;
  const matrix = new Matrix4();
  let maxPlanError = 0;
  let maxError = 0;
  for (let i = 0; i < cars.count; i++) {
    cars.getMatrixAt(i, matrix);
    for (const end of [-1, 1]) {
      const s = siding.start + (i + .5) * pitch + end * halfSpan;
      const expected = spur.line.at(s);
      const p = new Vector3(0, 0, end * truck).applyMatrix4(matrix);
      maxPlanError = Math.max(maxPlanError, Math.hypot(p.x - expected.x, p.z - expected.z));
      maxError = Math.max(maxError, Math.abs(p.y - spur.railheadAt(s)));
    }
  }
  expect(maxPlanError).toBeLessThan(.001);
  expect(maxError).toBeLessThan(.001);
  stock.dispose();
  surface.geometry.dispose();
});
