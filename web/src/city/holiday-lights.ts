/**
 * Christmas lights and yard decorations. Invented scenery (illustrative): which houses
 * and what stands in their yards is seeded from the building id, not observed.
 *
 * Strings, yard items and yard conifer lights go into each near house tile's own draw, so they add
 * no draw call and no shader program, and are built and freed with the tile (city/house-lod.ts).
 * Far-house points share their wall draw and switch with the same season window.
 */
import * as THREE from 'three';
import { seasonChoice, treeKind } from '../landscape/season';
import { Builder, compactAttributes, hashStr, pointInRing, rng, segDist, type P2 } from '../vignette/geom';
import { farHolidayLights } from '../materials/facade';
import { roadWidth } from '../terrain/transport-data';
import type { BuildingFinish, VBuilding, VRoad, World } from '../vignette/world';
import { frontFrame, inset, type Plan } from './residential';

type V3 = number[];

/** Whether the lights are up, and how often that has changed: HouseTile rebuilds near houses built
 * before the last change, so a build that ran across two flips is never kept half decorated. */
export const holiday = { on: false, epoch: 0 };
export function showHoliday(on: boolean) {
  if (on === holiday.on) return;
  holiday.on = on;
  farHolidayLights.value = Number(on);
  holiday.epoch++;
}
/** 27 November to 31 December, by the clock's Atlanta date. All Christmas decor comes down as the
 * new year starts (Sam, 2026-12-24). Garden Lights shares this window. */
export const inHolidayWindow = ({ month, day }: { month: number; day: number }) =>
  (month === 11 && day >= 27) || month === 12;
/** Auto follows the date; a picked Winter does too; picking another season turns the lights off. */
export function setHoliday(date: { month: number; day: number }) {
  const pick = seasonChoice.value;
  showHoliday((pick === null || pick === 'winter') && inHolidayWindow(date));
}

export const WARM = '#ffc56e';
/** Metres between C9 bulbs and between icicle drops. */
export const BULB_GAP = 1.2, DRIP_GAP = .6;
/** Shares of all houses. */
export const LIT = .35, DEER = .1, SNOWMAN = .05, YARD_TREE = .1;
const FAR_LIT = .65;
/** Oakland Cemetery, never decorated. */
export const inOakland = (x: number, z: number) => x >= 1525 && x <= 2165 && z >= 384 && z <= 790;
/** Nothing stands within this of the Eastside Trail's centre line. */
const TRAIL_CLEAR_M = 14.5;

const unit = (s: string) => rng(hashStr(s))();
const mix = (a: V3, b: V3, t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const two = (b: Builder, q: V3[], color: string) => { b.quad(q[0], q[1], q[2], q[3], color); b.quad(q[3], q[2], q[1], q[0], color); };

/** A diamond facing `out` and up (2 triangles). */
function diamond(b: Builder, [x, y, z]: V3, out: P2, color: string, s: number) {
  const e: V3 = [-out[1] * s, 0, out[0] * s], up: V3 = [-out[0] * s * .7, s * .7, -out[1] * s * .7];
  b.quad([x - e[0], y, z - e[2]], [x - up[0], y - up[1], z - up[2]], [x + e[0], y, z + e[2]], [x + up[0], y + up[1], z + up[2]], color);
}

/** One triangle facing `out` and up: half a diamond's vertices, for boards short of memory. */
function chip(b: Builder, [x, y, z]: V3, out: P2, color: string, s: number) {
  const e: V3 = [-out[1] * s * 1.3, 0, out[0] * s * 1.3], up: V3 = [-out[0] * s, s, -out[1] * s];
  b.tri([x - e[0], y, z - e[2]], [x + e[0], y, z + e[2]], [x + up[0], y + up[1], z + up[2]], color);
}

/** The roof's eave lines and gable rakes, as roofFor draws them, pushed 6 cm proud. */
function roofLines(p: Plan, outer: P2[], eave: number) {
  const ov = p.overhang, low = eave - ov * p.rise / p.half - .1, ring = inset(outer, -ov - .06);
  const reach = p.shape === 'gabled' ? p.long + ov + .01 : 0;
  const ridge = (x: number, z: number): V3 => {
    const t = Math.max(-reach, Math.min(reach, (x - p.centre[0]) * p.u[0] + (z - p.centre[1]) * p.u[1]));
    return [p.centre[0] + p.u[0] * t, eave + p.rise - .1, p.centre[1] + p.u[1] * t];
  };
  const lines: { a: V3; d: V3; rake: boolean }[] = [];
  ring.forEach((a, i) => {
    const d = ring[(i + 1) % ring.length], A = [a[0], low, a[1]], D = [d[0], low, d[1]];
    const end = !p.concave && p.shape === 'gabled' && dist(ridge(...a), ridge(...d)) < 1e-3;
    if (end) { const top = ridge(...a); lines.push({ a: A, d: top, rake: true }, { a: D, d: top, rake: true }); }
    else lines.push({ a: A, d: D, rake: false });
  });
  return lines;
}

/** Seven houses in ten take C9 bulbs, three take icicles. `thin`: one-triangle bulbs and half the drops. */
export function roofLights(p: Plan, b: Builder, outer: P2[], eave: number, thin = false, sparse = false) {
  const gap = thin ? DRIP_GAP * 2 : DRIP_GAP, bulb = thin ? chip : diamond;
  const stride = sparse ? 2 : 1;
  const icicle = unit(p.id + '/xmas-mix') >= .7, r = rng(hashStr(p.id + '/xmas-roof'));
  for (const { a, d, rake } of roofLines(p, outer, eave)) {
    const len = dist(a, d);
    if (!icicle) {
      const n = Math.max(1, Math.round(len / BULB_GAP)), m = [(a[0] + d[0]) / 2 - p.centre[0], (a[2] + d[2]) / 2 - p.centre[1]], l = Math.hypot(m[0], m[1]) || 1;
      for (let i = 0; i <= n; i++) if (i % stride === 0 || i === n) bulb(b, mix(a, d, i / n), [m[0] / l, m[1] / l], WARM, .17);
      continue;
    }
    b.quad([a[0], a[1] - .045, a[2]], [d[0], d[1] - .045, d[2]], [d[0], d[1] + .045, d[2]], [a[0], a[1] + .045, a[2]], WARM);
    if (rake) continue;
    for (let i = 0, n = Math.floor(len / gap); i < n; i++) {
      const top = mix(a, d, (i + .5) / n), drop = .2 + r() * .55, t: V3 = [(d[0] - a[0]) / len * .05, 0, (d[2] - a[2]) / len * .05];
      if (i % stride) continue;
      b.quad([top[0] - t[0], top[1] - drop, top[2] - t[2]], [top[0] + t[0], top[1] - drop, top[2] + t[2]], [top[0] + t[0], top[1], top[2] + t[2]], [top[0] - t[0], top[1], top[2] - t[2]], WARM);
    }
  }
}

// ---- where things may stand -----------------------------------------------------------------------

type Tree = World['trees'][number];
export interface HolidaySite {
  buildings: VBuilding[];
  roads: VRoad[];
  /** The board's drawn trees (read once, the first time the lights are built). */
  trees: () => readonly Tree[];
  ground: (x: number, z: number) => number | null;
  /** Low uses thinned roof strings and single-triangle fir bulbs. */
  thin?: boolean;
}

const WALKWAYS = new Set(['footway', 'path', 'steps', 'cycleway', 'service']);
const CELL = 24;
class Grid<T> {
  private readonly cells = new Map<string, T[]>();
  add(x0: number, z0: number, x1: number, z1: number, item: T) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const key = `${i},${j}`, list = this.cells.get(key);
      if (list) list.push(item); else this.cells.set(key, [item]);
    }
  }
  /** Items in the cells a circle touches (an item may come up twice). */
  *near(x: number, z: number, r: number) {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      yield* this.cells.get(`${i},${j}`) ?? [];
  }
}

/** Streets, walks, the trail, footprints and trunks of one board. */
export function obstacles(site: Pick<HolidaySite, 'buildings' | 'roads' | 'trees'>) {
  const lines = new Grid<{ a: P2; b: P2; keep: number; street: boolean; trail: boolean }>();
  for (const road of site.roads) {
    if (road.tunnel) continue;
    const walk = WALKWAYS.has(road.cls), trail = road.cls === 'cycleway' && /eastside trail/i.test(road.name ?? '');
    // Clear ground beyond the centre line: the trail strip, a walk's width, or a street and its sidewalk.
    const keep = trail ? TRAIL_CLEAR_M : walk ? roadWidth(road) / 2 + .3 : roadWidth(road) / 2 + 1.5;
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1], b = road.pts[i];
      lines.add(Math.min(a[0], b[0]) - keep, Math.min(a[1], b[1]) - keep, Math.max(a[0], b[0]) + keep, Math.max(a[1], b[1]) + keep,
        { a, b, keep, street: !walk, trail });
    }
  }
  const walls = new Grid<P2[]>();
  for (const b of site.buildings) {
    const ring = b.rings[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    walls.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), ring);
  }
  const trunks = new Grid<Tree>();
  let reach = 1;
  for (const t of site.trees()) { trunks.add(t.x, t.z, t.x, t.z, t); reach = Math.max(reach, 1.5 * t.s); }
  return {
    /** Whether a circle of radius `r` is clear of everything. */
    clear(x: number, z: number, r: number) {
      if (inOakland(x, z)) return false;
      for (const l of lines.near(x, z, r)) if (segDist(x, z, l.a, l.b) < l.keep + r) return false;
      for (const ring of walls.near(x, z, r)) {
        if (pointInRing(x, z, ring)) return false;
        for (let i = 0; i < ring.length; i++) if (segDist(x, z, ring[i], ring[(i + 1) % ring.length]) < r) return false;
      }
      // The trunk and the near part of the crown.
      for (const t of trunks.near(x, z, r + reach)) if (Math.hypot(x - t.x, z - t.z) < r + Math.max(1, 1.5 * t.s)) return false;
      return true;
    },
    /** A standing pine may be next to the trail. Keep its widest coil and bulb tips clear. */
    spiralClear(t: Pick<Tree, 'x' | 'z' | 's'>) {
      const r = 1.55 * t.s + .14 + .15;
      for (const l of lines.near(t.x, t.z, r)) if (l.trail && segDist(t.x, t.z, l.a, l.b) < l.keep + r) return false;
      return true;
    },
    /** Metres from a street's kerb (walks excluded), up to the cell size. */
    fromStreet(x: number, z: number) {
      let best = CELL;
      for (const l of lines.near(x, z, CELL)) if (l.street) best = Math.min(best, segDist(x, z, l.a, l.b) - l.keep + 1.5);
      return best;
    },
  };
}
type Obstacles = ReturnType<typeof obstacles>;

// ---- yard items -----------------------------------------------------------------------------------

/** A box from the front frame's axes (e along the front, n out from it) at yard position `o`. */
function localBox(b: Builder, o: V3, e: P2, n: P2, s: number, f: number, y: number, ws: number, h: number, wf: number, color: string) {
  const c = [o[0] + e[0] * s + n[0] * f, o[1] + y, o[2] + e[1] * s + n[1] * f];
  // Builder.box applies the matrix after its own translation, so the position goes in the matrix.
  b.box(ws, h, wf, 0, 0, 0, color, new THREE.Matrix4().makeRotationY(Math.atan2(-e[1], e[0])).setPosition(c[0], c[1], c[2]));
}

/** One deer: a body box and flat two-sided legs, neck, head and antlers. */
function deer(lit: Builder, o: V3, e: P2, n: P2, h: number, ground: HolidaySite['ground'], thin = false) {
  const P = (x: number, y: number): V3 => [o[0] + e[0] * x * h, o[1] + y * h, o[2] + e[1] * x * h];
  const face = (q: V3[]) => thin ? lit.quad(q[0], q[1], q[2], q[3], WARM) : two(lit, q, WARM);
  if (thin) face([P(-.5, .68), P(.5, .68), P(.5, 1.04), P(-.5, 1.04)]);
  else localBox(lit, o, e, n, 0, 0, .85 * h, 1.0 * h, .38 * h, .36 * h, WARM);
  // Each pair of legs stands on the ground under it, so a deer on a slope neither floats nor sinks.
  for (const x of [-.4, .4]) {
    const [fx, , fz] = P(x, 0), y0 = Math.min(.6, ((ground(fx, fz) ?? o[1]) - o[1]) / h);
    face([P(x - .08, y0), P(x + .08, y0), P(x + .08, thin ? .68 : .7), P(x - .08, thin ? .68 : .7)]);
  }
  face([P(.34, .95), P(.54, .95), P(.72, 1.5), P(.54, 1.5)]);
  face([P(.52, 1.42), P(.9, 1.36), P(.9, 1.56), P(.52, 1.66)]);
  for (const dx of [-.22, .2]) {
    lit.tri(P(.6, 1.62), P(.68, 1.62), P(.62 + dx, 2.15), WARM);
    if (!thin) lit.tri(P(.68, 1.62), P(.6, 1.62), P(.62 + dx, 2.15), WARM);
  }
}

function snowman(lit: Builder, solid: Builder, o: V3, e: P2, n: P2) {
  for (const [y, rad] of [[.65, .75], [1.6, .55], [2.3, .36]]) {
    const g = new THREE.IcosahedronGeometry(rad, 0).translate(o[0], o[1] + y, o[2]);
    lit.addGeometry(g, '#9aa6b4'); g.dispose();
  }
  localBox(solid, o, e, n, 0, 0, 2.68, .7, .08, .7, '#1c1d20'); localBox(solid, o, e, n, 0, 0, 2.95, .44, .45, .44, '#1c1d20');
  localBox(lit, o, e, n, 0, .42, 2.3, .09, .09, .3, '#ff7a14'); localBox(lit, o, e, n, 0, .2, 1.98, .72, .16, .72, '#e0241c');
}

function yardTree(lit: Builder, solid: Builder, o: V3, e: P2, n: P2) {
  const g = new THREE.ConeGeometry(1.2, 3.1, 7).translate(o[0], o[1] + 1.85, o[2]);
  solid.addGeometry(g, '#2c5a38'); g.dispose();
  localBox(solid, o, e, n, 0, 0, .18, .24, .36, .24, '#5b4330');
  for (let i = 0; i < 28; i++) {
    const t = i / 28, a = i * 2.4, rr = 1.24 * (1 - t) + .04, out: P2 = [Math.cos(a), Math.sin(a)];
    diamond(lit, [o[0] + out[0] * rr, o[1] + .4 + t * 2.95, o[2] + out[1] * rr], out, WARM, .15);
  }
  for (const out of [[1, 0], [-1, 0], [0, 1], [0, -1]] as P2[]) diamond(lit, [o[0], o[1] + 3.55, o[2]], out, WARM, .3);
}

/** Thin cutouts keep the yard figures readable without lighting both sides of a volume. */
function snowmanCutout(lit: Builder, solid: Builder, o: V3, e: P2) {
  const at = (x: number, y: number) => [o[0] + e[0] * x, o[1] + y, o[2] + e[1] * x];
  for (const [y, r] of [[.68, .68], [1.81, .45], [2.56, .3]]) {
    lit.quad(at(-r, y), at(0, y - r), at(r, y), at(0, y + r), '#9aa6b4');
  }
  solid.quad(at(-.29, 2.86), at(.29, 2.86), at(.22, 3.16), at(-.22, 3.16), '#1c1d20');
}

function yardTreeCutout(lit: Builder, solid: Builder, o: V3, e: P2, n: P2) {
  const at = (x: number, y: number) => [o[0] + e[0] * x, o[1] + y, o[2] + e[1] * x];
  solid.tri(at(-1.2, 0), at(1.2, 0), at(0, 3.45), '#2c5a38');
  // Small bulbs sit on the face, at different heights with no shared screen footprint head-on.
  for (const [x, y] of [[-.55, .65], [.38, 1.5], [-.13, 2.35]]) {
    chip(lit, [o[0] + e[0] * x + n[0] * .14, o[1] + y, o[2] + e[1] * x + n[1] * .14], n, WARM, .11);
  }
}

/**
 * Where an item of radius `r` can stand in the front yard, or null. Kept off the porch and steps,
 * the walk at each door, the driveway, streets, walks, buildings, trunks and the items already placed.
 */
function yardSpot(p: Plan, keep: Obstacles, taken: [number, number, number][], r: number, side: number, ground: HolidaySite['ground']): V3 | null {
  const { at, len } = frontFrame(p);
  const porch = p.porch ? 3.3 : 2.2, drive = (p.doorS <= 0 ? 1 : -1) * (len / 2 + 1.8), wide = Math.min(len * .3, 3.2);
  for (const o of [porch + r + .2, porch + r + 1.4, porch + r + 2.8]) for (const s of [side * wide, -side * wide, side * (len / 2), -side * (len / 2)]) {
    if (p.doors.some(d => Math.abs(s - d) < .6 + r) || Math.abs(s - drive) < 1.5 + r) continue;
    const [x, , z] = at(s, o, 0);
    if (taken.some(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) < tr + r) || !keep.clear(x, z, r)) continue;
    const y = ground(x, z);
    if (y === null) continue;
    taken.push([x, z, r]);
    return [x, y, z];
  }
  return null;
}

export function yardItems(p: Plan, keep: Obstacles, lit: Builder, solid: Builder, ground: HolidaySite['ground'], budget?: number) {
  if (!p.front) return;
  // Drawn from the lit houses, so each is that share of all houses.
  const has = (item: string, share: number) => unit(`${p.id}/xmas-${item}`) * LIT < share;
  const { e, n } = frontFrame(p), side = unit(p.id + '/xmas-yard') < .5 ? -1 : 1;
  const taken: [number, number, number][] = [];
  const thin = budget !== undefined;
  if ((budget ?? Infinity) >= 8 && has('inflatable', SNOWMAN)) {
    const o = yardSpot(p, keep, taken, .9, -side, ground);
    if (o && thin) { snowmanCutout(lit, solid, o, e); return; }
    if (o) snowman(lit, solid, o, e, n);
  }
  if ((budget ?? Infinity) >= 4 && has('tree', YARD_TREE)) {
    const o = yardSpot(p, keep, taken, 1.3, -side, ground);
    if (o && thin) { yardTreeCutout(lit, solid, o, e, n); return; }
    if (o) yardTree(lit, solid, o, e, n);
  }
  if ((budget ?? Infinity) >= 12 && has('deer', DEER)) for (const h of [1.2, 1]) {
    const o = yardSpot(p, keep, taken, .8 * h, side, ground);
    if (!o) continue;
    deer(lit, o, e, n, h, ground, thin);
    if (thin) return;
  }
}

// ---- yard conifers --------------------------------------------------------------------------------

/** Estimate the bulb count from the spiral's length at the mean radius. */
function spiralBulbs(turns: number, scale: number) {
  return Math.round(turns * 2 * Math.PI * .8 * scale / .7);
}

/** A spiral of bulbs lying on a generic pine's four cone tiers (World.seasonSteps). No trunk lights. */
export function pineSpiral(t: Tree, lit: Builder, thin = false) {
  const base = t.y + (t.th ?? 2 + t.s * .6);
  const tiers = [0, 1, 2, 3].map(i => ({ y: base + i * 1.05 * t.s, R: (1.55 - i / 3 * 1.05) * t.s, H: 1.6 * (1.5 - i / 3 * .4) * t.s }));
  const radius = (y: number) => Math.max(0, ...tiers.map(c => y >= c.y && y <= c.y + c.H ? c.R * (1 - (y - c.y) / c.H) : 0)) + .14;
  const top = tiers[3].y + tiers[3].H, height = top - base;
  const turns = Math.max(3, Math.round(height / 1.2));
  const n = spiralBulbs(turns, t.s);
  const bulb = thin ? chip : diamond;
  for (let i = 0; i < n; i++) {
    const f = (i + .5) / n, y = base + f * height, a = f * turns * Math.PI * 2, out: P2 = [Math.cos(a), Math.sin(a)], r = radius(y);
    bulb(lit, [t.x + out[0] * r, y, t.z + out[1] * r], out, WARM, thin ? .11 : .15);
  }
}

function lowYard(p: Plan, glow: Builder, start: number, outer: P2[], top: number,
  keep: Obstacles, fir: Tree | undefined, ground: HolidaySite['ground']) {
  const roof = new Builder(), yard = new Builder(), solid = new Builder();
  roofLights(p, roof, outer, top, true, true);
  // The eave savings pay for the compact yard figures.
  const budget = (glow.pos.length - start - roof.pos.length) / 9;
  if (budget < 3) return null;
  yardItems(p, keep, yard, solid, ground, budget);
  const remaining = budget - (yard.pos.length + solid.pos.length) / 9;
  // Keep the existing roof density where the original thin fir used eave savings.
  const hadFir = fir && remaining >= 3 && spiralBulbs(1.6, fir.s) > 0;
  if (!hadFir && !yard.pos.length && !solid.pos.length) return null;
  glow.pos.length = glow.col.length = start;
  glow.pos.push(...roof.pos, ...yard.pos);
  glow.col.push(...roof.col, ...yard.col);
  return solid;
}

// ---- houses ---------------------------------------------------------------------------------------

type Homes = {
  finishFor: (b: VBuilding) => BuildingFinish | undefined;
  isHouse: (id: string) => boolean;
  planFor: (id: string) => Plan | undefined;
};
const centre = (b: VBuilding): P2 => [b.rings[0].reduce((s, p) => s + p[0], 0) / b.rings[0].length, b.rings[0].reduce((s, p) => s + p[1], 0) / b.rings[0].length];

/** The near-house finish: the house as it is, plus its decorations while the lights are up. */
export function holidayHouses(homes: Homes, site: HolidaySite) {
  let flatShare: number | null = null;
  // Apartment-style houses are lit at a quarter of the rate, detached ones made up to the share.
  const lit = (p: Plan, share = LIT) => {
    if (flatShare === null) {
      let houses = 0, flats = 0;
      for (const b of site.buildings) if (homes.isHouse(b.id)) { houses++; if (homes.planFor(b.id)!.style === 'apartment') flats++; }
      flatShare = houses / (houses - .75 * flats || 1);
    }
    return unit(p.id + '/xmas') < share * flatShare * (p.style === 'apartment' ? .25 : 1);
  };
  const build = () => {
    const keep = obstacles(site), houses = new Grid<{ id: string; at: P2 }>();
    for (const b of site.buildings) {
      const p = homes.isHouse(b.id) ? homes.planFor(b.id) : undefined;
      if (!p || !lit(p)) continue;
      const at = centre(b);
      houses.add(at[0], at[1], at[0], at[1], { id: b.id, at });
    }
    // Each conifer in a lit house's yard, away from the street, goes to the nearest such house.
    const firs = new Map<string, Tree[]>();
    for (const t of site.trees()) {
      if (treeKind(t.c) !== 'pine' || inOakland(t.x, t.z)) continue;
      let best = 20, id = '';
      for (const h of houses.near(t.x, t.z, 20)) {
        const d = Math.hypot(h.at[0] - t.x, h.at[1] - t.z);
        if (d < best) { best = d; id = h.id; }
      }
      if (id && keep.fromStreet(t.x, t.z) >= 6 && keep.spiralClear(t)) (firs.get(id) ?? firs.set(id, []).get(id)!).push(t);
    }
    return { keep, firs };
  };
  const scope = () => {
    let index: ReturnType<typeof build> | null = null;
    return {
      finish(b: VBuilding): BuildingFinish | undefined {
        const f = homes.finishFor(b);
        if (!holiday.on) { index = null; return f; }
        const p = f && homes.isHouse(b.id) ? homes.planFor(b.id) : undefined;
        if (!f || !p || !lit(p) || inOakland(...p.centre)) return f;
        let solid: Builder | null = null;
        return {
          ...f,
          glowSigns: true,
          drawSigns(glow, outer, top) {
            const start = glow.pos.length;
            roofLights(p, glow, outer, top, site.thin);
            const { keep, firs } = index ??= build();
            if (site.thin) {
              const yardFirs = firs.get(b.id);
              solid = lowYard(p, glow, start, outer, top, keep, yardFirs?.[0], site.ground);
              for (const t of yardFirs ?? []) pineSpiral(t, glow, true);
              return;
            }
            solid = new Builder();
            yardItems(p, keep, glow, solid, site.ground);
            for (const t of firs.get(b.id) ?? []) pineSpiral(t, glow);
          },
          dressRoof(builder, outer, eave, litGlass, warm) {
            f.dressRoof!(builder, outer, eave, litGlass, warm);
            if (solid) for (let i = 0; i < solid.pos.length; i++) { builder.pos.push(solid.pos[i]); builder.col.push(solid.col[i]); }
            solid = null;
          },
        };
      },
      /** Drop the High obstacle index once the lights are out. */
      release() { if (!holiday.on) index = null; },
    };
  };
  // High shares the index across its board. Low keeps it only while building one near tile.
  return {
    ...scope(), tileFinish: () => scope().finish,
    nearLights(x: number, z: number) {
      return site.buildings.some(b => {
        const p = homes.planFor(b.id);
        return p?.front && Math.hypot(x - p.centre[0], z - p.centre[1]) <= 75
          && !inOakland(...p.centre) && lit(p);
      });
    },
    farFinish(b: VBuilding, f: BuildingFinish | undefined): BuildingFinish | undefined {
      const p = homes.planFor(b.id);
      if (!f || !p || !lit(p, FAR_LIT) || inOakland(...p.centre)) return f;
      return { ...f, farHolidayPoint: true };
    },
  };
}

// ---- the plaza tree -------------------------------------------------------------------------------

/** Woodruff Park. The tree is invented scenery: it is not named anywhere in the app. */
export const PLAZA_TREE: P2 = [283, -152];

/** West Retail Roof above the former Sunnies storefront. */
export const COLONY_TREE: P2 = [831.84, -3718.51];
export const COLONY_TREE_RADIUS = 3.54;

function plazaGeometry([x, z]: P2, y: number, low: boolean, colony: boolean) {
  // The Colony Square tree is 52 ft (15.85 m) including the topper.
  const H = colony ? 13 : 14, R = colony ? COLONY_TREE_RADIUS : 4.6, lit = new Builder(), all = new Builder();
  // A short trunk, so the lowest tier does not hang in the air.
  const trunk = new THREE.CylinderGeometry(.45, .55, 1.8, 7).translate(x, y + .6, z);
  all.addGeometry(trunk, '#4a3526'); trunk.dispose();
  for (let k = 0; k < 4; k++) {
    const g = new THREE.ConeGeometry(R * (1 - k * .2), H * .38, 9).translate(x, y + 1 + H * .19 + k * H * .2, z);
    all.addGeometry(g, '#23512f'); g.dispose();
  }
  // Preserve the Colony tree's light density along the narrower rings.
  const n = colony ? Math.round((low ? 72 : 280) * R / 3.8) : low ? 150 : 280;
  for (let i = 0; i < n; i++) {
    const f = i / n, a = f * 9 * Math.PI * 2, yy = 1.2 + f * (H * .9), out: P2 = [Math.cos(a), Math.sin(a)];
    // Just outside whichever cone tiers cover this height.
    const rr = Math.max(0, ...[0, 1, 2, 3].map(k => {
      const local = (yy - 1 - k * H * .2) / (H * .38);
      return local >= 0 && local <= 1 ? R * (1 - k * .2) * (1 - local) : 0;
    })) + .25;
    diamond(lit, [x + out[0] * rr, y + yy, z + out[1] * rr], out, WARM, low ? .3 : .24);
  }
  const c = [x, y + 1 + H * .19 + 3 * H * .2 + H * .19 + .9, z];
  for (let i = 0; i < 10; i++) {
    const pt = (j: number) => { const a = Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? .5 : 1.25; return [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, c[2]]; };
    for (const dz of [-.18, .18]) lit.tri([c[0], c[1], c[2] + dz * 2], pt(i), pt(i + 1), '#ffd23c');
  }
  const solidCount = all.pos.length / 3;
  for (let i = 0; i < lit.pos.length; i++) { all.pos.push(lit.pos[i]); all.col.push(lit.col[i]); }
  const count = all.pos.length / 3, style = new Int8Array(count).fill(-1);
  style.fill(-6, solidCount);
  const g = all.geometry();
  g.setAttribute('aStyle', new THREE.BufferAttribute(style, 1));
  g.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(count), 1));
  compactAttributes(g);
  g.computeBoundingSphere();
  return g;
}

/**
 * The plaza tree on the board that holds it: one mesh on that board's own building material, so it
 * compiles no program. `sync` adds or frees it as the lights go up or out.
 */
export function plazaTree(group: THREE.Group, ground: HolidaySite['ground'], low: boolean, at: P2) {
  let mesh: THREE.Mesh | null = null;
  return {
    get mounted() { return !!mesh; },
    sync() {
      if (holiday.on && !mesh) {
        const y = ground(...at);
        if (y === null) return;
        const position = new THREE.Vector3(at[0], y, at[1]);
        // Not a house tile's: those materials are freed with their tile.
        let like: THREE.Mesh | undefined;
        for (const child of group.children) if (child.name !== 'houses') child.traverse(o => {
          const m = o as THREE.Mesh;
          if (!like && m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && m.geometry.getAttribute('aStyle')
            && m.geometry.getAttribute('aBase') && !Array.isArray(m.material) && m.material.userData.facade && !m.material.userData.facade.plain
            // Nor one with lit window ranges: those are by vertex number, and would light parts of the tree.
            && !m.material.userData.facade.glow?.count.value
            && !(m.material.clippingPlanes ?? []).some(p => p.distanceToPoint(position) < 0)) like = m;
        });
        if (!like) return;
        const colony = at === COLONY_TREE;
        mesh = new THREE.Mesh(plazaGeometry(at, y, low, colony), like.material);
        mesh.name = colony ? 'holiday Colony Square tree' : 'holiday plaza tree';
        mesh.receiveShadow = like.receiveShadow;
        group.add(mesh);
      } else if (!holiday.on && mesh) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh = null;
      }
    },
  };
}
