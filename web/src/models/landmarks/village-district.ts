import { Group, Mesh, ShapeUtils, Vector2 } from 'three';
import { surfaces } from '../../materials';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';
import { edges, faceAt, finishTower, patch, rectangle, span, towerShell, type Tower } from './tower-kit';

/**
 * Three blocks of Buckhead Village District. Plans are metres east and south of 33.8395, -84.380,
 * simplified from the OSM outlines; each model is centred on its own `origin`. Heights are estimates.
 * No shop names or logos.
 */
export const VILLAGE_ORIGINS = { north: [99, 90] as P2, south: [-37, 205] as P2, peachtree: [-9, 90] as P2 };
export const DOME_TOP = 24;

const CREAM = '#ddd4c1', CREAM_DEEP = '#cbc1ad', TRIM = '#eae3d3', ROOF = '#bfbcb4', ROOF_LIGHT = '#d6d4cd';
const GLASS = '#4f6878', WHITE = '#e9e7e2', FRAME = '#343a3d', DOME = '#52788c', POOL = '#5fa3b5';

/** Wound clockwise seen from above, as the tower kit's faces expect. */
function wound(plan: P2[]): P2[] {
  const area = plan.reduce((sum, [x, z], i) => { const [a, b] = plan[(i + 1) % plan.length]; return sum + x * b - a * z; }, 0);
  return area > 0 ? plan : [...plan].reverse();
}

interface Style {
  lo: number; hi: number;
  /** Height of the storefront floor, or 0 for upper storeys only. */
  shop: number;
  /** Upper floor height. */
  storey: number;
  bay: number;
  roof: string;
  /** Share of upper windows lit at night. */
  lit: number;
  wall?: string;
  /** Smooth wall with glazing at the corners and in every third bay: no pilasters. */
  plain?: boolean;
}

/** A cream precast (or plain white) block: shop glazing at the foot, punched windows above, cornices and a parapet. */
function block(t: Tower, low: boolean, outline: P2[], s: Style) {
  const plan = wound(outline), wall = s.wall ?? CREAM;
  t.prism(plan, s.lo, s.hi, wall, s.roof, low ? {} : { wall: surfaces.precast() });
  const upper = s.lo + s.shop, floors = Math.max(0, Math.floor((s.hi - 1 - upper) / s.storey));
  for (const face of edges(plan)) {
    const length = span(face);
    if (length < 4) continue;
    const bays = Math.max(1, Math.round(length / s.bay)), pitch = 1 / bays;
    const pane = (i: number, fill: number, lo: number, hi: number, glow: boolean, out = .08) =>
      patch(t, face, (i + (1 - fill) / 2) * pitch, (i + (1 + fill) / 2) * pitch, lo, hi, out, GLASS, glow);
    if (low) {
      // Half as many bays, one pane each, and the two cornices as a single line.
      const wide = Math.max(1, Math.round(bays / 2));
      for (let i = 0; i < wide; i++) {
        const bay = (fill: number, lo: number, hi: number, glow: boolean) =>
          patch(t, face, (i + (1 - fill) / 2) / wide, (i + (1 + fill) / 2) / wide, lo, hi, .08, GLASS, glow);
        if (s.shop) bay(.82, s.lo + .4, upper - 1.2, true);
        for (let f = 0; f < floors; f++) bay(.66, upper + f * s.storey + .7, upper + (f + 1) * s.storey - .7, t.random() < s.lit);
      }
      patch(t, face, 0, 1, s.hi - 1, s.hi - .55, .3, TRIM);
      patch(t, face, 0, 1, s.hi, s.hi + .7, 0, wall);
      continue;
    }
    for (let i = 0; i < bays; i++) {
      if (s.plain && i % 3 && i !== bays - 1) continue;
      if (s.shop) {
        patch(t, face, (i + .1) * pitch, (i + .9) * pitch, s.lo + .2, upper - 1.1, .05, FRAME);
        pane(i, .72, s.lo + .4, upper - 1.3, true);
      }
      for (let f = 0; f < floors; f++) pane(i, .52, upper + f * s.storey + .7, upper + (f + 1) * s.storey - .6, t.random() < s.lit);
    }
    // Pilasters between the bays, and cornices over the shops and under the parapet.
    for (let i = 0; !s.plain && i <= bays; i++) {
      const c = Math.min(Math.max(i * pitch, .3 / length), 1 - .3 / length);
      patch(t, face, c - .28 / length, c + .28 / length, s.lo, s.hi - 1, .18, TRIM);
    }
    if (s.shop && !s.plain) patch(t, face, 0, 1, upper - .9, upper - .3, .3, TRIM);
    patch(t, face, 0, 1, s.hi - 1, s.hi - .55, .3, TRIM);
    // The parapet stands a little above the roof.
    patch(t, face, 0, 1, s.hi, s.hi + .7, 0, wall);
  }
}

const circle = (x: number, z: number, r: number, sides: number): P2[] =>
  Array.from({ length: sides }, (_, i) => [x + r * Math.cos(i / sides * Math.PI * 2), z + r * Math.sin(i / sides * Math.PI * 2)]);

/** The rounded west corner: two storeys of tall glazing, a glass lantern and a shallow cone. */
function corner(t: Tower, low: boolean, x: number, z: number) {
  const sides = low ? 8 : 16, drum = circle(x, z, 6.2, sides), lantern = circle(x, z, 5.6, sides);
  t.prism(drum, 0, 18, CREAM, ROOF, low ? {} : { wall: surfaces.precast() });
  for (const [i, face] of edges(drum).entries()) {
    const fill = low || i % 3 ? [.08, .92] : [.3, .7];
    patch(t, face, fill[0], fill[1], .5, 5.6, .08, GLASS, true);
    patch(t, face, fill[0], fill[1], 7.6, 14.6, .08, GLASS, i % 2 === 0);
    if (low) continue;
    for (const y of [6, 15.2, 17.2]) patch(t, face, 0, 1, y, y + .7, .3, TRIM);
    patch(t, face, .47, .53, 7.6, 14.6, .12, FRAME);
    patch(t, face, fill[0], fill[1], 11.3, 11.55, .12, FRAME);
  }
  for (const face of edges(lantern)) {
    patch(t, face, 0, 1, 18, 20.4, 0, DOME, true);
    if (!low) patch(t, face, 0, 1, 20.1, 20.5, .12, FRAME);
  }
  for (const [a, b] of edges(lantern)) t.body.tri([a[0], 20.4, a[1]], [x, DOME_TOP, z], [b[0], 20.4, b[1]], DOME);
}

type Origin = keyof typeof VILLAGE_ORIGINS;
const local = (name: Origin) => (plan: P2[]): P2[] => plan.map(([x, z]) => [x - VILLAGE_ORIGINS[name][0], z - VILLAGE_ORIGINS[name][1]]);

/** Each block's footprints, village metres. */
const NORTH = {
  podium: [[20, 123.5], [34, 101], [101, 95], [101, 46], [184.7, 45], [184.7, 131], [113, 132.7], [20, 136]] as P2[],
  bars: [rectangle(104, 48, 170, 71), rectangle(104, 106, 174, 129)],
  wing: [[59, 66], [78, 66], [78, 60], [102, 60], [102, 99], [61, 99]] as P2[],
};
const SOUTH = {
  base: [[-105, 253], [-98, 226], [-13, 225.5], [2, 157], [37.5, 155], [22, 215], [30.6, 219], [19, 254]] as P2[],
  upper: [[[-92, 231], [-14, 231], [-14, 249], [-97, 249]], [[5, 164], [29, 163], [15, 215], [-7, 216]]] as P2[][],
  west: [[-92.8, 210.4], [-59.6, 209.7], [-47.9, 181.5], [-55.9, 159.4], [-71.6, 160.3]] as P2[],
};
const PEACHTREE = [
  [[13.6, 95.8], [.8, 113.2], [-7.3, 137.2], [-60.2, 139.8], [-14.6, 73.6]] as P2[],
  [[8.2, 41.2], [-9.4, 66.2], [19.7, 87.5], [42, 58.1], [42.6, 54.1]] as P2[],
];

function shell(id: string, name: string, plan: P2[], seed: number) {
  return towerShell(`lab:${id}`, name, wound(plan), seed);
}

export function createVillageNorth(low: boolean) {
  const at = local('north');
  const t = shell('village-north', 'Buckhead Village · north block', at(NORTH.podium), 3035);
  block(t, low, at(NORTH.podium), { lo: 0, hi: 13, shop: 6.5, storey: 5.5, bay: low ? 9 : 6, roof: ROOF, lit: .45 });
  for (const bar of NORTH.bars) block(t, low, at(bar), { lo: 13, hi: 30, shop: 0, storey: 3.3, bay: 4.4, roof: ROOF_LIGHT, lit: .3 });
  block(t, low, at(NORTH.wing), { lo: 0, hi: 28, shop: 6.5, storey: 3.4, bay: 4.2, roof: ROOF, lit: .25, wall: CREAM_DEEP });
  const [[x, z]] = at([[20, 129.8]]);
  corner(t, low, x, z);
  if (!low) {
    // The pool deck between the two bars, and roof plant.
    const [a, b] = at([[126, 80], [146, 96]]);
    t.prism(rectangle(a[0], a[1], b[0], b[1]), 13, 13.3, TRIM, POOL);
    for (const [px, pz] of at([[112, 56], [132, 58], [156, 56], [114, 115], [138, 117], [160, 115]])) {
      t.prism(rectangle(px, pz, px + 7, pz + 6), 30, 31.6, ROOF, ROOF);
    }
  }
  return finishTower(t, '#ffbd73', .75);
}

export function createVillageSouth(low: boolean) {
  const at = local('south');
  const t = shell('village-south', 'Buckhead Village · south block', at(SOUTH.base), 3037);
  block(t, low, at(SOUTH.base), { lo: 0, hi: 7, shop: 7, storey: 4, bay: low ? 9 : 5.5, roof: ROOF, lit: 0 });
  for (const plan of SOUTH.upper) block(t, low, at(plan), { lo: 7, hi: 13, shop: 4.6, storey: 4, bay: 4.5, roof: ROOF_LIGHT, lit: 0 });
  block(t, low, at(SOUTH.west), { lo: 0, hi: 9, shop: 6, storey: 3, bay: low ? 8 : 5, roof: ROOF_LIGHT, lit: 0, wall: CREAM_DEEP });
  if (!low) {
    // Terrace umbrellas, as in the dusk photograph.
    for (const [x, z] of at([[-80, 228.5], [-68, 228.5], [-56, 228.5], [-44, 228.5], [-32, 228.5]])) {
      for (const face of edges(circle(x, z, 1.7, 6))) t.body.tri([face[0][0], 9.2, face[0][1]], [x, 9.9, z], [face[1][0], 9.2, face[1][1]], '#f1efe8');
      patch(t, [[x - .1, z], [x + .1, z]], 0, 1, 7, 9.4, 0, FRAME);
    }
  }
  return finishTower(t, '#ffbd73', .75);
}

export function createVillagePeachtree(low: boolean) {
  const at = local('peachtree');
  const t = shell('village-peachtree', 'Buckhead Village · Peachtree shops', at(PEACHTREE[0]), 3039);
  for (const [i, plan] of PEACHTREE.entries()) {
    const local_ = at(plan), hi = i ? 8 : 9;
    block(t, low, local_, { lo: 0, hi, shop: hi - .8, storey: 4, bay: low ? 9 : 5.5, roof: ROOF_LIGHT, lit: 0, wall: WHITE, plain: true });
  }
  if (!low) {
    // The square grid seen on both roofs from the air.
    for (const [i, plan] of PEACHTREE.entries()) {
      const y = (i ? 8 : 9) + .06, p = at(plan);
      for (const offset of [-9, -3, 3, 9]) {
        for (const vertical of [true, false]) {
          const [cx, cz] = i ? at([[15, 62]])[0] : at([[-20, 115]])[0];
          const q: P2[] = vertical ? [[cx + offset, cz - 11], [cx + offset + .25, cz - 11], [cx + offset + .25, cz + 11], [cx + offset, cz + 11]]
            : [[cx - 11, cz + offset], [cx + 11, cz + offset], [cx + 11, cz + offset + .25], [cx - 11, cz + offset + .25]];
          if (!q.every(point => inside(point, p))) continue;
          t.body.quad([q[0][0], y, q[0][1]], [q[3][0], y, q[3][1]], [q[2][0], y, q[2][1]], [q[1][0], y, q[1][1]], CREAM_DEEP);
        }
      }
    }
  }
  return finishTower(t, '#ffbd73', .75);
}

function inside([x, z]: P2, plan: P2[]) {
  let odd = false;
  for (const [[ax, az], [bx, bz]] of edges(plan)) if ((az > z) !== (bz > z) && x < ax + (z - az) / (bz - az) * (bx - ax)) odd = !odd;
  return odd;
}

/** Distant stand-ins: the plain extruded outlines, one draw each. */
function far(name: string, origin: Origin, parts: [P2[], number, number][]) {
  const b = new Builder(), at = local(origin);
  const wall = name.includes('Peachtree') ? WHITE : CREAM;
  for (const [outline, lo, hi] of parts) {
    const plan = wound(at(outline));
    for (const face of edges(plan)) b.quad(faceAt(face, 0, lo), faceAt(face, 0, hi), faceAt(face, 1, hi), faceAt(face, 1, lo), wall);
    for (const [i, j, k] of ShapeUtils.triangulateShape(plan.map(([x, z]) => new Vector2(x, z)), [])) {
      b.tri([plan[i][0], hi, plan[i][1]], [plan[k][0], hi, plan[k][1]], [plan[j][0], hi, plan[j][1]], ROOF_LIGHT);
    }
  }
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = `${name} (far)`;
  group.add(mesh);
  return group;
}
export const createVillageNorthFar = () => far('Village north', 'north', [[NORTH.podium, 0, 13], ...NORTH.bars.map(p => [p, 13, 30] as [P2[], number, number]), [NORTH.wing, 0, 28]]);
export const createVillageSouthFar = () => far('Village south', 'south', [[SOUTH.base, 0, 7], ...SOUTH.upper.map(p => [p, 7, 13] as [P2[], number, number]), [SOUTH.west, 0, 9]]);
export const createVillagePeachtreeFar = () => far('Village Peachtree shops', 'peachtree', PEACHTREE.map((p, i) => [p, 0, i ? 8 : 9] as [P2[], number, number]));
