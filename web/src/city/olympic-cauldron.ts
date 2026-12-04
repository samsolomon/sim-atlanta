import { DoubleSide, Group, Mesh, MeshLambertMaterial } from 'three';
import { StaticLandmarkMaterial } from '../materials/landmark-batch';
import type { GroundGrid } from '../terrain/grid';
import { Builder } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { lampShadowsOff } from './landmark-shell';

export const olympicCauldronId = 'osm:way:260646639';
/** The rings bridge is mapped as a second building over Capitol Avenue; it must go too. */
export const cauldronBridgeId = 'osm:way:536777369';

type V = [number, number, number];

/** Tower core centre (City x, z), from the lidar's cauldron returns. */
const CENTRE = { x: 326, z: 1365.5 };
/** The footprint's own axis: u runs south-east, v south-west (the OSM outline, about 47°). */
const U = { x: 0.673, z: 0.74 }, W = { x: -0.74, z: 0.673 };
/** Bridge centre line and half width (lidar: z 1367.1 to 1370.9). */
const BRIDGE_Z = 1369, BRIDGE_HALF = 1.9, BRIDGE_X0 = 329, BRIDGE_X1 = 372.2;
const PIERS_X = [331.8, 370.8];
/** Heights above the tower's ground (April 2019 lidar). */
const DECK = 11.5, CHORD = 15.8, TOP_DECK = 33.5, TIP = 38.4;
/** Stair landings; those the lidar did not resolve are estimated from the photos. */
const LEVELS = [DECK, 15.2, 18.6, 22.4, 26.1, 27.8, 31.2, TOP_DECK];
/** Ring centres (x, height): the upper tops sit at 17.0 m, about 6.2 m apart (lidar). */
const RINGS: [number, number][] = [[344, 14.5], [350.2, 14.5], [356.4, 14.5], [347.1, 11.25], [353.3, 11.25]];

const STEEL = '#e8ecee', STEEL_DARK = '#b4bdc3', RAIL = '#f4f6f6', BASE = '#c6ccd0';
const GOLD = '#d3cba6', ROOM = '#3f6064', ROSE = '#b45466', BLUE = '#6fa6d4';

/** A square-section member, open-ended: eight triangles. */
function bar(b: Builder, a: V, c: V, t: number, color: string) {
  const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const length = Math.hypot(d[0], d[1], d[2]);
  if (length < 0.05) return;
  const [x, y, z] = d.map((n) => n / length);
  // Two axes square to the member; any pair does.
  const ref = Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let p = [y * ref[2] - z * ref[1], z * ref[0] - x * ref[2], x * ref[1] - y * ref[0]];
  const pl = Math.hypot(p[0], p[1], p[2]);
  p = p.map((n) => (n / pl) * t / 2);
  const q = [y * p[2] - z * p[1], z * p[0] - x * p[2], x * p[1] - y * p[0]];
  const corner = (o: V, i: number): V => {
    const sp = i === 0 || i === 3 ? 1 : -1, sq = i < 2 ? 1 : -1;
    return [o[0] + sp * p[0] + sq * q[0], o[1] + sp * p[1] + sq * q[1], o[2] + sp * p[2] + sq * q[2]];
  };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.quad(corner(a, i), corner(a, j), corner(c, j), corner(c, i), color);
  }
}

/** A flat strip along a to c, `w` wide across `side`: two triangles, for thin lacing and pickets. */
function strip(b: Builder, a: V, c: V, side: V, w: number, color: string) {
  const s = side.map((n) => (n * w) / 2);
  b.quad(
    [a[0] - s[0], a[1] - s[1], a[2] - s[2]], [a[0] + s[0], a[1] + s[1], a[2] + s[2]],
    [c[0] + s[0], c[1] + s[1], c[2] + s[2]], [c[0] - s[0], c[1] - s[1], c[2] - s[2]], color,
  );
}

/** A point in the tower's own frame (u south-east, v south-west) at height y. */
const at = (u: number, v: number, y: number): V => [CENTRE.x + U.x * u + W.x * v, y, CENTRE.z + U.z * u + W.z * v];

/** A slab on a four-cornered plan, its top at `y`. */
function slab(b: Builder, plan: V[], y: number, thick: number, top: string, side: string) {
  const hi = plan.map(([x, , z]): V => [x, y, z]), lo = plan.map(([x, , z]): V => [x, y - thick, z]);
  b.quad(hi[0], hi[1], hi[2], hi[3], top);
  b.quad(lo[0], lo[1], lo[2], lo[3], side);
  for (let i = 0; i < 4; i++) b.quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i], side);
}

/** A railing: a top bar over thin posts. */
function railing(b: Builder, a: V, c: V, gap: number) {
  const length = Math.hypot(c[0] - a[0], c[2] - a[2]);
  const n = Math.max(1, Math.round(length / gap));
  const along: V = [(c[0] - a[0]) / (length || 1), 0, (c[2] - a[2]) / (length || 1)];
  const lift = (p: V, h: number): V => [p[0], p[1] + h, p[2]];
  bar(b, lift(a, 1.05), lift(c, 1.05), 0.1, RAIL);
  for (let i = 0; i <= n; i++) {
    const p: V = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n, a[2] + ((c[2] - a[2]) * i) / n];
    strip(b, p, lift(p, 1.05), along, 0.07, RAIL);
  }
}

/** A square lattice column: four chords laced on each face, sheathed solid at its foot. */
function lattice(b: Builder, x: number, z: number, half: number, ax: typeof U, ay: typeof U, foot: number, top: number, sheath: number, step: number) {
  const c = (i: number, y: number): V => {
    const su = i === 0 || i === 3 ? -half : half, sv = i < 2 ? -half : half;
    return [x + ax.x * su + ay.x * sv, y, z + ax.z * su + ay.z * sv];
  };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    bar(b, c(i, foot), c(i, top), 0.2, STEEL);
    b.quad(c(i, foot), c(j, foot), c(j, foot + sheath), c(i, foot + sheath), BASE);
    const side = i % 2 === 0 ? ax : ay;
    let lean = i % 2;
    for (let y = foot + sheath; y < top - 0.3; y += step, lean++) {
      const hi = Math.min(top, y + step);
      strip(b, c(lean % 2 ? j : i, y), c(lean % 2 ? i : j, hi), [side.x * 0.3, 0.95, side.z * 0.3], 0.14, STEEL);
    }
  }
}

/** The tower: four lattice legs, ties, zigzag stairs with railed landings and the top deck. */
function tower(b: Builder, y0: number, foot: (x: number, z: number) => number, high: boolean) {
  const leg = 2.5, gap = high ? 0.75 : 1.5;
  const legs: [number, number][] = [[-leg, -leg], [leg, -leg], [leg, leg], [-leg, leg]];
  for (const [u, v] of legs) {
    const [x, , z] = at(u, v, 0);
    lattice(b, x, z, 0.6, U, W, foot(x, z), y0 + TOP_DECK - 0.3, 4, high ? 1.2 : 2.4);
  }
  // Ties at each landing, and one long brace a bay on every face.
  const ties = [4, 7.8, ...LEVELS];
  for (let k = 0; k < ties.length; k++) {
    for (let i = 0; i < 4; i++) {
      const [u, v] = legs[i], [u1, v1] = legs[(i + 1) % 4];
      bar(b, at(u, v, y0 + ties[k] - 0.2), at(u1, v1, y0 + ties[k] - 0.2), 0.2, STEEL);
      if (k + 1 < ties.length) {
        const flip = (i + k) % 2 === 0;
        bar(b, at(flip ? u : u1, flip ? v : v1, y0 + ties[k]), at(flip ? u1 : u, flip ? v1 : v, y0 + ties[k + 1]), 0.14, STEEL);
      }
    }
  }
  // Stairs spiral outside the legs, a landing projecting at each corner (estimated layout).
  const out = 4, end = 3.1;
  const corners: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const landing = (corner: number, h: number) => {
    const [su, sv] = corners[corner % 4];
    const u0 = su * 2.6, u1 = su * 5, v0 = sv * 2.6, v1 = sv * 5;
    slab(b, [at(u0, v0, 0), at(u1, v0, 0), at(u1, v1, 0), at(u0, v1, 0)], y0 + h, 0.55, STEEL, STEEL_DARK);
    railing(b, at(u1, v0, y0 + h), at(u1, v1, y0 + h), gap);
    railing(b, at(u0, v1, y0 + h), at(u1, v1, y0 + h), gap);
  };
  for (let k = 0; k + 1 < LEVELS.length; k++) {
    const [au, av] = corners[k % 4], [cu, cv] = corners[(k + 1) % 4];
    // The flight runs along one face, from this corner to the next.
    const alongU = av === cv;
    const lo: [number, number] = alongU ? [au * end, av * out] : [au * out, av * end];
    const hi: [number, number] = alongU ? [cu * end, cv * out] : [cu * out, cv * end];
    const half = 0.65, off: [number, number] = alongU ? [0, half] : [half, 0];
    const lower = y0 + LEVELS[k], upper = y0 + LEVELS[k + 1];
    const p = [
      at(lo[0] - off[0], lo[1] - off[1], lower), at(lo[0] + off[0], lo[1] + off[1], lower),
      at(hi[0] + off[0], hi[1] + off[1], upper), at(hi[0] - off[0], hi[1] - off[1], upper),
    ];
    b.quad(p[0], p[1], p[2], p[3], STEEL_DARK);
    for (const [from, to] of [[p[0], p[3]], [p[1], p[2]]]) {
      bar(b, from, to, 0.3, STEEL);
      railing(b, from, to, gap);
    }
    landing(k, LEVELS[k]);
  }
  // The top deck.
  const t = 4, deck = [at(-t, -t, 0), at(t, -t, 0), at(t, t, 0), at(-t, t, 0)];
  slab(b, deck, y0 + TOP_DECK, 0.7, STEEL, STEEL_DARK);
  for (let i = 0; i < 4; i++) {
    const from = deck[i], to = deck[(i + 1) % 4];
    railing(b, [from[0], y0 + TOP_DECK, from[2]], [to[0], y0 + TOP_DECK, to[2]], gap);
  }
  // The dark enclosure inside the legs at bridge level.
  const r = 1.7;
  slab(b, [at(-r, -r, 0), at(r, -r, 0), at(r, r, 0), at(-r, r, 0)], y0 + CHORD, CHORD - DECK, STEEL_DARK, ROOM);
  // The north-west arm: a deck at bridge height on struts, with the long stair up from it.
  const arm = 11.8;
  slab(b, [at(-12, -1.1, 0), at(-8.6, -1.1, 0), at(-8.6, 1.1, 0), at(-12, 1.1, 0)], y0 + arm, 0.45, STEEL, STEEL_DARK);
  for (const v of [-1.1, 1.1]) {
    bar(b, at(-8.8, v, y0 + arm), at(-3.1, v, y0 + 18.6), 0.35, STEEL);
    railing(b, at(-8.8, v, y0 + arm), at(-3.1, v, y0 + 18.6), gap);
    railing(b, at(-12, v, y0 + arm), at(-8.8, v, y0 + arm), gap);
    const [x, , z] = at(-12, v, 0);
    bar(b, [x, foot(x, z), z], at(-11.8, v, y0 + arm), 0.4, STEEL);
    bar(b, at(-3.1, v, y0 + 1), at(-11.6, v, y0 + arm - 0.3), 0.3, STEEL);
    bar(b, at(-3.1, v, y0 + 7.8), at(-8.6, v, y0 + arm - 0.3), 0.2, STEEL);
  }
  b.quad(at(-8.8, -1.1, y0 + arm), at(-8.8, 1.1, y0 + arm), at(-3.1, 1.1, y0 + 18.6), at(-3.1, -1.1, y0 + 18.6), STEEL_DARK);
  // The landing the long stair arrives on, between the legs, railed on its other three sides.
  const top = y0 + 18.6, back = -1.7;
  slab(b, [at(-3.2, -1.2, 0), at(back, -1.2, 0), at(back, 1.2, 0), at(-3.2, 1.2, 0)], top, 0.4, STEEL, STEEL_DARK);
  for (const v of [-1.2, 1.2]) railing(b, at(-3.2, v, top), at(back, v, top), gap);
  railing(b, at(back, -1.2, top), at(back, 1.2, top), gap);
}

/**
 * The cauldron on the top deck: a flaring cup, rose to the west and blue to the east, with a tall
 * blade rising from its east lip. Its own piece: it is the part a move would take away.
 */
function cauldron(b: Builder, y0: number, high: boolean) {
  const n = high ? 16 : 10;
  // [height, radius, eastward shift]: the stem, then the cup opening and leaning east.
  const profile: [number, number, number][] = [[TOP_DECK, 0.8, 0], [34.2, 0.8, 0], [35.2, 1.6, 0.2], [36.7, 2.2, 0.35]];
  const ring = (k: number, i: number): V => {
    const [h, r, s] = profile[k], a = (i / n) * Math.PI * 2;
    // The lip rises towards the blade.
    const lip = k === profile.length - 1 ? 0.5 * Math.cos(a) : 0;
    return [CENTRE.x + s + Math.cos(a) * r, y0 + h + lip, CENTRE.z + Math.sin(a) * r];
  };
  for (let k = 0; k + 1 < profile.length; k++)
    for (let i = 0; i < n; i++) {
      const east = Math.cos(((i + 0.5) / n) * Math.PI * 2) > 0.3;
      b.quad(ring(k, i), ring(k, i + 1), ring(k + 1, i + 1), ring(k + 1, i), k === 0 ? STEEL : east ? BLUE : ROSE);
    }
  // The inside, seen from above.
  const floor: V = [CENTRE.x + 0.2, y0 + 35.4, CENTRE.z];
  for (let i = 0; i < n; i++) b.tri(floor, ring(3, i + 1), ring(3, i), BLUE);
  // A broad fin, seen full from the south and north, with a little depth at its root.
  const x = CENTRE.x + 0.35, z = CENTRE.z;
  const root: V = [x + 0.5, y0 + 35.3, z], shoulder: V = [x + 2.4, y0 + 36.8, z], tip: V = [x + 3.5, y0 + TIP, z];
  for (const [side, color] of [[-0.35, BLUE], [0.35, BLUE]] as const) {
    const mid: V = [x + 1.6, y0 + 36.5, z + side];
    b.tri(root, shoulder, mid, color);
    b.tri(mid, shoulder, tip, color);
    b.tri(root, mid, tip, ROSE);
  }
}

/** The box-truss footbridge from the tower over Capitol Avenue. */
function span(b: Builder, y0: number, high: boolean) {
  const z0 = BRIDGE_Z - BRIDGE_HALF, z1 = BRIDGE_Z + BRIDGE_HALF;
  const lo = y0 + DECK, hi = y0 + CHORD;
  slab(b, [[BRIDGE_X0, 0, z0], [BRIDGE_X1, 0, z0], [BRIDGE_X1, 0, z1], [BRIDGE_X0, 0, z1]], lo + 0.25, 0.55, STEEL_DARK, STEEL);
  const bays = 12, pitch = (BRIDGE_X1 - BRIDGE_X0) / bays;
  for (const z of [z0, z1]) {
    bar(b, [BRIDGE_X0, hi - 0.15, z], [BRIDGE_X1, hi - 0.15, z], 0.35, STEEL);
    bar(b, [BRIDGE_X0, lo + 1.35, z], [BRIDGE_X1, lo + 1.35, z], 0.12, RAIL);
    for (let i = 0; i <= bays; i++) {
      const x = BRIDGE_X0 + i * pitch;
      bar(b, [x, lo, z], [x, hi, z], 0.22, STEEL);
      if (i < bays) bar(b, [x, lo + 0.2, z], [x + pitch, hi - 0.2, z], 0.18, STEEL);
    }
    // The dense upright infill.
    const gap = high ? 1.1 : 2.2;
    for (let x = BRIDGE_X0 + gap; x < BRIDGE_X1; x += gap) strip(b, [x, lo, z], [x, hi, z], [1, 0, 0], 0.07, RAIL);
  }
  for (let i = 0; i <= bays; i++) {
    const x = BRIDGE_X0 + i * pitch;
    bar(b, [x, hi - 0.15, z0], [x, hi - 0.15, z1], 0.2, STEEL);
  }
}

/** One flat ring in an x–y plane. */
function hoop(b: Builder, cx: number, cy: number, z: number, high: boolean) {
  const n = high ? 32 : 20, outer = 2.5, inner = 2.05;
  const p = (r: number, i: number, dz: number): V => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z + dz];
  };
  for (let i = 0; i < n; i++) {
    b.quad(p(inner, i, 0), p(outer, i, 0), p(outer, i + 1, 0), p(inner, i + 1, 0), GOLD);
    b.quad(p(outer, i, -0.1), p(outer, i, 0), p(outer, i + 1, 0), p(outer, i + 1, -0.1), GOLD);
  }
}

/** Stroke letters in a unit-wide cell, x-height 0.65, capitals and figures 1. */
const GLYPHS: Record<string, [number, number, number, number][]> = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.2, 0.35, 0.8, 0.35]],
  t: [[0.35, 0.9, 0.35, 0.08], [0.35, 0.08, 0.75, 0], [0.1, 0.65, 0.7, 0.65]],
  l: [[0.4, 1, 0.4, 0]],
  a: [[0.1, 0.55, 0.45, 0.65], [0.45, 0.65, 0.8, 0.55], [0.8, 0.65, 0.8, 0], [0.8, 0.35, 0.15, 0.28], [0.15, 0.28, 0.15, 0.05], [0.15, 0.05, 0.8, 0.08]],
  n: [[0.15, 0, 0.15, 0.65], [0.15, 0.5, 0.5, 0.65], [0.5, 0.65, 0.8, 0.5], [0.8, 0.5, 0.8, 0]],
  '1': [[0.2, 0.75, 0.55, 1], [0.55, 1, 0.55, 0]],
  '9': [[0.85, 0.7, 0.5, 0.5], [0.5, 0.5, 0.15, 0.7], [0.15, 0.7, 0.25, 0.95], [0.25, 0.95, 0.65, 1], [0.65, 1, 0.85, 0.7], [0.85, 0.7, 0.75, 0.15], [0.75, 0.15, 0.3, 0]],
  '6': [[0.75, 1, 0.3, 0.8], [0.3, 0.8, 0.15, 0.3], [0.15, 0.3, 0.35, 0.02], [0.35, 0.02, 0.75, 0.05], [0.75, 0.05, 0.85, 0.35], [0.85, 0.35, 0.55, 0.52], [0.55, 0.52, 0.17, 0.4]],
};

/** Five uncoloured pale-gold rings on each face of the bridge, part of the structure. */
function rings(b: Builder, y0: number, high: boolean) {
  for (const side of [-1, 1]) {
    const z = BRIDGE_Z + side * (BRIDGE_HALF + 0.35);
    // Lower rings sit a few centimetres proud, so the interlocks never flicker.
    RINGS.forEach(([x, h], i) => hoop(b, x, y0 + h, z + side * (i > 2 ? 0.14 : 0), high));
  }
}

/** "Atlanta 1996" on the bridge's south face by the tower, the face the photographs show. */
function lettering(b: Builder, y0: number) {
  const z = BRIDGE_Z + BRIDGE_HALF + 0.3, base = y0 + 12.7, size = 1.5, cell = 0.7;
  let x = 331.4;
  for (const letter of 'Atlanta 1996') {
    const width = letter === 'l' ? 0.35 : letter === ' ' ? 0.45 : cell;
    const left = x - (letter === 'l' ? 0.2 : 0);
    for (const [ax, ay, cx, cy] of GLYPHS[letter] ?? []) {
      const dx = (cx - ax) * cell, dy = (cy - ay) * size, len = Math.hypot(dx, dy);
      strip(b, [left + ax * cell, base + ay * size, z], [left + cx * cell, base + cy * size, z], [-dy / len, dx / len, 0], 0.24, GOLD);
    }
    x += width + 0.06;
  }
}

/**
 * The 1996 Olympic cauldron tower and its rings bridge (Siah Armajani), at Capitol Avenue and
 * Fulton Street, where they stand as of December 2026 (docs/landmarks/olympic-cauldron.md).
 * Heights and the bridge's run are from the April 2019 lidar; members, stairs, rings and the
 * cauldron's shape are estimated from photographs. At night only the cauldron's bowl glows, lit from
 * the top deck as the architect's 2022 dusk photograph of the Convocation Center shows it: no flame,
 * and the tower, bridge and rings stay dark. Geometry is in City x and z; the group sets the height
 * datum.
 */
export function createOlympicCauldron(buildings: VBuilding[], grid: GroundGrid, quality: 'low' | 'high' | undefined = 'high') {
  if (!buildings.some((b) => b.id === olympicCauldronId)) return null;
  const ground = (x: number, z: number) => grid.sample(x, z);
  const y0 = ground(CENTRE.x, CENTRE.z);
  if (y0 === null || !Number.isFinite(y0)) return null;
  const foot = (x: number, z: number) => {
    const y = ground(x, z);
    return (y !== null && Number.isFinite(y) ? Math.min(y, y0) : y0) - 0.35;
  };
  const high = quality !== 'low';
  const group = new Group();
  group.name = 'Olympic cauldron tower';
  group.position.y = -grid.manifest.vertical.sceneZeroNavd88M;
  // One mesh each for the tower, the span and the far pier: the white placeholder boxes each mesh,
  // so a single mesh would stand there as a solid wall across the avenue. Batching rejoins them.
  const part = (name: string, draw: (b: Builder) => void): Mesh => {
    const b = new Builder();
    draw(b);
    const mesh = new Mesh(b.geometry(), new StaticLandmarkMaterial());
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const pier = (b: Builder, x: number) => lattice(b, x, BRIDGE_Z, 1.1, { x: 1, z: 0 }, { x: 0, z: 1 }, foot(x, BRIDGE_Z), y0 + DECK - 0.2, 3.5, high ? 1.2 : 2.4);
  part('Cauldron tower', (b) => {
    tower(b, y0, foot, high);
    pier(b, PIERS_X[0]);
  });
  // Its own mesh so the night glow reaches the cauldron alone. It stands on the tower mesh's box.
  const bowl = part('Cauldron', (b) => cauldron(b, y0, high));
  bowl.material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive: '#ff9c48', emissiveIntensity: 0 });
  bowl.castShadow = bowl.receiveShadow = !lampShadowsOff;
  // Its piers are other meshes, so say it is carried: the white placeholder would drop it.
  part('Rings bridge', (b) => {
    span(b, y0, high);
    rings(b, y0, high);
    lettering(b, y0);
  }).userData.carried = true;
  part('Rings bridge east pier', (b) => pier(b, PIERS_X[1]));
  return {
    group,
    buildings: buildings.filter((b) => b.id !== olympicCauldronId && b.id !== cauldronBridgeId),
    setNight(night: number) {
      (bowl.material as MeshLambertMaterial).emissiveIntensity = night * 0.85;
    },
  };
}
