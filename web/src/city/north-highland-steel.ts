/**
 * North Highland Steel, 240 N Highland Avenue: a triangle of flats round a pool court. The N Highland
 * front is red brick with grey corrugated balcony bays and an orange entry tower (Street View,
 * November 2025); the trail side is brick at the foot with mustard walls above (Street View,
 * August 2019); the court is pale over brick (listing photos). Height, bay widths, the far north-east
 * faces and most night lighting are estimated. Sources: docs/handoffs/inman-buildings.md.
 */
import { ShapeUtils, Vector2 } from 'three';
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';
import { balcony, balconyBay, brickBay, floorsAt, lettering, segments, STOREY, wall, window, type Ground, type Pane, type Wall } from './inman-kit';
import { outwardSign, seedOf } from './skin-kit';

export const steelId = 'osm:relation:4314932';
/** Four floors at the entry; the street falls about 4 m along the front (estimated). */
export const steelHeight = 17;

const brick = surfaces.brick().colour;
const pale = surfaces.stucco().colour;
const grey = '#8f9496', mustard = '#c39a4c', orange = '#d9774f', rail = '#474c4e', awning = '#8e3a37';
const roofColour = '#b7b4ab', steelBlue = '#2b3f55', signRed = '#8f4a2c';
const PARAPET = .6;

type Face = 'front' | 'trail' | 'end' | 'back' | 'court' | 'deck';
/** Which elevation a footprint edge is, by where its middle stands. */
function faceOf(a: P2, b: P2, hole: boolean): Face {
  const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
  const near = (px: number, pz: number) => Math.hypot(x - px, z - pz) < 3;
  if (hole) return near(2945.5, -955.5) ? 'deck' : 'court';
  if (near(2956, -924.7)) return 'front';
  if (near(2903.3, -950.1) || near(2930.2, -990.2)) return 'trail';
  if (near(2896.5, -907.4)) return 'end';
  return 'back';
}

/** The white street floor: shopfront glass, a wall light by each, and red awnings at the north-east. */
function shops(w: Wall, k: Pane, u0: number, u1: number, roof: number, ground: Ground, awnings: boolean, bay: number) {
  const low = w.low(ground, u0, u1, roof - steelHeight), head = roof - floorsAt(roof, low) * STOREY;
  w.panel(k.mesh, u0, u1, low - 1, head, .07, pale);
  const count = Math.max(1, Math.round((u1 - u0) / 4)), step = (u1 - u0) / count;
  for (let i = 0; i < count; i++) {
    const u = u0 + (i + .5) * step, street = w.low(ground, u - 1, u + 1, low);
    const top = Math.min(head - .3, street + 3);
    if (top - street < 1.4) continue;
    window(w, k, u, step - 1.1, street + .25, top, 5, bay * 8 + i, .1, .55);
    if (i % 2 === 0) w.panel(k.lamps, u - step / 2 - .09, u - step / 2 + .09, street + 2.2, street + 2.5, .16, '#c9a56a');
    if (awnings) {
      const l = u - step * .45, r = u + step * .45, y = top + .15;
      k.mesh.quad(w.p(l, y - .55, 1.5), w.p(r, y - .55, 1.5), w.p(r, y + .2, .1), w.p(l, y + .2, .1), awning);
      w.panel(k.mesh, l, r, y - .82, y - .55, 1.5, awning);
    }
  }
}

/** The entry stands a storey above the roof and carries the building's name on a blade sign. */
function entry(w: Wall, k: Pane, u0: number, u1: number, roof: number, ground: Ground) {
  const low = w.low(ground, u0, u1, roof - steelHeight), floors = floorsAt(roof, low), foot = roof - floors * STOREY;
  w.box(k.mesh, u0, u1, foot, roof + 2.6, -3.5, .45, orange);
  // The part standing above the roof is seen from behind too (u1 before u0 turns the panel round).
  w.panel(k.mesh, u1, u0, roof, roof + 2.6, -3.5, orange);
  for (let f = -1; f < floors; f++) {
    const sill = roof - (f + 1) * STOREY + .5;
    for (const [c, u] of [u0 + (u1 - u0) * .3, u0 + (u1 - u0) * .7].entries())
      window(w, k, u, 1.1, sill, Math.min(roof + 2.1, sill + 2.4), f + 6, c, .49, .2);
  }
  w.panel(k.mesh, u0, u1, low - 1, foot, .08, pale);
  const door = (u0 + u1) / 2, street = w.low(ground, door - 1.5, door + 1.5, low);
  window(w, k, door, 3.2, street, Math.min(foot - .2, street + 2.8), 5, 99, .12, 1);
  w.box(k.mesh, door - 2.4, door + 2.4, Math.min(foot, street + 3.1), Math.min(foot, street + 3.1) + .2, 0, 1.9, rail);
}

/** Where the blade sign hangs, in metres along the front from its west end. */
const signU = (length: number) => length * .465;

function front(w: Wall, k: Pane, roof: number, ground: Ground) {
  const plan = segments(w.length, [['brick', 10], ['bay', 5], ['brick', 9], ['bay', 5], ['brick', 9], ['bay', 5], ['brick', 6],
    ['bay', 4.5], ['entry', 7], ['bay', 4.5], ['brick', 9], ['bay', 5], ['brick', 9], ['bay', 5], ['brick', 9], ['bay', 5], ['brick', 8]] as const);
  plan.forEach(({ kind, u0, u1 }, i) => {
    if (kind === 'entry') return entry(w, k, u0, u1, roof, ground);
    const low = w.low(ground, u0, u1, roof - steelHeight);
    if (kind === 'brick') brickBay(w, k, u0, u1, roof, low, i);
    else balconyBay(w, k, u0, u1, roof, low, i, grey, rail, PARAPET);
    shops(w, k, u0, u1, roof, ground, i >= plan.length - 4, i);
  });
  const u = signU(w.length), top = roof - .4;
  w.box(k.mesh, u - .16, u + .16, top - 7.2, top, .45, 1.95, signRed);
  w.box(k.mesh, u - .16, u + .16, top - 8.6, top - 7.45, .45, 2.9, steelBlue);
}

/** Brick to the first floor, mustard stucco above with grey balcony bays (August 2019 pano). */
function trailSide(w: Wall, k: Pane, roof: number, ground: Ground) {
  const units = Math.max(1, Math.round(w.length / 14));
  const plan = segments(w.length, Array.from({ length: units }, () => [['wall', 4.5], ['bay', 4], ['wall', 4.5]] as const).flat());
  plan.forEach(({ kind, u0, u1 }, i) => {
    const low = w.low(ground, u0, u1, roof - steelHeight), floors = floorsAt(roof, low, 3);
    if (kind === 'wall') w.panel(k.mesh, u0, u1, roof - floors * STOREY, roof + PARAPET, .05, mustard);
    for (let f = 0; f < floorsAt(roof, low); f++) {
      const floorY = roof - (f + 1) * STOREY;
      if (kind === 'wall') window(w, k, (u0 + u1) / 2, 1.7, floorY + .8, floorY + 2.6, f, i);
    }
    if (kind === 'bay') balconyBay(w, k, u0, u1, roof, low, i, grey, rail, PARAPET);
  });
}

function plainSide(w: Wall, k: Pane, roof: number, ground: Ground) {
  if (w.length < 4) return;
  const columns = Math.max(1, Math.round(w.length / 6)), step = w.length / columns;
  for (let c = 0; c < columns; c++) brickBay(w, k, c * step, (c + 1) * step, roof, w.low(ground, c * step, (c + 1) * step, roof - steelHeight), c);
}

/** The court's deck is level: the highest ground inside it (estimated). */
function courtFloor(ring: P2[], ground: Ground, roof: number) {
  return Math.max(...ring.map(([x, z]) => ground(x, z) ?? roof - steelHeight)) + .15;
}

function courtSide(w: Wall, k: Pane, roof: number, deck: number) {
  const floors = floorsAt(roof, deck);
  w.panel(k.mesh, 0, w.length, roof - floors * STOREY, roof + PARAPET, .05, pale);
  const columns = Math.max(1, Math.round(w.length / 4.6)), step = w.length / columns;
  for (let c = 0; c < columns; c++) for (let f = 0; f < floors; f++) {
    const floorY = roof - (f + 1) * STOREY, u = (c + .5) * step;
    if (c % 3 === 1) {
      window(w, k, u, 2, floorY + .12, floorY + 2.5, f, c);
      if (k.high) balcony(w, k.mesh, true, u - 1.4, u + 1.4, floorY + .1, rail, .8);
    } else window(w, k, u, 1.6, floorY + .8, floorY + 2.6, f, c);
  }
}

/** The parking deck that closes the court's east end. Its painted mural is an artwork and is left out. */
function deckSide(w: Wall, k: Pane, roof: number, deck: number) {
  w.panel(k.mesh, 0, w.length, deck, roof + PARAPET, .05, surfaces.precast().colour);
  for (let y = deck + 1.2; y + 1.4 < roof; y += 3) w.panel(k.mesh, .6, w.length - .6, y, y + 1.4, .09, '#3d4245');
}

/** Pool, brick patio, lawn corner and the orange umbrellas, laid on the court's level deck. */
function court(mesh: Builder, lamps: Builder, ring: P2[], deck: number, high: boolean) {
  const flat = (plan: P2[], y: number, colour: string, target = mesh) => {
    for (const t of ShapeUtils.triangulateShape(plan.map(([x, z]) => new Vector2(x, z)), [])) {
      const [a, b, c] = t.map(i => [plan[i][0], y, plan[i][1]]);
      target.tri(a, c, b, colour);
    }
  };
  flat(ring, deck, '#a4604d');
  // Plan along the court's long axis, south-west to north-east.
  const at = (u: number, v: number): P2 => [2932 + u * .72 + v * .69, -944 - u * .69 + v * .72];
  const oval = (u: number, v: number, a: number, b: number) =>
    Array.from({ length: 12 }, (_, i) => at(u + a * Math.cos(i * Math.PI / 6), v + b * Math.sin(i * Math.PI / 6)));
  flat(oval(5.5, -1, 9.5, 5.2), deck + .03, '#d5ccba');
  flat(oval(5.5, -1, 8, 3.8), deck + .06, '#58b9cc');
  flat([at(-27, -2.5), at(-19, -3.5), at(-19, 2.5), at(-27, 1)], deck + .05, '#72894f');
  if (!high) return;
  flat(oval(5.5, -1, 1.2, .9), deck + .09, '#8fd8df', lamps);
  for (const [u, v] of [[-7, 0], [-13, -1.5]]) {
    const rim = oval(u, v, 1.7, 1.7), [x, z] = at(u, v);
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % rim.length];
      mesh.tri([x, deck + 2.7, z], [q[0], deck + 2.2, q[1]], [p[0], deck + 2.2, p[1]], '#e8742f');
    });
  }
}

function signs(mesh: Builder, outer: P2[], roof: number, sign: number) {
  outer.forEach((a, i) => {
    const b = outer[(i + 1) % outer.length];
    if (faceOf(a, b, false) !== 'front') return;
    const w = wall(a, b, sign), u = signU(w.length), top = roof - .4;
    // Both faces of the blade: along the wall one way, then the other.
    for (const side of [-1, 1]) {
      const face = (out: number, y: number) => w.p(u + side * .18, y, out);
      // Which way along `out` reads left to right from this side.
      const reading = side * sign;
      const put = (centre: number, x0: number, x1: number, y0: number, y1: number, colour: string) => {
        const l = centre + reading * x0, r = centre + reading * x1;
        mesh.quad(face(l, y0), face(r, y0), face(r, y1), face(l, y1), colour);
      };
      lettering('HIGHLAND', .14, true, (x0, x1, y0, y1) => put(1.2, x0 - .21, x1 - .21, top - .1 + y0, top - .1 + y1, '#f6d37c'));
      lettering('STEEL', .11, false, (x0, x1, y0, y1) => put(1.68, x0 - 1.05, x1 - 1.05, top - 7.75 + y0, top - 7.75 + y1, '#f4efe2'));
    }
  });
}

export function steelFinish(building: VBuilding, high: boolean, ground: Ground): BuildingFinish {
  const [outer, ...holes] = building.rings;
  const sign = outwardSign(outer), seed = seedOf(steelId);
  return {
    wall: brick, roof: roofColour, parapet: PARAPET, windowStyle: 8,
    drawSigns: (mesh, ring, top) => signs(mesh, ring, top - PARAPET, sign),
    dressRoof(mesh, ring, roof, lamps) {
      const pane = (face: number): Pane => ({ mesh, lamps, high, seed, face });
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], w = wall(a, b, sign), kind = faceOf(a, b, false);
        if (kind === 'front') front(w, pane(i), roof, ground);
        else if (kind === 'trail') trailSide(w, pane(i), roof, ground);
        else plainSide(w, pane(i), roof, ground);
      });
      for (const [h, hole] of holes.entries()) {
        const deck = courtFloor(hole, ground, roof), inward = -outwardSign(hole);
        hole.forEach((a, i) => {
          const b = hole[(i + 1) % hole.length], w = wall(a, b, inward);
          if (w.length < 3) return;
          (faceOf(a, b, true) === 'deck' ? deckSide : courtSide)(w, pane(20 + h * 20 + i), roof, deck);
        });
        court(mesh, lamps, hole, deck, high);
      }
      if (!high) return;
      // Plant and stair heads on the flat roof (estimated).
      for (const [x, z] of [[2899, -920], [2912, -953], [2929, -982], [2963, -951], [2988, -962], [2968, -993], [2952, -1012]] as P2[])
        mesh.box(3.4, 1.1, 2.6, x, roof + .55, z, '#9a9c97');
    },
  };
}
