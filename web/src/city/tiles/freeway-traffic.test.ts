import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { Frustum, Matrix4, PerspectiveCamera, Vector3, type InstancedMesh, type Material } from 'three';
import { runSync } from '../../core/slice';
import { bounds } from '../../square-board/sections';
import type { TerrainCity } from '../../terrain/transport-data';
import { ConnectorTraffic, CONNECTOR_TRAFFIC_CAP } from '../connector-traffic';
import { connectorTrafficRouteSteps } from '../connector-traffic-routes';
import { edgeFade, type RoadTraffic, type Slot } from '../road-traffic';
import { inside, PAST_LINE_CAP, throughFleet, type Drawn } from './freeway-traffic';
import { westDeckHeight } from '../i85-west';
import { streetBounds } from './street';
import paths from './freeway-paths.json';
import { Line } from '../../vignette/geom';

const on = { viaduct: true, strip: true, west: true, board: true };
// As City does: made before its boards exist, and given their checks later.
const shown: Drawn = { viaduct: () => false, strip: () => false, west: () => false, westBoard: () => false, westHeight: () => null };
const fleet = runSync(throughFleet(shown));
Object.assign(shown, { viaduct: () => on.viaduct, strip: () => on.strip, west: () => on.west, westBoard: () => on.board, westHeight: (x: number, z: number) => westDeckHeight(x, z) ?? -56 });
const hourly = { weekday: Array(24).fill(.05), weekend: Array(24).fill(.05) };
const midnight = Date.UTC(2026, 0, 2, 5);           // Atlanta's, so the clock below is the local hour
const everything = Object.keys(bounds) as (keyof typeof bounds)[];
/** A layer on these boards. Downtown's road is level at the height the viaduct has at x 1800. */
function layer(boards: readonly (keyof typeof bounds)[], on = true, high = -55, profile = hourly) {
  const board = (id: keyof typeof bounds) => ({ city: { bounds: bounds[id], roads: [], buildings: [], rail: [] } as unknown as TerrainCity, roadHeight: () => high });
  const [home, ...neighbors] = boards.map(board);
  return new ConnectorTraffic({ ...home, neighbors, hourly: profile, quality: 'high', ...(on ? { through: fleet } : {}) });
}
type Car = { x: number; y: number; z: number; alpha: number; unclipped: boolean; colour: string; body: string };
type Seen = Map<Slot, Car>;
const inner = (l: RoadTraffic) => l as unknown as { slots: Slot[]; lanes: { course: unknown; slots: Slot[] }[]; visible: unknown[] };
/** Each drawn car by the slot it belongs to: placed alone, its pose is unique. */
function drawn(l: RoadTraffic, clock: number, nearLine = false, seenBy?: [Frustum, Vector3, number]) {
  l.update(clock, 0, seenBy?.[0], seenBy?.[1], seenBy?.[2]);
  const out: Seen = new Map(), cars: Car[] = [];
  for (const mesh of l.group.children as InstancedMesh[]) for (let i = 0; i < mesh.count; i++) {
    const m = mesh.instanceMatrix.array, c = mesh.instanceColor!.array;
    cars.push({ x: m[16*i+12], y: m[16*i+13], z: m[16*i+14], alpha: Math.abs(mesh.geometry.getAttribute('tripOpacity').getX(i)), unclipped: mesh.geometry.getAttribute('tripOpacity').getX(i) < 0,
      colour: [...c.slice(3*i, 3*i+3)].map(v => v.toFixed(3)).join(), body: mesh.name + (mesh.userData.body ?? '') });
  }
  const t = (clock - Date.UTC(2026, 0, 1)) / 1000, close = nearLine ? cars.filter(c => c.z < -6100 && c.x > 1400) : cars;
  for (const slot of fleet.slots) {
    const { line, speedMps } = slot.lane, period = line.length + slot.lane.offstageM!;
    const s = ((t * speedMps + slot.phase) % period + period) % period;
    if (s > line.length) continue;
    const p = line.at(s), car = close.find(c => Math.hypot(c.x - p.x, c.z - p.z) < .05);
    if (car) out.set(slot, car);
  }
  return { seen: out, all: cars };
}
const meets = new Map(fleet.courses.map(c => {
  const out = c.fadeEndM === 0, list = fleet.on([bounds.r16]).spans.get(c)!, past = out ? list.slice(-2) : list.slice(0, 2);
  return [c as unknown, { out, meet: out ? past[0].from : past.at(-1)!.to }];
}));
/** Where a through car is at this moment without any traffic layer: metres past x 1800, outward. */
function past(slot: Slot, clock: number) {
  const { line, speedMps, offstageM } = slot.lane, period = line.length + offstageM!, t = (clock - Date.UTC(2026, 0, 1)) / 1000;
  const s = ((t * speedMps + slot.phase) % period + period) % period;
  const { out, meet } = meets.get(slot.lane)!;
  return { s, out, along: out ? s - meet : meet - s, inside: s > 30 && s < line.length - 30 };
}

it('carries all ten lanes across the line, two of five each way on GA 400 for about the reported share', () => {
  expect(paths.map(p => p.name)).toEqual(['I-85', 'I-85', 'I-85', 'GA 400', 'GA 400', 'I-85', 'I-85', 'I-85', 'GA 400', 'GA 400']);
  for (const out of [true, false]) {
    const flow = { 'I-85': 0, 'GA 400': 0 };
    for (const c of fleet.courses) {
      const road = (out ? c.roads.at(-1)! : c.roads[0]).name as keyof typeof flow | null;
      if ((c.fadeEndM === 0) === out && road) flow[road] += c.dailyFlow;
    }
    expect(flow['GA 400'] / (flow['I-85'] + flow['GA 400'])).toBeGreaterThan(.38);
    expect(flow['GA 400'] / (flow['I-85'] + flow['GA 400'])).toBeLessThan(.44);
    // Both carriageways together carry what is reported for I-85 here.
    expect((flow['I-85'] + flow['GA 400']) * 2 / 204000).toBeCloseTo(1, 1);
  }
  for (const c of fleet.courses) {
    for (let i = 1; i < c.line.pts.length; i++) expect(Math.hypot(c.line.pts[i][0] - c.line.pts[i-1][0], c.line.pts[i][1] - c.line.pts[i-1][1])).toBeGreaterThan(0);
    expect(c.roads).toHaveLength(c.line.pts.length - 1);
    // No kink where the two surveys of the same lane meet.
    const at = meets.get(c)!.meet;
    const a = c.line.at(at - 6), b = c.line.at(at + 6);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(11.99);
  }
});

// The cars repeat after one period, so a whole one in small steps holds for good. The day in large steps adds every hour's demand.
const round = Math.ceil((fleet.courses[0].line.length + fleet.courses[0].offstageM!) / 18);
it.each([['one whole round of the cars, second by second', 12 * 3600, round, 1], ['every hour of a day', 0, 86400, 97]] as const)(
    'loses, doubles and swaps no car at the line in %s', (_, start, seconds, step) => {
  // Demand falls to a sixth at night, and only that decides whether a car is out.
  const profile = Array.from({ length: 24 }, (_, h) => h > 5 && h < 22 ? .05 : .008), l = layer(everything, true, -55, { weekday: profile, weekend: profile });
  let passed = 0, was = new Map<Slot, number>();
  const looks = new Map<Slot, string>();
  try {
    for (let second = start; second < start + seconds; second += step) {
      const clock = midnight + second * 1000, { seen } = drawn(l, clock, true), now = new Map<Slot, number>();
      const places = new Set<string>();
      for (const slot of fleet.slots) {
        const p = past(slot, clock), car = seen.get(slot);
        if (!p.inside || Math.abs(p.along) > 150) continue;
        if (!car && slot.threshold > .15 && step > 1) continue;       // it may be at home at this hour
        expect(car, `car missing ${p.along.toFixed(1)} m past the line at ${second} s`).toBeDefined();
        now.set(slot, p.along);
        places.add(car!.x + ',' + car!.z);
        expect(car!.alpha).toBe(1);
        const look = car!.colour + car!.body, before = was.get(slot);
        expect(looks.get(slot) ?? look).toBe(look);
        looks.set(slot, look);
        if (step === 1 && before !== undefined) expect(p.along - before).toBeCloseTo(p.out ? 18 : -18, 1);
        if (step === 1 && before !== undefined && (before < 0) !== (p.along < 0)) passed++;
      }
      expect(places.size).toBe(now.size);
      was = now;
    }
    if (step === 1) expect(passed).toBe(fleet.slots.length);
  } finally { l.dispose(); }
}, 60_000);

it('draws each car near the line with one body as City looks at it, whatever else is loaded or out', () => {
  // City's own camera: High picks some bodies by the draws the whole layer has to spare in view.
  const camera = new PerspectiveCamera(35, 1.6, 1, 5000), target = new Vector3(1800, -55, -6385);
  const layers = [everything, everything.filter(id => id !== 'r16')].map(boards => layer(boards)), looks = new Map<Slot, string>();
  let compared = 0;
  try {
    for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      camera.position.set(target.x + dx * 345, target.y + 241, target.z + dz * 345);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const view = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (let second = 0; second < round; second += 5) for (const [i, l] of layers.entries()) {
        on.board = i === 0;
        for (const [slot, car] of drawn(l, midnight + 12 * 3600e3 + second * 1000, true, [view, camera.position, 900 / (2 * Math.tan(17.5 * Math.PI / 180))]).seen) {
          // Under 12 pixels long, every SUV may share one SUV body.
          if (Math.hypot(car.x - camera.position.x, car.y - camera.position.y, car.z - camera.position.z) > 480) continue;
          const look = car.colour + car.body;
          expect(looks.get(slot) ?? look).toBe(look);
          looks.set(slot, look);
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(1000);
  } finally { on.board = true; for (const l of layers) l.dispose(); }
}, 60_000);

it('puts the same cars in the same places after any jump of the clock', () => {
  const l = layer(everything), pose = (clock: number) => [...drawn(l, clock).seen].map(([slot, c]) => [fleet.slots.indexOf(slot), c.x, c.z, c.colour, c.body]);
  try {
    const noon = midnight + 12 * 3600e3, first = pose(noon);
    expect(first.length).toBeGreaterThan(40);
    for (const jump of [3600e3, -5 * 86400e3, 90 * 86400e3, 50]) {
      l.update(noon + jump, 0);
      expect(pose(noon)).toEqual(first);
    }
  } finally { l.dispose(); }
});

it('changes no through car as boards load, and never lets the layer outgrow its cap', () => {
  const clock = midnight + 8.2 * 3600e3, full = layer(everything), all = drawn(full, clock);
  full.dispose();
  for (const boards of [['downtown'], ['downtown', 'midtown-south', 'midtown-central'], everything.filter(b => b !== 'east-s1'), everything.filter(b => b !== 'r16'), everything] as (keyof typeof bounds)[][]) {
    on.board = boards.includes('r16');
    const l = layer(boards);
    try {
      const { seen } = drawn(l, clock);
      for (const [slot, car] of seen) {
        const same = all.seen.get(slot)!;
        expect([car.x, car.z, car.colour, car.body]).toEqual([same.x, same.z, same.colour, same.body]);
      }
      let most = 0;
      for (let t = 0; t < 1200; t += 20) { l.update(clock + t * 1000, 0); most = Math.max(most, l.visibleCars); }
      expect(most).toBeLessThanOrEqual(CONNECTOR_TRAFFIC_CAP.high + PAST_LINE_CAP);
    } finally { on.board = true; l.dispose(); }
  }
});

/** Not under the Capitol or another cap, where no car is drawn. */
const open = ({ lane }: Slot, s: number) => [-14, 0, 14].every(d => !lane.roads[Math.min(lane.roads.length - 1, Math.floor(lane.line.vertexAt(s + d)))].tunnel);
it('keeps every through car apart from the others for good, in the rush as well', () => {
  const weekday = Array(24).fill(.05), l = layer(everything, true, -55, { weekday, weekend: weekday });
  const stock = inner(l);
  try {
    // Only these cars, all of them, for a whole period at three hours.
    for (const lane of stock.lanes) if (!fleet.courses.includes(lane.course as never)) lane.slots.length = 0;
    for (const hour of [3, 8, 17]) for (let s = 0; s < 1200; s += 3) {
      const clock = midnight + hour * 3600e3 + s * 1000;
      l.update(clock, 0);
      let due = 0;
      for (const slot of fleet.slots) { const { s: at } = past(slot, clock); if (at > 12 && at < slot.lane.line.length - 40 && open(slot, at)) due++; }
      expect(l.visibleCars, `hour ${hour} + ${s} s`).toBeGreaterThanOrEqual(due);
    }
  } finally { l.dispose(); }
}, 60_000);

it('joins downtown’s deck, the viaduct and the strip without a step in height', () => {
  for (const c of fleet.courses) {
    const all = fleet.on([bounds.r16]).spans.get(c)!, list = c.fadeEndM === 0 ? all.slice(-2) : all.slice(0, 2), from = Math.min(...list.map(s => s.from)), to = Math.max(...list.map(s => s.to));
    for (let s = from; s + 2 <= to; s += 2) expect(Math.abs(c.height(s + 2) - c.height(s))).toBeLessThan(.13);
    // The west deck's own lines stand at -54.95 to -55.11 at x 1800 (i85-west.ts).
    const edge = c.fadeEndM === 0 ? from : to;
    expect(c.height(edge)).toBeGreaterThan(-55.15);
    expect(c.height(edge)).toBeLessThan(-54.9);
  }
});

it('dissolves only where the next stretch is not drawn', () => {
  const c = fleet.courses.find(c => c.fadeEndM === 0)!;
  const spans = (boards: (keyof typeof bounds)[]) => fleet.on(boards.map(b => bounds[b])).spans.get(c)!;
  const viaduct = spans(['r16']).at(-2)!;
  expect(edgeFade(spans(['r16']), viaduct.from - 1, 2.4)).toBe(1);
  on.viaduct = false;
  expect(edgeFade(spans(['r16']), viaduct.from - 11.4, 2.4)).toBeCloseTo(.5);
  expect(edgeFade(spans(['r16']), viaduct.from + 10, 2.4)).toBe(0);
  on.viaduct = true;
  on.strip = false;
  expect(edgeFade(spans(['r16']), viaduct.to - 11.4, 2.4)).toBeCloseTo(.5);
  on.strip = true;
  // With nothing drawn in R16 the car comes up on the viaduct instead.
  on.west = false;
  expect(edgeFade(spans(['downtown']), viaduct.from + 11.4, 2.4)).toBeCloseTo(.5);
  expect(edgeFade(spans(['downtown']), viaduct.from + 40, 2.4)).toBe(1);
  on.west = true;
  // With the viaduct missing the strip's near end fades too, both ways.
  on.viaduct = false;
  for (const c of fleet.courses) {
    const list = fleet.on([bounds.r16]).spans.get(c)!, out = c.fadeEndM === 0, strip = out ? list.at(-1)! : list[0];
    expect(edgeFade(list, out ? strip.from + 11.4 : strip.to - 11.4, 2.4)).toBeCloseTo(.5);
  }
  on.viaduct = true;
  // And it drives off the map at the far edge, where the board clips it.
  expect(edgeFade(spans(['r16']), c.line.length - 3, 2.4)).toBe(1);
  const end = c.line.pts.at(-1)!;
  expect(end[0] > streetBounds.maxX + 8 || end[1] < streetBounds.minZ - 8).toBe(true);
});

it('deals downtown exactly as before without the switch', () => {
  const hash = createHash('sha256');
  for (const boards of [['downtown'], everything.filter(b => b !== 'east-s1'), everything] as (keyof typeof bounds)[][]) {
    const l = layer(boards, false);
    for (const s of inner(l).slots) hash.update([s.kind, s.phase.toFixed(4), s.threshold.toFixed(6), s.color.getHexString(), s.batch, s.look?.paint,
      s.variant?.kind, s.lane.line.pts[0].map(v => v.toFixed(2)), s.lane.line.length.toFixed(2)].join() + ';');
    l.dispose();
  }
  // Taken on main 321d3b964, before the through cars. Only a wanted change to downtown's own deal may change it.
  expect(hash.digest('hex')).toBe('070fbb31add5e4fe1b95ffc65e85b2d28db907178d51fcc74df5840abfcba3c3');
});

it.each(['was never loaded', 'unloads before the layer is dealt again'])('crosses onto R16’s far deck when that row %s, with no step, fade or clipping at the line', how => {
  const l = layer(how === 'was never loaded' ? everything.filter(b => b !== 'r16') : everything);
  l.update(midnight, 0);
  on.board = false;
  let passed = 0;
  const was = new Map<Slot, { along: number; y: number }>();
  try {
    for (let second = 0; second < round; second++) {
      const clock = midnight + 12 * 3600e3 + second * 1000, { seen } = drawn(l, clock, true);
      for (const slot of fleet.slots) {
        const p = past(slot, clock);
        if (!p.inside || Math.abs(p.along) > 60) { was.delete(slot); continue; }
        const car = seen.get(slot), before = was.get(slot);
        expect(car, `car missing ${p.along.toFixed(1)} m past the line`).toBeDefined();
        expect(car!.alpha).toBe(1);
        // The layer's own clipping planes stop at the boards it was built with.
        expect(car!.unclipped).toBe(car!.x < 1800);
        if (before) {
          expect(Math.abs(car!.y - before.y)).toBeLessThan(.3);          // 18 m of road at most 1.7 %
          if ((before.along < 0) !== (p.along < 0)) passed++;
        }
        was.set(slot, { along: p.along, y: car!.y });
      }
    }
    expect(passed).toBe(fleet.slots.length);
    for (const c of fleet.courses) {
      const { out, meet } = meets.get(c)!, sign = out ? -1 : 1, west = c.line.at(meet + sign * .05);
      expect(Math.abs(westDeckHeight(west.x, west.z)! - c.height(meet))).toBeLessThan(.08);
      // On the drawn deck the whole way to its landing.
      for (let d = 1; d < 250; d += 5) { const p = c.line.at(meet + sign * d); expect(westDeckHeight(p.x, p.z), `${p.x} ${p.z}`).not.toBeNull(); }
    }
  } finally { on.board = true; l.dispose(); }
});

/** The roads as people see them: which one a car downtown is on, or null past the line and on R16's far form. */
function road(x: number, z: number, r16: boolean) {
  if (x > 1800 && z < -6340 || !r16 && z < -5700) return null;
  if (x > 300 && z < -4400) return 'I-85';
  if (x < 120 && z < -4250) return 'I-75';
  return z > 880 && (x > 420 || x < -180) ? 'I-20' : 'Connector';
}
const sets = { all: everything, 'all but R16': everything.filter(b => b !== 'r16'), 'downtown only': ['downtown'], 'downtown and Midtown': ['downtown', 'midtown-south', 'midtown-central'] } as Record<string, (keyof typeof bounds)[]>;
it.each(Object.keys(sets))('keeps downtown’s count on every road, by day and by night, with %s loaded', name => {
  // Atlanta's own weekday, as the release has it.
  const weekday = [.0185, .0121, .0092, .0100, .0165, .0351, .0554, .0577, .0532, .0532, .0552, .0554, .0552, .0549, .0534, .0494, .0468, .0456, .0500, .0527, .0489, .0434, .0384, .0297], profile = { weekday, weekend: weekday }, r16 = sets[name].includes('r16');
  on.board = r16;
  const layers = [layer(sets[name], false, -55, profile), layer(sets[name], true, -55, profile)];
  try {
    for (const hour of [7, 3]) {
      let peak = 0;
      const mean = layers.map(l => {
        const n: Record<string, number> = { 'I-85': 0, 'I-75': 0, 'I-20': 0, Connector: 0 };
        let steps = 0;
        for (let s = 0; s < 3500; s += 17, steps++) {
          const { all } = drawn(l, midnight + hour * 3600e3 + s * 1000, true);
          let past = 0;
          for (const c of all) { const at = road(c.x, c.z, r16); if (at) n[at]++; else if (c.x > 1800) past++; }
          peak = Math.max(peak, all.length);
          expect(past).toBeLessThanOrEqual(PAST_LINE_CAP);
          expect(all.length).toBeLessThanOrEqual(CONNECTOR_TRAFFIC_CAP.high + PAST_LINE_CAP);
        }
        for (const k in n) n[k] = +(n[k] / steps).toFixed(1);
        return n;
      });
      if (process.env.CARS) console.log('ROW', name, hour, JSON.stringify(mean), 'most', peak, 'slots', layers.map(l => inner(l).slots.length).join());
      for (const k in mean[0]) expect(Math.abs(mean[1][k] - mean[0][k]), `${k} at ${hour}:00: ${mean[0][k]} on main, ${mean[1][k]} here`).toBeLessThanOrEqual(2);
    }
  } finally { on.board = true; for (const l of layers) l.dispose(); }
}, 30_000);

/** Metres between two cars' outlines on the ground, 0 if they touch. */
function gap(a: number[][], b: number[][]) {
  let least = Infinity;
  for (const [p, q] of [[a, b], [b, a]]) {
    // Inside the other, or the nearest edge.
    for (const [x, z] of p) {
      let within = true;
      for (let i = 0; i < 4; i++) {
        const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4], dx = bx - ax, dz = bz - az;
        if (dx * (z - az) - dz * (x - ax) < 0) within = false;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        least = Math.min(least, Math.hypot(ax + t * dx - x, az + t * dz - z));
      }
      if (within) return 0;
    }
  }
  return least;
}
it.each([['split', 2604, -6888], ['merge', 2702, -7170]] as const)('keeps every two cars apart within 150 m of the GA 400 %s, all day', (name, cx, cz) => {
  const P = fleet.courses[0].line.length + fleet.courses[0].offstageM!;
  let least = Infinity, when = 0, pairs = 0;
  // No clock but the cars' own matters here, and they repeat after one round. A day in steps runs every phase of it.
  const check = (second: number) => {
    const near: number[][][] = [];
    for (const slot of fleet.slots) {
      const s = ((second * 18 + slot.phase) % P + P) % P, { line } = slot.lane;
      if (s > line.length) continue;
      const c = line.at(s);
      if (Math.hypot(c.x - cx, c.z - cz) > 150) continue;
      // Mirrors and all: 2.3 m for a car, 2.7 m for a truck.
      const h = (slot.length ?? { sedan: 4.8, hatch: 4.4, suv: 5, van: 6, pickup: 5.9, box: 8, semi: 21 }[slot.kind]) / 2, w = ['box', 'semi'].includes(slot.kind) ? 1.35 : 1.15;
      const f = line.at(Math.min(line.length, s + h)), r = line.at(Math.max(0, s - h)), n = Math.hypot(f.x - r.x, f.z - r.z), ux = (f.x - r.x) / n, uz = (f.z - r.z) / n;
      near.push([[h, -w], [h, w], [-h, w], [-h, -w]].map(([a, b]) => [c.x + a * ux - b * uz, c.z + a * uz + b * ux]));
    }
    for (let i = 1; i < near.length; i++) for (let j = 0; j < i; j++) { const g = gap(near[i], near[j]); pairs++; if (g < least) { least = g; when = second; } }
  };
  for (let t = 0; t < P / 18; t += .1) check(t);
  for (let t = 0; t < 86400; t += 7) check(t);
  if (process.env.CARS) console.log('GAP', name, least.toFixed(2), 'm at', when.toFixed(1), 's, pairs', pairs);
  expect(pairs).toBeGreaterThan(1000);
  expect(least).toBeGreaterThan(.5);
});

it('knows its own lanes where a board edge cuts them short, and leaves downtown’s its own', () => {
  const lanes = (ids: readonly (keyof typeof bounds)[]) => runSync(connectorTrafficRouteSteps({ bounds: bounds[ids[0]] } as TerrainCity, ids.slice(1).map(id => ({ bounds: bounds[id] }) as TerrainCity)));
  const own = (ids: readonly (keyof typeof bounds)[]) => lanes(ids).filter(lane => fleet.owns(lane));
  expect(own(everything)).toHaveLength(fleet.courses.length);
  // Without R16 each lane is two: ten short ones past x 1800, and all the rest from R16's south edge down.
  const cut = own(everything.filter(id => id !== 'r16')), ends = cut.map(({ line: { pts } }) => [pts[0], pts[pts.length - 1]]);
  expect(ends.filter(e => e.some(p => Math.abs(p[1] + 6500) < .1))).toHaveLength(10);
  expect(ends.filter(e => e.some(p => Math.abs(p[1] + 5700) < .1))).toHaveLength(fleet.courses.length);
  // Downtown alone, the layer deals the Connector many more cars than these, so its lanes stay its own.
  const connector = lanes(['downtown']).filter(({ roads, line }) => roads.every(r => r.name === 'Downtown Connector') && line.length > 600);
  expect(connector.length).toBeGreaterThan(10);
  for (const lane of connector) expect(fleet.owns(lane)).toBe(false);
});

it('deals no ordinary car onto a lane of its own, whatever is loaded', () => {
  for (const ids of [everything, everything.filter(id => id !== 'r16'), ['downtown'] as const]) {
    on.board = (ids as readonly string[]).includes('r16');
    const l = layer(ids);
    try {
      for (const slot of inner(l).slots) if (!fleet.slots.includes(slot)) expect(fleet.owns(slot.lane as never)).toBe(false);
    } finally { on.board = true; l.dispose(); }
  }
});

it('lets only cars on the strip skip the layer’s clip planes, not those on I-20 further east', () => {
  vi.stubGlobal('__CITY_STRIP__', true);
  const l = layer(everything);
  try {
    const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '' };
    (l.group.children[0] as InstancedMesh<never, Material>).material.onBeforeCompile(shader as never, null as never);
    // The shader's own three lines, run here.
    const lines = shader.vertexShader.match(/vHostCar = step[^]*?vHostCar = -1\.0;/)![0].replace(/instanceMatrix\[3\]\./g, '');
    const host = new Function('x', 'z', 'tripOpacity', 'uStreetEdge', `const step = (e, v) => v < e ? 0 : 1; let vHostCar; ${lines} return vHostCar;`);
    const at = (x: number, z: number, opacity = 1) => host(x, z, opacity, shader.uniforms.uStreetEdge.value);
    expect(at(2200, 1000)).toBe(1);                       // I-20, on a board that comes and goes
    expect(at(3400, 1064)).toBe(1);
    expect(at(1700, -6350)).toBe(1);
    expect(at(1900, -6420)).toBe(0);                      // past the line, on the strip
    expect(at(2600, -6890)).toBe(0);
    expect(at(1700, -6350, -1)).toBe(-1);                 // on R16's far deck
  } finally { l.dispose(); vi.unstubAllGlobals(); }
});

it('splits a line at the boards it crosses', () => {
  const line = new Line([[0, 0], [100, 0], [100, 50]]), box = (minX: number, maxX: number) => ({ minX, maxX, minZ: -10, maxZ: 20 });
  expect(inside(line, 0, line.length, [box(0, 40), box(40, 60), box(90, 110)])).toEqual([{ from: 0, to: 60 }, { from: 90, to: 120 }]);
  expect(inside(line, 30, 95, [box(0, 40), box(90, 110)])).toEqual([{ from: 30, to: 40 }, { from: 90, to: 95 }]);
});
