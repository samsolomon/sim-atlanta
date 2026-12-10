import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3 } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, cellRandom, compactAttributes, hashStr, Line, type P2 } from '../vignette/geom';
import { FREIGHT_LENGTH, FREIGHT_TRUCK_SPACING, freightGeometry, type FreightUnit } from '../vignette/freight-stock';
import { surfaces } from '../materials';
import type { BuildingFinish } from '../vignette/world';
import { autorackPaint, freightMaterial } from './freight-batches';

type Ground = (x: number, z: number) => number | null;
export type YardTrack = { line: Line; railheadAt: (s: number) => number };
type ParkedCar = Extract<FreightUnit, 'autorack' | 'boxcar' | 'grainHopper' | 'tank' | 'gondolaEmpty' | 'wellA' | 'centerbeamEmpty'> | 'flatcar';
/** Reserved for a future illustrative loading cycle. Static rows register no clock callback. */
export interface YardMotion {
  path: readonly P2[];
  clock: 'scene';
  periodSeconds: number;
}
interface YardPiece {
  tier: 'illustrative';
  motion?: YardMotion;
}
export interface ParkedString extends YardPiece {
  way: string;
  orientation: 'forward' | 'reverse';
  car: ParkedCar;
  count: number;
  start: number;
  end: number;
  wellLoad?: [string | null, string | null];
}
export interface ContainerRow extends YardPiece {
  start: P2;
  end: P2;
  feet: 20 | 40 | 53;
  /** Height at each parking position. Zero leaves the hardstand clear. */
  heights: readonly (0 | 1 | 2 | 3)[];
}

/** A handler can use the same instance matrix and clock hook when its yard is surveyed. */
export interface HandlerPlacement extends YardPiece {
  kind: 'reach-stacker' | 'gantry';
  at: P2;
  bearingDegrees: number;
}

export interface YardFixture {
  strings: ParkedString[];
  stacks: ContainerRow[];
  handlers?: HandlerPlacement[];
  /** Explicit surveyed stops only. A row boundary is not a physical track end. */
  bumpers?: { way: string; chainage: number; orientation: 'forward' | 'reverse' }[];
}

// Static batches use the same vertex inputs and program as City's instanced
// freight. No per-frame poses or simulation slots are allocated.
function stockBatch(g: BufferGeometry, count: number, material: ReturnType<typeof freightMaterial>, kind: 'car' | 'autorack' | 'container' = 'car') {
  const vertices = g.getAttribute('position').count;
  const field = (value: number) => new BufferAttribute(new Float32Array(vertices).fill(value), 1);
  g.setAttribute('stockLight', field(0));
  if (kind !== 'autorack') g.setAttribute('aSlot', field(kind === 'container' ? 1 : 0));
  g.setAttribute('aShade', field(1));
  const loads = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  g.setAttribute('aLoad', loads);
  const mesh = new InstancedMesh(g, material, count);
  mesh.count = 0;
  mesh.receiveShadow = true;
  return { mesh, loads };
}

function carTemplate(spec: ParkedString, high: boolean, length: number, truck: number) {
  if (spec.car === 'autorack' || (high && spec.car !== 'flatcar')) {
    const g = freightGeometry(spec.car, { low: !high, well: spec.wellLoad ?? [null, null] });
    if (spec.car === 'autorack') return high ? g : mergeVertices(compactAttributes(g));
    const pos = g.getAttribute('position'), color = g.getAttribute('color');
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 1.5)
      color.setXYZ(i, color.getX(i) * 1.45, color.getY(i) * .8, color.getZ(i) * .65);
    return high ? g : mergeVertices(compactAttributes(g));
  }
  const b = new Builder();
  const h = spec.car === 'wellA' || spec.car === 'flatcar' ? .55 : 2.7;
  b.box(3.15, h, length - .8, 0, 1.15 + h / 2, 0, '#94938e');
  b.box(2.85, .65, length - 1, 0, .92, 0, '#805842');
  for (const end of [-1, 1]) b.box(2.55, .81, 3, 0, .405, end * truck, '#464849');
  return b.geometry();
}

function parkedCars({ line, railheadAt }: YardTrack, spec: ParkedString, material: ReturnType<typeof freightMaterial>, high: boolean) {
  const unit = spec.car === 'flatcar' ? 'centerbeamEmpty' : spec.car;
  const length = FREIGHT_LENGTH[unit], truck = FREIGHT_TRUCK_SPACING[unit] / 2;
  const cars = stockBatch(carTemplate(spec, high, length, truck), spec.count, material, spec.car === 'autorack' ? 'autorack' : 'car');
  const seed = hashStr(spec.way);
  const pitch = (spec.end - spec.start) / spec.count;
  const halfSpan = truck * (pitch - .3) / length;
  if (spec.start >= 0 && spec.end <= line.length) for (let i = 0; i < spec.count; i++) {
    const s = spec.start + (i + .5) * pitch;
    const a = line.at(s - halfSpan), c = line.at(s + halfSpan);
    const ya = railheadAt(s - halfSpan), yc = railheadAt(s + halfSpan);
    const dx = c.x - a.x, dy = yc - ya, dz = c.z - a.z;
    const m = new Matrix4().makeRotationY(Math.atan2(dx, dz))
      .multiply(new Matrix4().makeRotationX(-Math.atan2(dy, Math.hypot(dx, dz))))
      .multiply(new Matrix4().makeRotationY(spec.orientation === 'reverse' ? Math.PI : 0))
      .scale(new Vector3(1, 1, Math.hypot(dx, dy, dz) / (2 * truck)))
      .setPosition((a.x + c.x) / 2, (ya + yc) / 2, (a.z + c.z) / 2);
    if (spec.car === 'autorack') cars.loads.setY(cars.mesh.count, autorackPaint(seed, i));
    cars.mesh.setMatrixAt(cars.mesh.count++, m);
  }

  return cars.mesh;
}

const yardPaint = ['#887574', '#956f60', '#7b7472', '#87959c', '#788990',
  '#a1a2a0', '#b8b3a6', '#b5b5aa', '#8d9290', '#69786d'];

function stackedContainers(rows: ContainerRow[], material: ReturnType<typeof freightMaterial>, ground: Ground, high: boolean) {
  const box = new Builder();
  // The narrow, recessed lower rail makes the joint visible between touching tiers.
  if (high) box.box(.99, .065, .96, 0, .0325, 0, '#a3a3a3');
  const rail = high ? .065 : 0;
  box.box(1, 1 - rail, 1, 0, (1 + rail) / 2, 0, '#ffffff');
  let count = 0;
  for (const row of rows) {
    for (const tiers of row.heights) count += high ? tiers : Math.min(tiers, 1);
  }
  const boxes = stockBatch(box.geometry(), count, material, 'container');
  const geometry = boxes.mesh.geometry;
  const shade = geometry.getAttribute('aShade'), paint = geometry.getAttribute('color');
  const position = geometry.getAttribute('position');
  for (let v = 0; v < shade.count; v++) {
    const lowerEdge = !high && position.getY(v) < .01;
    shade.setX(v, lowerEdge ? .65 : paint.getX(v));
  }
  for (const row of rows) {
    const axis = new Line([row.start, row.end]), pitch = axis.length / row.heights.length;
    const seed = hashStr(row.start.join(','));
    for (const [slot, tiers] of row.heights.entries()) {
      if (tiers === 0) continue;
      const p = axis.at((slot + .5) * pitch);
      const offset = (cellRandom(seed, slot) - .5) * .65;
      const x = p.x + p.dz * offset, z = p.z - p.dx * offset, y = ground(x, z);
      if (y === null) continue;
      // Low uses the same footprint, roof height and top paint as High.
      for (let j = high ? 0 : tiers - 1; j < tiers; j++) {
        const m = new Matrix4().makeRotationY(Math.atan2(p.dx, p.dz))
          .scale(new Vector3(row.feet * .3048, 2.89 * (high ? 1 : tiers), Math.min(2.44, pitch - .25)))
          .setPosition(x, y + (high ? j * 2.89 : 0), z);
        const k = boxes.mesh.count++;
        boxes.mesh.setMatrixAt(k, m);
        const color = Math.floor(cellRandom(seed, slot * 4 + j) * yardPaint.length);
        boxes.loads.setXYZW(k, color + 1, 0, 1, 1);
      }
    }
  }
  return boxes.mesh;
}

export function parkedYard(fixture: YardFixture, track: (way: string) => YardTrack | undefined, ground: Ground, high: boolean,
  handlerGeometry?: (kind: HandlerPlacement['kind'], high: boolean) => BufferGeometry) {
  const group = new Group(), material = freightMaterial([], yardPaint);
  group.name = 'Illustrative parked yard stock';
  const meshes: InstancedMesh[] = [];
  for (const spec of fixture.strings) {
    const run = track(spec.way);
    if (run) meshes.push(parkedCars(run, spec, material, high));
  }
  if (fixture.stacks.length) meshes.push(stackedContainers(fixture.stacks, material, ground, high));
  if (handlerGeometry && fixture.handlers?.length) {
    for (const kind of ['reach-stacker','gantry'] as const) {
      const placements = fixture.handlers.filter(p => p.kind === kind);
      if (!placements.length) continue;
      const { mesh } = stockBatch(handlerGeometry(kind, high), placements.length, material);
      for (const {at: [x,z], bearingDegrees} of placements) {
        const y = ground(x,z);
        if (y !== null) mesh.setMatrixAt(mesh.count++, new Matrix4().makeRotationY(-bearingDegrees * Math.PI / 180).setPosition(x,y,z));
      }
      meshes.push(mesh);
    }
  }
  for (const mesh of meshes) group.add(mesh);
  return { group, dispose() {
    for (const mesh of meshes) { mesh.dispose(); mesh.geometry.dispose(); }
    material.dispose();
    group.removeFromParent();
  } };
}

// Roofed truck inspection lanes. Posts lie on lane dividers and permit through travel.
export function entranceRoof(b: Builder, at: P2, width: number, depth: number, ground: Ground, high: boolean) {
  const [x,z] = at, y = ground(x,z);
  if (y === null) return;
  const roof = y + 5.8;
  b.box(width, .45, depth, x, roof, z, '#a6b5bc');
  for (const dx of [-width * .38, width * .38]) {
    for (let i = 0; i <= 5; i++) {
      const px = x + dx, pz = z - depth / 2 + i * depth / 5, base = ground(px,pz);
      if (base !== null && base < roof) b.box(.32, roof - base, .32, px, (base + roof)/2, pz, surfaces.precast().colour);
    }
  }
  if (high) for (let i = 1; i < 5; i++)
    b.box(2.9, 2.4, 1.2, x, y + 1.2, z - depth/2 + i * depth/5, '#96988b');
}

export function panelFence(b: Builder, pts: P2[], ground: Ground) {
  const line = new Line(pts);
  for (let s = 0; s < line.length; s += 8) {
    const next = Math.min(s + 8, line.length), p = line.at((s + next) / 2);
    const y = ground(p.x, p.z);
    if (y === null) continue;
    const m = new Matrix4().makeRotationY(Math.atan2(p.dx, p.dz)).setPosition(p.x, y, p.z);
    b.box(.16, 2.2, next - s, 0, 1.05, 0, '#858783', m);
    b.box(.25, 2.35, .22, 0, 1.08, (next - s) / 2, '#616766', m);
  }
}

export const yardBuildings: Record<'office' | 'shed', BuildingFinish> = {
  office: { wall: surfaces.stucco().colour, roof: '#bfc5c3', parapet: .12, windowStyle: 5 },
  shed: { wall: surfaces.precast().colour, roof: '#acb4b2', parapet: .08, windowStyle: 9 },
};

export function lightMast(b: Builder, at: P2, height: number, ground: Ground) {
  const [x,z] = at, y = ground(x,z);
  if (y === null) return;
  b.box(1.2, .5, 1.2, x, y+.24, z, surfaces.precast().colour);
  b.box(.30, height, .30, x, y+height/2, z, '#8c908d');
  for (const side of [-1,1]) {
    b.box(.9, .16, .20, x+side*.43, y+height, z, '#454a49');
    b.box(.68, .42, .50, x+side*.75, y+height-.18, z, '#585e5b');
  }
}

export function yardBumpers(b: Builder, fixture: YardFixture, track: (way: string) => Line | undefined, ground: Ground, high: boolean) {
  for (const stop of fixture.bumpers ?? []) {
    const line = track(stop.way);
    if (!line || stop.chainage < 0 || stop.chainage > line.length) continue;
    const p = line.at(stop.chainage), y = ground(p.x, p.z);
    if (y === null) continue;
    const yaw = Math.atan2(p.dx,p.dz) + (stop.orientation === 'reverse' ? Math.PI : 0);
    const m = new Matrix4().makeRotationY(yaw).setPosition(p.x,y,p.z);
    b.box(2.15, .38, .34, 0, .94, 0, '#8c5945', m);
    for (const side of [-1,1])
      b.box(.22, 1.02, high ? 1.1 : .48, side * .72, .48, .2, '#615b52', m);
  }
}
