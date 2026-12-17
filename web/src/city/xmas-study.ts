/**
 * Christmas decoration STYLE STUDY (lab only; not for production). Dev server + `?xmas=study`.
 *
 * Everything rides the shared facade program's authored night colour (aStyle −5: the vertex colour
 * × 0.78 × night): house lights and yard items are added into each near house tile's own draw, and
 * tree lights are one extra mesh per scene that borrows a building material. No new program.
 *
 * URL: roof=warm|c9|icicle|mix|outline  yard=wreath,deer,inflatable,tree  rule=random|street|res
 * share=0.35 (share of houses)  deer=|snow=|ytree=|wreath=<share of all houses>  wsize=<metres>  amber=<hex>. Trees: call window.__xmas.trees({...}) after load.
 * Every choice is seeded from the building or tree position, so it is the same on every visit.
 */
import * as THREE from 'three';
import { Builder, compactAttributes, hashStr, pointInRing, rng, type P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding, VGround, VRoad } from '../vignette/world';
import { frontFrame, inset, type Plan } from './residential';

type V3 = number[];
type Homes = {
  finishFor: (b: VBuilding) => BuildingFinish | undefined;
  isHouse: (id: string) => boolean;
  rawPlan: (id: string) => Plan | undefined;
};

// Round 2: one warm amber-white for every string (no cool or daylight white). `?amber=` tunes it in review.
const amberParam = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('amber') : null;
const WARM = amberParam ? '#' + amberParam : '#ffc56e';
const C9 = ['#ff2418', '#18c83c', '#2064ff', '#ffb414', '#ff5ac8'];
const unit = (s: string) => rng(hashStr(s))();

const sub = (a: V3, b: V3) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: V3, b: V3, t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist = (a: V3, b: V3) => Math.hypot(...sub(b, a) as [number, number, number]);

/** A flat ribbon from a to d, `w` tall (2 triangles): a lit string lying on a fascia or wall. */
function strand(b: Builder, a: V3, d: V3, color: string, w = .13) {
  b.quad([a[0], a[1] - w / 2, a[2]], [d[0], d[1] - w / 2, d[2]], [d[0], d[1] + w / 2, d[2]], [a[0], a[1] + w / 2, a[2]], color);
}
/** A tetrahedron bulb (4 triangles), visible from every side. */
function bulb(b: Builder, [x, y, z]: V3, color: string, s = .13) {
  const p = [[x, y + s, z], [x + s * .94, y - s * .33, z], [x - s * .47, y - s * .33, z + s * .82], [x - s * .47, y - s * .33, z - s * .82]];
  b.tri(p[0], p[2], p[1], color); b.tri(p[0], p[3], p[2], color); b.tri(p[0], p[1], p[3], color); b.tri(p[1], p[2], p[3], color);
}
/** A diamond on an eave, facing `out` and up (2 triangles): the cheapest bulb seen from above. */
function diamond(b: Builder, [x, y, z]: V3, out: P2, color: string, s: number) {
  const e: V3 = [-out[1] * s, 0, out[0] * s], up: V3 = [-out[0] * s * .7, s * .7, -out[1] * s * .7];
  b.quad([x - e[0], y, z - e[2]], [x - up[0], y - up[1], z - up[2]], [x + e[0], y, z + e[2]], [x + up[0], y + up[1], z + up[2]], color);
}
/** Bulbs every `gap` metres from a to d, cycling colours. */
function bulbs(b: Builder, a: V3, d: V3, gap: number, colors: string[], s: number, start = 0) {
  const n = Math.max(1, Math.round(dist(a, d) / gap));
  for (let i = 0; i <= n; i++) bulb(b, mix(a, d, i / n), colors[(start + i) % colors.length], s);
}

/** The roof's eave lines and gable rakes, as roofFor draws them, pushed 6 cm proud. */
function roofLines(p: Plan, outer: P2[], eave: number) {
  const ov = p.overhang, low = eave - ov * p.rise / p.half - .1, ring = inset(outer, -ov - .06);
  const lines: { a: V3; d: V3; rake: boolean }[] = [];
  const reach = p.shape === 'gabled' ? p.long + ov + .01 : 0;
  const ridge = (x: number, z: number): V3 => {
    const t = Math.max(-reach, Math.min(reach, (x - p.centre[0]) * p.u[0] + (z - p.centre[1]) * p.u[1]));
    return [p.centre[0] + p.u[0] * t, eave + p.rise - .1, p.centre[1] + p.u[1] * t];
  };
  ring.forEach((a, i) => {
    const d = ring[(i + 1) % ring.length], A = [a[0], low, a[1]], D = [d[0], low, d[1]];
    const end = !p.concave && p.shape === 'gabled' && dist(ridge(...a), ridge(...d)) < 1e-3;
    if (end) { const top = ridge(...a); lines.push({ a: A, d: top, rake: true }, { a: D, d: top, rake: true }); }
    else lines.push({ a: A, d: D, rake: false });
  });
  return lines;
}

function roofLights(kind: string, p: Plan, b: Builder, outer: P2[], eave: number) {
  const r = rng(hashStr(p.id + '/xmas-roof'));
  // The mix: seven houses in ten take C9 bulbs, three take icicles.
  if (kind === 'mix') kind = unit(p.id + '/xmas-mix') < .7 ? 'c9' : 'icicle';
  for (const { a, d, rake } of roofLines(p, outer, eave)) {
    if (kind === 'warm') strand(b, a, d, WARM, .14);
    else if (kind === 'c9') {
      const count = Math.max(1, Math.round(dist(a, d) / .6)), m = [(a[0] + d[0]) / 2 - p.centre[0], (a[2] + d[2]) / 2 - p.centre[1]], l = Math.hypot(m[0], m[1]) || 1;
      for (let i = 0; i <= count; i++) diamond(b, mix(a, d, i / count), [m[0] / l, m[1] / l], WARM, .17);
    }
    else if (kind === 'icicle') {
      strand(b, a, d, WARM, .09);
      if (rake) continue;
      const len = dist(a, d), count = Math.floor(len / .3);
      for (let i = 0; i < count; i++) {
        const top = mix(a, d, (i + .5) / count), drop = .2 + r() * .55, t: V3 = [(d[0] - a[0]) / len * .045, 0, (d[2] - a[2]) / len * .045];
        b.quad([top[0] - t[0], top[1] - drop, top[2] - t[2]], [top[0] + t[0], top[1] - drop, top[2] + t[2]], [top[0] + t[0], top[1], top[2] + t[2]], [top[0] - t[0], top[1], top[2] - t[2]], WARM);
      }
    }
  }
}

function outlineLights(p: Plan, b: Builder, base: number) {
  const loop = (q: V3[]) => {
    q.forEach((a, i) => {
      const d = q[(i + 1) % 4];
      if (Math.abs(a[1] - d[1]) > .5) {
        // Upright strands are a ribbon across the wall, not vertical slivers.
        const e = sub(q[1], q[0]), l = Math.hypot(e[0], e[2]) || 1, t = [e[0] / l * .05, 0, e[2] / l * .05];
        b.quad(sub(a, t), [a[0] + t[0], a[1], a[2] + t[2]], [d[0] + t[0], d[1], d[2] + t[2]], sub(d, t), WARM);
      } else strand(b, a, d, WARM, .1);
    });
  };
  for (const q of p.units ?? []) loop(q);
  if (p.front) {
    const { at } = frontFrame(p), sill = base + (p.porch ? .55 : 0);
    loop([at(p.doorS - .7, .1, sill), at(p.doorS + .7, .1, sill), at(p.doorS + .7, .1, sill + 2.3), at(p.doorS - .7, .1, sill + 2.3)]);
  }
}

/** A box from local axes (e along the front, n out from it) at yard position `o`. */
function localBox(b: Builder, o: V3, e: P2, n: P2, s: number, f: number, y: number, ws: number, h: number, wf: number, color: string) {
  const c = [o[0] + e[0] * s + n[0] * f, o[1] + y, o[2] + e[1] * s + n[1] * f];
  // Builder.box applies the matrix after its own translation, so the position goes in the matrix.
  b.box(ws, h, wf, 0, 0, 0, color, new THREE.Matrix4().makeRotationY(Math.atan2(-e[1], e[0])).setPosition(c[0], c[1], c[2]));
}

/** Yard and door items: `lit` glows, `solid` doesn't. */
function yardItems(items: string[], p: Plan, lit: Builder, solid: Builder, base: number, ground: (x: number, z: number) => number | null, size: number) {
  if (!p.front) return;
  const { at, e, n, len } = frontFrame(p), r = rng(hashStr(p.id + '/xmas-yard'));
  const reach = p.porch ? 5 : 3.4;
  const spot = (s: number, o: number): V3 => { const q = at(s, o, 0); q[1] = ground(q[0], q[2]) ?? base; return q; };
  const side = r() < .5 ? -1 : 1, off = Math.min(len * .3, 3.2);
  if (items.includes('wreath')) wreath(p, lit, solid, base, size);
  if (items.includes('deer')) {
    // Simplified: a body box and flat two-sided legs, neck, head and antlers (32 triangles a deer).
    for (const [k, s] of [[0, side * off], [1, side * off + side * 2]] as const) {
      const o = spot(s, reach + k * .6), h = (k ? 1 : 1.2);
      const P = (x: number, y: number, z = 0): V3 => [o[0] + e[0] * x * h + n[0] * z * h, o[1] + y * h, o[2] + e[1] * x * h + n[1] * z * h];
      const card = (q: V3[]) => { lit.quad(q[0], q[1], q[2], q[3], WARM); lit.quad(q[3], q[2], q[1], q[0], WARM); };
      localBox(lit, o, e, n, 0, 0, .85 * h, 1.0 * h, .38 * h, .36 * h, WARM);
      for (const x of [-.4, .4]) card([P(x - .08, 0), P(x + .08, 0), P(x + .08, .7), P(x - .08, .7)]);
      card([P(.34, .95), P(.54, .95), P(.72, 1.5), P(.54, 1.5)]);
      card([P(.52, 1.42), P(.9, 1.36), P(.9, 1.56), P(.52, 1.66)]);
      for (const dx of [-.22, .2]) { lit.tri(P(.6, 1.62), P(.68, 1.62), P(.62 + dx, 2.15), WARM); lit.tri(P(.68, 1.62), P(.6, 1.62), P(.62 + dx, 2.15), WARM); }
    }
  }
  if (items.includes('inflatable')) {
    const o = spot(-side * off, reach);
    const ball = (y: number, rad: number, color: string) => {
      const g = new THREE.IcosahedronGeometry(rad, 0).translate(o[0], o[1] + y, o[2]);
      lit.addGeometry(g, color); g.dispose();
    };
    ball(.65, .75, '#9aa6b4'); ball(1.6, .55, '#9aa6b4'); ball(2.3, .36, '#9aa6b4');
    localBox(solid, o, e, n, 0, 0, 2.68, .7, .08, .7, '#1c1d20'); localBox(solid, o, e, n, 0, 0, 2.95, .44, .45, .44, '#1c1d20');
    localBox(lit, o, e, n, 0, .42, 2.3, .09, .09, .3, '#ff7a14'); localBox(lit, o, e, n, 0, .2, 1.98, .72, .16, .72, '#e0241c');
  }
  if (items.includes('tree')) {
    const o = spot(-side * (off + (items.includes('inflatable') ? 2.2 : 0)), reach - .4);
    const g = new THREE.ConeGeometry(1.2, 3.1, 7).translate(o[0], o[1] + 1.85, o[2]);
    solid.addGeometry(g, '#2c5a38'); g.dispose();
    localBox(solid, o, e, n, 0, 0, .18, .24, .36, .24, '#5b4330');
    for (let i = 0; i < 42; i++) {
      const t = i / 42, a = i * 2.4, rr = 1.24 * (1 - t) + .04;
      bulb(lit, [o[0] + Math.cos(a) * rr, o[1] + .4 + t * 2.95, o[2] + Math.sin(a) * rr], WARM, .11);
    }
    bulb(lit, [o[0], o[1] + 3.55, o[2]], WARM, .3);
  }
}

/** A wreath `size` metres across, where it can be seen: on the porch fascia, else over the door. */
function wreath(p: Plan, lit: Builder, solid: Builder, base: number, size: number) {
  const { at, e, n } = frontFrame(p), R = size / 2;
  const fascia = Math.min(base + 3.35, p.eave + base - p.overhang * p.rise / p.half - .25) - .4;
  const c = p.porch ? at(p.doorS, 2.85, fascia) : at(p.doorS, .14, base + Math.max(1.6, Math.min(2.5, p.eave - R - .2)));
  const P = (i: number, rr: number, out = 0): V3 => {
    const a = i * Math.PI / 6;
    return [c[0] + e[0] * Math.cos(a) * rr + n[0] * out, c[1] + Math.sin(a) * rr, c[2] + e[1] * Math.cos(a) * rr + n[1] * out];
  };
  for (let i = 0; i < 12; i++) {
    solid.quad(P(i, R * .55), P(i, R), P(i + 1, R), P(i + 1, R * .55), '#2f6b34');
    solid.quad(P(i + 1, R * .55), P(i + 1, R), P(i, R), P(i, R * .55), '#2f6b34');
    bulb(lit, P(i, R * .78, .12), WARM, size * .075);
  }
  strand(lit, [c[0] - e[0] * R * .45 + n[0] * .2, c[1] - R * .85, c[2] - e[1] * R * .45 + n[1] * .2], [c[0] + e[0] * R * .45 + n[0] * .2, c[1] - R * .85, c[2] + e[1] * R * .45 + n[1] * .2], '#ff2418', size * .2);
}

// ---- which houses --------------------------------------------------------------------------------

function nearestStreet(roads: VRoad[]) {
  const named = roads.filter(r => r.name && !r.bridge && !r.tunnel && !['footway', 'path', 'steps', 'cycleway', 'service', 'motorway'].includes(r.cls));
  return (x: number, z: number) => {
    let best = Infinity, name = '';
    for (const r of named) for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      if (Math.min(a[0], b[0]) - best > x || Math.max(a[0], b[0]) + best < x || Math.min(a[1], b[1]) - best > z || Math.max(a[1], b[1]) + best < z) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
      if (d < best) { best = d; name = r.name!; }
    }
    return name;
  };
}

/** The ids that are lit under a rule. Shares nest: the 10% set is inside the 20% set. */
export function pickHouses(rule: string, share: number, houses: { id: string; x: number; z: number; apartment: boolean; street: string }[]) {
  const out = new Set<string>();
  if (rule === 'street') {
    // Whole blocks of a street join, in seeded order, until the share is reached.
    const by = new Map<string, string[]>();
    for (const h of houses) (by.get(h.street) ?? by.set(h.street, []).get(h.street)!).push(h.id);
    for (const [, ids] of [...by].sort(([a], [b]) => unit('street/' + a) - unit('street/' + b))) {
      if (out.size >= share * houses.length) break;
      for (const id of ids) out.add(id);
    }
    return out;
  }
  // Residential mix: apartment-style houses at a quarter of the rate, detached made up to the share.
  const flats = houses.filter(h => h.apartment).length, k = rule === 'res' ? houses.length / (houses.length - .75 * flats || 1) : 1;
  for (const h of houses) if (unit(h.id + '/xmas') < share * k * (rule === 'res' && h.apartment ? .25 : 1)) out.add(h.id);
  return out;
}

export interface Tally { houses: number; lit: number; verts: number; flats: number; litFlats: number; centre: P2; }

function study() {
  const q = new URLSearchParams(location.search);
  const roof = q.get('roof') ?? '', yard = (q.get('yard') ?? '').split(',').filter(Boolean);
  const rule = q.get('rule') ?? 'random', share = Number(q.get('share') ?? 0), wsize = Number(q.get('wsize') ?? 1.8);
  // `yard=` puts an item on every lit house (isolation rows). These put it on that share of ALL houses, drawn from the lit ones.
  const quota = ([['wreath', 'wreath'], ['deer', 'deer'], ['snow', 'inflatable'], ['ytree', 'tree']] as const).map(([k, item]) => [item, Number(q.get(k) ?? 0)] as const);
  const farHouses = new Map<string, { x: number; z: number; y: number }>();
  const houseLog = new Map<string, Tally>();
  const roadsSeen: VRoad[] = [];
  // Where trees may be lit: mapped parks, gardens and plazas, and yards (near a planned house).
  const open: P2[][] = [], homesSeen: P2[] = [];
  const houses = (homes: Homes, buildings: VBuilding[], roads: VRoad[], ground: (x: number, z: number) => number | null, areas: VGround[]) => {
    roadsSeen.push(...roads);
    open.push(...areas.filter(a => ['park', 'garden', 'plaza', 'pedestrian'].includes(a.kind)).map(a => a.rings[0]));
    for (const b of buildings) if (homes.isHouse(b.id)) homesSeen.push(b.rings[0][0]);
    if (!roof && !yard.length && !quota.some(([, n]) => n)) return homes.finishFor;
    const street = nearestStreet(roads);
    const list = buildings.filter(b => homes.isHouse(b.id)).map(b => {
      const x = b.rings[0].reduce((s, p) => s + p[0], 0) / b.rings[0].length, z = b.rings[0].reduce((s, p) => s + p[1], 0) / b.rings[0].length;
      // A "block" is one street's houses inside a 180 m cell.
      return { id: b.id, x, z, apartment: homes.rawPlan(b.id)!.style === 'apartment', street: rule === 'street' ? `${street(x, z)}|${Math.floor(x / 180)},${Math.floor(z / 180)}` : '' };
    });
    const lit = pickHouses(rule, share, list);
    const where = new Map(list.map(h => [h.id, [h.x, h.z] as P2]));
    for (const b of buildings) if (lit.has(b.id)) {
      const [x, z] = where.get(b.id)!, y = ground(x, z);
      const p = homes.rawPlan(b.id)!;
      if (y !== null) farHouses.set(b.id, { x, z, y: y + p.eave + p.rise });
    }
    return (b: VBuilding): BuildingFinish | undefined => {
      const f = homes.finishFor(b), p = homes.rawPlan(b.id);
      if (!f || !p || !homes.isHouse(b.id)) return f;
      const on = lit.has(b.id), flat = p.style === 'apartment' ? 1 : 0, tally: Tally = { houses: 1, lit: on ? 1 : 0, verts: 0, flats: flat, litFlats: on ? flat : 0, centre: where.get(b.id)! };
      houseLog.set(b.id, tally);
      if (!on) return f;
      let solid: Builder | null = null;
      return {
        ...f,
        glowSigns: true,
        drawSigns(signs, outer, top) {
          const before = signs.pos.length;
          solid = new Builder();
          // Run the house's own dressing into a scratch pair first, to record its window units.
          if (roof === 'outline') { p.record = true; p.units = []; f.dressRoof!(new Builder(), outer, top, new Builder()); p.record = false; outlineLights(p, signs, top - p.eave); }
          else if (roof) roofLights(roof, p, signs, outer, top);
          const items = [...yard, ...quota.filter(([item, n]) => unit(`${p.id}/xmas-${item}`) * share < n).map(([item]) => item)];
          if (items.length) yardItems(items, p, signs, solid, top - p.eave, ground, wsize);
          tally.verts = (signs.pos.length - before + solid.pos.length) / 3;
        },
        dressRoof(builder, outer, eave, litGlass, warm) {
          f.dressRoof!(builder, outer, eave, litGlass, warm);
          if (solid) for (let i = 0; i < solid.pos.length; i++) { builder.pos.push(solid.pos[i]); builder.col.push(solid.col[i]); }
        },
      };
    };
  };

  // ---- trees: one extra mesh on a borrowed building material -------------------------------------

  let overlay: THREE.Mesh | null = null;
  const scene = () => (window as unknown as { __cityDev: { scene: THREE.Scene; camera: THREE.Camera } }).__cityDev;

  type Cone = { y: number; R: number; H: number };

  /** Generic trees (trunk instances) and species trees' trunks within `radius` of (x, z). */
  function treesNear(x: number, z: number, radius: number) {
    const found = new Map<string, { x: number; y: number; z: number; s: number; trunk: number; R: number; crownY: number; cones: Cone[] }>();
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), rot = new THREE.Quaternion(), sc = new THREE.Vector3();
    scene().scene.traverse(o => {
      const mesh = o as THREE.InstancedMesh;
      if (!mesh.isInstancedMesh) return;
      const g = mesh.geometry as THREE.CylinderGeometry;
      const generic = g.type === 'CylinderGeometry' && g.parameters?.radiusBottom === .24 && g.parameters?.radialSegments === 5;
      const species = / limbs$/.test(mesh.name);
      if (!generic && !species) return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld); m.decompose(p, rot, sc);
        if (sc.x === 0 || Math.hypot(p.x - x, p.z - z) > radius) continue;
        const s = generic ? sc.x / .8 : sc.x / 2.3;
        const trunk = generic ? 2 + s * .6 : sc.y * .35;
        const R = generic ? 2.2 * s : sc.x * .9;
        found.set(`${p.x.toFixed(1)},${p.z.toFixed(1)}`, { x: p.x, y: p.y, z: p.z, s, trunk, R, crownY: p.y + (generic ? trunk + .85 * R : sc.y * .65), cones: [] });
      }
    });
    // City's conifers are stacked cone tiers (radius 1, height 1.6, seven sides) over a generic trunk.
    scene().scene.traverse(o => {
      const mesh = o as THREE.InstancedMesh, g = mesh.geometry as THREE.ConeGeometry | undefined;
      if (!mesh.isInstancedMesh || g?.type !== 'ConeGeometry' || g.parameters.radius !== 1 || g.parameters.radialSegments !== 7) return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld); m.decompose(p, rot, sc);
        if (sc.x > 0) found.get(`${p.x.toFixed(1)},${p.z.toFixed(1)}`)?.cones.push({ y: p.y, R: sc.x, H: 1.6 * sc.y });
      }
    });
    return [...found.values()];
  }

  type TreeAsk = { at: [number, number, number][]; mode: 'spiral' | 'sparkle' | 'trunk'; share?: number; parkOnly?: boolean; low?: boolean; big?: [number, number]; day?: boolean };

  function treeGeometry(b: Builder, t: ReturnType<typeof treesNear>[number], mode: string, low: boolean) {
    const r = rng(hashStr(`${t.x.toFixed(1)},${t.z.toFixed(1)}/xmas`)), k = low ? .5 : 1, size = low ? .19 : .15;
    if (t.cones.length) {
      // Conifers: the lights lie just outside the drawn tiers. No trunk lights on them.
      const bottom = Math.min(...t.cones.map(c => c.y)), top = Math.max(...t.cones.map(c => c.y + c.H));
      const radius = (y: number) => Math.max(0, ...t.cones.map(c => y >= c.y && y <= c.y + c.H ? c.R * (1 - (y - c.y) / c.H) : 0)) + .12;
      if (mode === 'trunk') return;
      const n = Math.round((mode === 'spiral' ? 45 : 36) * (top - bottom) * k / 2);
      for (let i = 0; i < n; i++) {
        const f = (i + .5) / n, y = mode === 'spiral' ? bottom + f * (top - bottom) : bottom + (1 - Math.sqrt(1 - r())) * (top - bottom);
        const a = mode === 'spiral' ? f * 6 * Math.PI * 2 : r() * Math.PI * 2, rr = radius(y);
        bulb(b, [t.x + Math.cos(a) * rr, y, t.z + Math.sin(a) * rr], WARM, size);
      }
    } else if (mode === 'sparkle') {
      const n = Math.round(Math.min(160, 45 * t.R) * k);
      for (let i = 0; i < n; i++) {
        const u = r() * 2 - 1, a = r() * Math.PI * 2, rr = t.R * Math.cbrt(.35 + .65 * r()), h = Math.sqrt(1 - u * u);
        bulb(b, [t.x + Math.cos(a) * h * rr, t.crownY + u * rr * .75, t.z + Math.sin(a) * h * rr], WARM, size);
      }
    } else if (mode === 'spiral') {
      const bottom = t.crownY - t.R * .75, height = t.R * 1.65, turns = 5, n = Math.round(t.R * 40 * k);
      for (let i = 0; i < n; i++) {
        const f = i / n, a = f * turns * Math.PI * 2, rr = t.R * Math.max(.12, Math.sin(Math.PI * (.12 + .83 * f)));
        bulb(b, [t.x + Math.cos(a) * rr, bottom + f * height, t.z + Math.sin(a) * rr], WARM, size);
      }
    } else {
      // Wrapped trunk and the six lower limbs of the bare crown.
      const rad = .2 * t.s + .08, turns = t.trunk / .3, n = Math.round(turns * 9 * k);
      for (let i = 0; i < n; i++) {
        const f = i / n, a = f * turns * Math.PI * 2;
        bulb(b, [t.x + Math.cos(a) * rad, t.y + .3 + f * t.trunk, t.z + Math.sin(a) * rad], WARM, size * .8);
      }
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + r(), reach = t.R * .65;
        bulbs(b, [t.x, t.y + t.trunk, t.z], [t.x + Math.cos(a) * reach, t.y + t.trunk + reach * .95, t.z + Math.sin(a) * reach], low ? .6 : .35, [WARM], size * .8);
      }
    }
  }

  /** The plaza tree: an illustrative cut tree with a spiral of lights and a star. */
  function bigTree(lit: Builder, solid: Builder, [x, y, z]: V3, low: boolean) {
    const H = 14, R = 4.6;
    for (let k = 0; k < 4; k++) {
      const g = new THREE.ConeGeometry(R * (1 - k * .2), H * .38, 9).translate(x, y + 1 + H * .19 + k * H * .2, z);
      solid.addGeometry(g, '#23512f'); g.dispose();
    }
    const n = low ? 150 : 320, coloured = [WARM];
    for (let i = 0; i < n; i++) {
      const f = i / n, a = f * 9 * Math.PI * 2, yy = 1.2 + f * (H * .9);
      // Ride just outside the cone tier at this height.
      const k = Math.min(3, Math.floor(Math.max(0, yy - 1) / (H * .2))), local = (yy - 1 - k * H * .2) / (H * .38);
      const rr = Math.max(R * (1 - k * .2) * (1 - local), R * (1 - (k + 1) * .2) * .9) + .25;
      bulb(lit, [x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr], coloured[i % 4], low ? .26 : .2);
    }
    const c = [x, y + 1 + H * .19 + 3 * H * .2 + H * .19 + .9, z];
    for (let i = 0; i < 10; i++) {
      const pt = (j: number) => { const a = Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? .5 : 1.25; return [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, c[2]]; };
      for (const dz of [-.18, .18]) lit.tri([c[0], c[1], c[2] + dz * 2], pt(i), pt(i + 1), '#ffd23c');
    }
  }

  function clear() {
    if (!overlay) return;
    overlay.removeFromParent(); overlay.geometry.dispose(); overlay = null;
  }

  /** Lights trees in circles `at` = [x, z, radius]; `parkOnly` leaves trees within 11 m of a street dark. */
  function trees(ask: TreeAsk) {
    clear();
    const lit = new Builder(), solid = new Builder(), low = !!ask.low;
    let found = 0, on = 0, eligible = 0;
    const roadDist = (x: number, z: number) => {
      let best = 60;
      for (const r of roadsSeen) {
        if (['footway', 'path', 'steps', 'cycleway', 'service'].includes(r.cls)) continue;
        for (let i = 1; i < r.pts.length; i++) {
          const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
          best = Math.min(best, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
        }
      }
      return best;
    };
    for (const [x, z, radius] of ask.at) for (const t of treesNear(x, z, radius)) {
      found++;
      // Parks, plazas and yards only: never a street tree, never unmapped woodland.
      if (ask.parkOnly && (roadDist(t.x, t.z) < 11 || !(open.some(r => pointInRing(t.x, t.z, r)) || homesSeen.some(h => Math.hypot(t.x - h[0], t.z - h[1]) < 20)))) continue;
      eligible++;
      if (unit(`${t.x.toFixed(1)},${t.z.toFixed(1)}/pick`) >= (ask.share ?? 1)) continue;
      on++;
      // By day the lights mesh is left out: unlit sub-metre bulbs ink as black dots.
      if (!ask.day) treeGeometry(lit, t, ask.mode, low);
    }
    if (ask.big) {
      const [x, z] = ask.big;
      type Area = { bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; terrainAt: (x: number, z: number) => number | null };
      const areas = [...(window as unknown as { __cityDev: { areas: () => Map<string, Area> } }).__cityDev.areas().values()];
      const y = areas.filter(a => x >= a.bounds.minX && x <= a.bounds.maxX && z >= a.bounds.minZ && z <= a.bounds.maxZ).map(a => a.terrainAt(x, z)).find(v => v !== null);
      if (y == null) throw new Error('no ground for the plaza tree');
      bigTree(lit, solid, [x, y, z], low);
    }
    if (!lit.pos.length && !solid.pos.length) return { found, eligible, on, triangles: 0, bytes: 0 };
    // Each area's material is clipped to its own board (vertical planes), so borrow one that keeps this spot.
    const [cx, cz] = ask.big ?? ask.at[0], spot = new THREE.Vector3(cx, 0, cz);
    let material: THREE.Material | undefined;
    scene().scene.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!material && mesh.isMesh && !(mesh as unknown as THREE.InstancedMesh).isInstancedMesh && mesh.visible && (mesh.material as THREE.Material).userData?.facade && !(mesh.material as THREE.Material).userData.facade.plain && mesh.geometry.getAttribute('aStyle') && !((mesh.material as THREE.Material).clippingPlanes ?? []).some(p => p.distanceToPoint(spot) < 0)) material = mesh.material as THREE.Material;
    });
    if (!material) throw new Error('no facade material in the scene');
    const count = (solid.pos.length + lit.pos.length) / 3, style = new Int8Array(count).fill(-1);
    style.fill(-6, solid.pos.length / 3);
    const all = new Builder();
    for (const layer of [solid, lit]) for (let i = 0; i < layer.pos.length; i++) { all.pos.push(layer.pos[i]); all.col.push(layer.col[i]); }
    const g = all.geometry();
    g.setAttribute('aStyle', new THREE.BufferAttribute(style, 1));
    g.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(count), 1));
    compactAttributes(g);
    g.computeBoundingSphere();
    overlay = new THREE.Mesh(g, material);
    overlay.name = 'xmas study trees';
    overlay.receiveShadow = true;
    scene().scene.add(overlay);
    const bytes = Object.values(g.attributes).reduce((s, a) => s + (a as THREE.BufferAttribute).array.byteLength, 0);
    return { found, eligible, on, triangles: count / 3, bytes };
  }

  let farMeshes: THREE.Mesh[] = [];
  /** Far sketch: one warm point over each lit house, in one unlit mesh. The far form is its own thing in
   *  production; here a basic material stands in (no near-tile material: those only draw their own tile). */
  function farPoints(size: number) {
    for (const f of farMeshes) { f.removeFromParent(); f.geometry.dispose(); (f.material as THREE.Material).dispose(); }
    farMeshes = [];
    const b = new Builder();
    for (const h of farHouses.values()) bulb(b, [h.x, h.y + size, h.z], WARM, size);
    const g = b.geometry();
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(WARM).multiplyScalar(1.6), toneMapped: false }));
    mesh.name = 'xmas study far points';
    scene().scene.add(mesh);
    farMeshes.push(mesh);
    const bytes = Object.values(g.attributes).reduce((s, a) => s + (a as THREE.BufferAttribute).array.byteLength, 0);
    return { points: farHouses.size, draws: 1, triangles: farHouses.size * 4, bytes };
  }

  /** House totals for the tiles built so far, within `radius` of (x, z). */
  function tally(x: number, z: number, radius: number) {
    const out = { houses: 0, lit: 0, verts: 0, flats: 0, litFlats: 0 };
    for (const t of houseLog.values()) {
      if (Math.hypot(t.centre[0] - x, t.centre[1] - z) > radius) continue;
      out.houses += t.houses; out.lit += t.lit; out.verts += t.verts; out.flats += t.flats; out.litFlats += t.litFlats;
    }
    const all = [...houseLog.values()].reduce((s, t) => ({ houses: s.houses + 1, lit: s.lit + t.lit, verts: s.verts + t.verts }), { houses: 0, lit: 0, verts: 0 });
    return { view: out, built: all };
  }

  /** The 250 m squares with the most apartment-style houses among the tiles built so far. */
  function flatSpots() {
    const cells = new Map<string, number>();
    for (const t of houseLog.values()) if (t.flats) { const k = `${Math.round(t.centre[0] / 250) * 250},${Math.round(t.centre[1] / 250) * 250}`; cells.set(k, (cells.get(k) ?? 0) + 1); }
    return [...cells].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }

  const api = { houses, trees, treesNear, clear, tally, flatSpots, farPoints };
  (window as unknown as Record<string, unknown>).__xmas = api;
  return api;
}

export const xmasStudy = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).get('xmas') === 'study' ? study() : null;
