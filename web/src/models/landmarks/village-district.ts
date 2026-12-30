// @lab-models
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
}

/** A cream precast block: shop glazing at the foot, punched windows above, cornices and a parapet. */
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
      if (s.shop) {
        patch(t, face, (i + .1) * pitch, (i + .9) * pitch, s.lo + .2, upper - 1.1, .05, FRAME);
        pane(i, .72, s.lo + .4, upper - 1.3, true);
      }
      for (let f = 0; f < floors; f++) pane(i, .52, upper + f * s.storey + .7, upper + (f + 1) * s.storey - .6, t.random() < s.lit);
    }
    // Pilasters between the bays, and cornices over the shops and under the parapet.
    for (let i = 0; i <= bays; i++) {
      const c = Math.min(Math.max(i * pitch, .3 / length), 1 - .3 / length);
      patch(t, face, c - .28 / length, c + .28 / length, s.lo, s.hi - 1, .18, TRIM);
    }
    if (s.shop) patch(t, face, 0, 1, upper - .9, upper - .3, .3, TRIM);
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
  /** The five-storey range on Pharr Road: cream stone to the west, red brick to the east. */
  cream: [[-105, 253], [-98, 226], [-41, 222.9], [-41, 253.6]] as P2[],
  brick: [[-41, 253.6], [-41, 222.9], [30.6, 219], [19, 254]] as P2[],
  /** The three-storey arm running north to Buckhead Avenue. */
  arm: [[-13.5, 226], [2, 157], [37.5, 155], [21, 224]] as P2[],
  west: [[-92.8, 210.4], [-59.6, 209.7], [-47.9, 181.5], [-55.9, 159.4], [-71.6, 160.3]] as P2[],
};
const PEACHTREE = [
  [[13.6, 95.8], [.8, 113.2], [-7.3, 137.2], [-60.2, 139.8], [-14.6, 73.6]] as P2[],
  [[8.2, 41.2], [-9.4, 66.2], [19.7, 87.5], [42, 58.1], [42.6, 54.1]] as P2[],
];

function shell(id: string, name: string, plan: P2[], seed: number) {
  return towerShell(`lab:${id}`, name, wound(plan), seed);
}

const TIMBER = '#5a4334', METAL = '#3f4348', BRICK = '#a9624c', SAGE = '#3f6b55', TAUPE = '#857a6b';

export function createVillageNorth(low: boolean) {
  const at = local('north');
  const t = shell('village-north', 'Buckhead Village · north block', at(NORTH.podium), 3035);
  const podium = wound(at(NORTH.podium));
  mass(t, low, podium, 0, 14, CREAM);
  const [drumFoot, tip, bendWest, bendNorth, northWest, northEast, southEast, middle, drumSouth] =
    at([[20, 123.5], [34, 101], [101, 95], [101, 95], [101, 46], [184.7, 45], [184.7, 131], [113, 132.7], [20, 136]]);

  /** Shopfronts below, one rank of tall two-storey windows between pilasters above (the District's rhythm). */
  const range = (f: Frontage, s0: number, s1: number, count: number) => {
    f.openings(low, s0, s1, count, .74, .3, 4.8, low ? 0 : 1);
    f.openings(low, s0, s1, count, .58, 6.4, 12, low ? 0 : 1, low ? 0 : 10.2);
    if (low) return;
    for (let i = 0; i <= count; i++) {
      const c = s0 + i * (s1 - s0) / count;
      f.draw(c - .4 / f.length, c + .4 / f.length, 0, 13.2, .2, TRIM);
    }
    f.draw(s0, s1, 5.3, 6, .34, TRIM);
    f.draw(s0, s1, 12.7, 13.3, .34, TRIM);
  };
  /** An arched lobby entrance under a glass canopy. */
  const portal = (f: Frontage, c: number) => {
    const half = 3.2 / f.length;
    f.draw(c - half, c + half, 0, 7.4, .12, FRAME);
    f.draw(c - half * .8, c + half * .8, 0, 7, .16, GLASS, true);
    f.arch(c, 3.2, 7.4, .12, FRAME, low ? 4 : 10);
    if (!low) f.awning(c - half * 1.25, c + half * 1.25, 5.6, '#7f99a6', 3);
  };

  // Buckhead Avenue, west to east: the stone range, a restaurant under a timber canopy with glass
  // above, the arched lobby, stone again and a dark metal end.
  const avenue = frontage(t, podium, drumSouth, middle);
  range(avenue, .06, .54, 8);
  avenue.openings(low, .56, .99, 5, .86, .3, 4.4, low ? 0 : 2);
  avenue.openings(low, .56, .99, 3, .97, 7, 12.6, low ? 0 : 4, low ? 0 : 9.8, false);
  avenue.awning(.555, .995, 6, TIMBER, 2.4);
  const east = frontage(t, podium, middle, southEast);
  range(east, .02, .24, 3);
  portal(east, .36);
  range(east, .48, .7, 3);
  east.draw(.72, 1, 0, 14.7, .06, METAL);
  east.openings(low, .73, .99, 4, .7, .4, 4.8);
  east.openings(low, .73, .99, 4, .7, 6.4, 12.4, low ? 0 : 1, low ? 0 : 9.4, false);

  // North Fulton Drive: dark storefronts to the south, then the arched garage mouth with small openings above.
  const fulton = frontage(t, podium, southEast, northEast);
  fulton.openings(low, .03, .36, 5, .84, .3, 10, low ? 0 : 2, low ? 0 : 5.4);
  fulton.draw(.45, .59, 0, 5.2, .12, FRAME);
  fulton.arch(.52, 6, 5.2, .12, FRAME, low ? 4 : 10, 2.2);
  fulton.openings(low, .42, .62, 4, .5, 9, 10.8, 0, 0, false);
  range(fulton, .66, .98, 5);

  // East Paces Ferry side: the same stone range round a second arched entrance, with awnings.
  const paces = frontage(t, podium, northEast, northWest);
  range(paces, .02, .36, 4);
  portal(paces, .48);
  range(paces, .6, .98, 4);
  if (!low) for (const c of [.66, .76, .86]) paces.awning(c, c + .06, 5, AWNING, 1.2);

  // Bolling Way side and the west tip: the stone range with dark canopies at the shopfronts.
  const way = frontage(t, podium, bendWest, tip);
  range(way, .02, .98, 9);
  if (!low) for (const c of [.14, .46, .78]) way.awning(c, c + .1, 5, FRAME, 1.4);
  range(frontage(t, podium, tip, drumFoot), .02, .98, 3);
  range(frontage(t, podium, northWest, bendNorth), .02, .98, 6);

  for (const bar of NORTH.bars) block(t, low, at(bar), { lo: 14, hi: 30, shop: 0, storey: 3.5, bay: 4.4, roof: ROOF_LIGHT, lit: .3 });
  // The side wing: brick shopfronts, stone piers and blue-green glass above.
  const wing = wound(at(NORTH.wing));
  block(t, low, wing, { lo: 0, hi: 28, shop: 5.5, storey: 3.5, bay: low ? 8 : 4.4, roof: ROOF, lit: .25, wall: CREAM_DEEP });
  for (const face of edges(wing)) if (span(face) > 8) patch(t, face, 0, 1, 0, 1.2, .2, BRICK);
  const [[x, z]] = at([[20, 129.8]]);
  corner(t, low, x, z);
  if (!low) {
    // The pool deck between the two bars, and roof plant.
    const [a, b] = at([[126, 80], [146, 96]]);
    t.prism(rectangle(a[0], a[1], b[0], b[1]), 14, 14.3, TRIM, POOL);
    for (const [px, pz] of at([[112, 56], [132, 58], [156, 56], [114, 115], [138, 117], [160, 115]])) {
      t.prism(rectangle(px, pz, px + 7, pz + 6), 30, 31.6, ROOF, ROOF);
    }
  }
  return finishTower(t, '#ffbd73', .75);
}

export function createVillageSouth(low: boolean) {
  const at = local('south');
  const t = shell('village-south', 'Buckhead Village · south block', at(SOUTH.cream), 3037);
  const cream = wound(at(SOUTH.cream)), brick = wound(at(SOUTH.brick)), arm = wound(at(SOUTH.arm)), west = wound(at(SOUTH.west));
  mass(t, low, cream, 0, 22, CREAM);
  mass(t, low, brick, 0, 22, BRICK, surfaces.brick());
  mass(t, low, arm, 0, 13, TAUPE);
  mass(t, low, west, 0, 9, CREAM_DEEP);

  /** Ground shops and four floors of wide dark windows in a masonry grid. */
  const grid = (f: Frontage, s0: number, s1: number, count: number, pier: string) => {
    f.openings(low, s0, s1, count, .82, .3, 4.6, low ? 0 : 1);
    for (let floor = 0; floor < 4; floor++) f.openings(low, s0, s1, low ? Math.ceil(count / 2) : count, .74, 6 + floor * 4, 8.9 + floor * 4, low ? 0 : 1, 0, floor % 2 === 0 && !low);
    if (low) return;
    for (let i = 0; i <= count; i++) {
      const c = s0 + i * (s1 - s0) / count;
      f.draw(c - .35 / f.length, c + .35 / f.length, 0, 21.6, .18, pier);
    }
    f.draw(s0, s1, 4.9, 5.5, .3, TRIM);
    f.draw(s0, s1, 21, 21.6, .3, TRIM);
  };
  const [sw, mid, se, ne, nw] = at([[-105, 253], [-41, 253.6], [19, 254], [30.6, 219], [-98, 226]]);
  const [seam] = at([[-41, 222.9]]);
  const pharrWest = frontage(t, cream, sw, mid);
  grid(pharrWest, .01, .9, 9, TRIM);
  // The narrow glass stair between the stone and the brick.
  pharrWest.draw(.91, 1, 0, 23.4, .3, FRAME);
  pharrWest.draw(.92, .99, .3, 23, .36, GLASS, true);
  if (!low) for (const c of [.62, .72, .82]) pharrWest.awning(c, c + .07, 4.8, SAGE, 1.3);
  grid(frontage(t, brick, mid, se), .01, .99, 9, BRICK);
  // The other faces of the tall range, seen less often: the same windows, mostly blank to the east.
  grid(frontage(t, cream, nw, seam), .02, .98, 7, TRIM);
  grid(frontage(t, cream, sw, nw), .05, .95, 4, TRIM);
  grid(frontage(t, brick, seam, ne), .02, .98, 8, BRICK);
  const blank = frontage(t, brick, ne, se);
  blank.openings(low, .1, .35, 2, .6, 6, 8.9, 0, 0, false);
  blank.openings(low, .1, .35, 2, .6, 14, 16.9, 0, 0, false);

  // The arm: a tall dark storefront and two floors over it, with cornices.
  const [armSW, armNW, armNE, armSE] = at([[-13.5, 226], [2, 157], [37.5, 155], [21, 224]]);
  for (const [from, to, count] of [[armNW, armNE, 6], [armSW, armNW, 12]] as [P2, P2, number][]) {
    const f = frontage(t, arm, from, to);
    f.openings(low, .03, .97, count, .8, .3, 4.8, low ? 0 : 1);
    f.openings(low, .03, .97, count, .6, 6, 8.2, low ? 0 : 1, 0, false);
    f.openings(low, .03, .97, count, .6, 9.4, 11.6, low ? 0 : 1, 0, false);
    if (!low) for (const y of [5.3, 8.6, 12.2]) f.draw(0, 1, y, y + .45, .28, TRIM);
  }
  // Toward Buckhead Way the arm is mostly blank wall.
  frontage(t, arm, armNE, armSE).openings(low, .05, .4, 4, .55, 6, 8.2, 0, 0, false);

  // The western shops: two storeys of stone with tall windows and dark awnings.
  const points = at(SOUTH.west);
  points.forEach((from, i) => {
    const f = frontage(t, west, from, points[(i + 1) % points.length]);
    const count = Math.max(1, Math.round(f.length / 6));
    f.openings(low, .04, .96, count, .7, .3, 6.2, low ? 0 : 1, low ? 0 : 4.4);
    if (!low) f.awning(.1, .9, 7.4, FRAME, .8);
  });
  return finishTower(t, '#ffbd73', .75);
}

const BLACK = '#2c2d30', TAN = '#b9ac96', LATTICE = '#d8d6d1', AWNING = '#9b2f35', BLADE = '#4f7a68';

type Frontage = ReturnType<typeof frontage>;

/** A block's plain walls, roof and parapet; the frontages add everything else. */
function mass(t: Tower, low: boolean, plan: P2[], lo: number, hi: number, wall: string, surface = surfaces.precast()) {
  t.prism(plan, lo, hi, wall, ROOF_LIGHT, low ? {} : { wall: surface });
  for (const face of edges(plan)) {
    patch(t, face, 0, 1, hi, hi + .7, 0, wall);
    if (!low) patch(t, face, 0, 1, hi + .45, hi + .7, .14, TRIM);
  }
}

/** One face of a block, addressed from `from` to `to` whichever way the plan runs. */
function frontage(t: Tower, plan: P2[], from: P2, to: P2) {
  const same = ([x, z]: P2, [a, b]: P2) => Math.abs(x - a) < 1e-6 && Math.abs(z - b) < 1e-6;
  const face = edges(plan).find(([p, q]) => (same(p, from) && same(q, to)) || (same(p, to) && same(q, from)))!;
  const flip = !same(face[0], from), length = span(face);
  const range = (s0: number, s1: number) => flip ? [1 - s1, 1 - s0] : [s0, s1];
  const draw = (s0: number, s1: number, lo: number, hi: number, out: number, color: string, lit = false) => {
    const [a, b] = range(s0, s1);
    patch(t, face, a, b, lo, hi, out, color, lit);
  };
  return {
    draw,
    /** `count` openings between s0 and s1, each `fill` of its bay, lit at night. High adds a frame, mullions and a transom. */
    openings(low: boolean, s0: number, s1: number, count: number, fill: number, lo: number, hi: number, mullions = 0, transom = 0, glow = true) {
      const bay = (s1 - s0) / count;
      for (let i = 0; i < count; i++) {
        const a = s0 + (i + (1 - fill) / 2) * bay, b = a + fill * bay;
        if (!low) draw(a - .18 / length, b + .18 / length, lo, hi + .18, .06, FRAME);
        draw(a, b, lo, hi, .1, GLASS, glow);
        if (low) continue;
        for (let m = 1; m <= mullions; m++) {
          const c = a + (b - a) * m / (mullions + 1);
          draw(c - .06 / length, c + .06 / length, lo, hi, .14, FRAME);
        }
        if (transom) draw(a, b, transom, transom + .14, .14, FRAME);
      }
    },
    /** A sloped awning or canopy reaching `reach` metres out, both sides drawn. */
    awning(s0: number, s1: number, y: number, color = AWNING, reach = 1.3) {
      const [a, b] = range(s0, s1);
      const q = [faceAt(face, a, y - reach * .5, reach), faceAt(face, a, y, .2), faceAt(face, b, y, .2), faceAt(face, b, y - reach * .5, reach)];
      t.body.quad(q[0], q[1], q[2], q[3], color);
      t.body.quad(q[3], q[2], q[1], q[0], color);
    },
    /** A round-headed (or, with a smaller `rise`, flattened) arch `half` metres each side of `c`. */
    arch(c: number, half: number, y: number, out: number, color: string, sides: number, rise = half) {
      const [m] = range(c, c);
      const at = (i: number) => faceAt(face, m - half / length * Math.cos(i / sides * Math.PI), y + rise * Math.sin(i / sides * Math.PI), out);
      for (let i = 0; i < sides; i++) t.body.tri(faceAt(face, m, y, out), at(i), at(i + 1), color);
    },
    length,
  };
}

export function createVillagePeachtree(low: boolean) {
  const at = local('peachtree');
  const t = shell('village-peachtree', 'Buckhead Village · Peachtree shops', at(PEACHTREE[0]), 3039);
  const south = wound(at(PEACHTREE[0])), north = wound(at(PEACHTREE[1]));
  mass(t, low, south, 0, 9, CREAM);
  mass(t, low, north, 0, 8, WHITE);
  const [tip, paseoWest, paseoEast, kink, bollingSouth] = at([[-60.2, 139.8], [-14.6, 73.6], [13.6, 95.8], [.8, 113.2], [-7.3, 137.2]]);

  // South wedge, Peachtree Road: glazed cream stone, a black-painted run, then tan stone.
  const road = frontage(t, south, tip, paseoWest);
  road.openings(low, .01, .45, 5, .8, .3, 6.6, low ? 0 : 2, 4.6);
  road.draw(.45, .8, 0, 9.5, .03, BLACK);
  road.draw(.8, 1, 0, 9, .03, TAN);
  road.openings(low, .46, .59, 2, .5, .4, 5.6);
  road.openings(low, .59, .66, 1, .7, 0, 5, 1, 3.6);
  road.openings(low, .66, .79, 3, .45, .4, 5.6);
  road.openings(low, .81, .99, 3, .6, .4, 5.4, low ? 0 : 1);
  if (!low) {
    // Sconces on the black piers, and the dark canopy over the tan run's door.
    for (const c of [.466, .525, .59, .66, .703, .747, .793]) road.draw(c - .22 / road.length, c + .22 / road.length, 3.2, 4, .2, '#ffd9a0', true);
    road.draw(.86, .94, 5.6, 6.1, .9, BLACK);
  }
  // The south end, on Buckhead Avenue: tall paired windows.
  frontage(t, south, tip, bollingSouth).openings(low, .02, .98, 6, .66, .4, 6.4, low ? 0 : 1, 4.6);
  // Bolling Way: shop windows with upper lights, a cornice and red awnings toward the paseo.
  for (const [from, to, count] of [[paseoEast, kink, 3], [kink, bollingSouth, 4]] as [P2, P2, number][]) {
    const way = frontage(t, south, from, to);
    way.openings(low, .03, .97, count, .66, .3, 4.3, low ? 0 : 1);
    way.openings(low, .03, .97, count, .56, 5.3, 7.5, low ? 0 : 1, 0, false);
    if (!low) {
      way.draw(0, 1, 7.9, 8.3, .3, TRIM);
      for (let i = 0; i <= count; i++) {
        const c = Math.min(Math.max(.03 + i * .94 / count, .4 / way.length), 1 - .4 / way.length);
        way.draw(c - .35 / way.length, c + .35 / way.length, 0, 9, .2, TRIM);
      }
    }
    if (from === paseoEast) for (let i = 0; i < 2; i++) way.awning(.05 + i * .313, .29 + i * .313, 4.9);
  }
  frontage(t, south, paseoWest, paseoEast).openings(low, .05, .95, 5, .55, .3, 4.6, 0, 0);
  // The tall green blade at the glazed south corner.
  t.prism(wound(rectangle(tip[0] - 1.1, tip[1] - .5, tip[0] - .4, tip[1] + .2)), 0, 10.4, BLADE, BLADE);

  // North wedge: the glazed store and tall windows on Peachtree, recessed white bays on Bolling Way.
  const [west, apex, eastSouth, eastNorth] = at([[-9.4, 66.2], [8.2, 41.2], [19.7, 87.5], [42, 58.1]]);
  const nRoad = frontage(t, north, west, apex);
  nRoad.openings(low, .02, .27, 1, .94, .3, 6, low ? 1 : 4, 4.4);
  nRoad.openings(low, .29, .98, 6, .6, .4, 5.8, 0, low ? 0 : 4.6);
  const nWay = frontage(t, north, eastSouth, eastNorth);
  nWay.openings(low, .05, .27, 1, .9, .5, 4.6, low ? 0 : 2);
  nWay.openings(low, .29, .38, 1, .8, 0, 4);
  nWay.openings(low, .44, .96, 3, .55, .4, 5.8, low ? 0 : 1, 4.4);
  // The store facing the paseo: a patterned white screen around one wide window and a door.
  const store = frontage(t, north, west, eastSouth);
  if (!low) store.draw(.04, .97, 1, 7.4, .03, LATTICE);
  store.openings(low, .6, .93, 1, .94, .5, 5, low ? 0 : 2);
  store.openings(low, .36, .46, 1, .8, 0, 4.2);
  return finishTower(t, '#ffbd73', .75);
}

/** Distant stand-ins: the plain extruded outlines, one draw each. */
function far(name: string, origin: Origin, parts: [P2[], number, number][]) {
  const b = new Builder(), at = local(origin);
  for (const [i, [outline, lo, hi]] of parts.entries()) {
    const wall = name.includes('Peachtree') && i ? WHITE : CREAM;
    const plan = wound(at(outline));
    for (const face of edges(plan)) b.quad(faceAt(face, 0, lo), faceAt(face, 0, hi), faceAt(face, 1, hi), faceAt(face, 1, lo), outline === SOUTH.brick ? BRICK : wall);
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
export const createVillageNorthFar = () => far('Village north', 'north', [[NORTH.podium, 0, 14], ...NORTH.bars.map(p => [p, 14, 30] as [P2[], number, number]), [NORTH.wing, 0, 28]]);
export const createVillageSouthFar = () => far('Village south', 'south', [[SOUTH.cream, 0, 22], [SOUTH.brick, 0, 22], [SOUTH.arm, 0, 13], [SOUTH.west, 0, 9]]);
export const createVillagePeachtreeFar = () => far('Village Peachtree shops', 'peachtree', PEACHTREE.map((p, i) => [p, 0, i ? 8 : 9] as [P2[], number, number]));
