/**
 * IPV Lofts, 245 N Highland Avenue, and the village pond behind it. Red brick between pale stucco
 * frames with stacked balconies, a recessed glass entry at the Parkway corner under the building's
 * own name, and mustard parking floors below white flats on the pond side (photos from 2012 and
 * Street View, 2025). Height, bay widths, the south end and all night lighting are estimated.
 * Sources: docs/handoffs/inman-buildings.md.
 */
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';
import { balcony, balconyBay, brickBay, floorsAt, lettering, segments, STOREY, wall, window, type Ground, type Pane, type Wall } from './inman-kit';
import { outwardSign, seedOf } from './skin-kit';

export const loftsId = 'osm:way:210903819';
/** Four floors above N Highland; the pond side stands on two lower ones (estimated). */
export const loftsHeight = 18;

const brick = surfaces.brick({ colour: 'deepRed' }).colour;
const pale = surfaces.stucco().colour;
const stone = surfaces.graniteAshlar().colour;
const rail = '#a9aca9', mustard = '#c9a55a', accent = '#d3b45f', roofColour = '#bdbab2', iron = '#35393a';
const PARAPET = .7;
/** Share of window panes lit at night. Estimated: no night photo of IPV exists; set above the 1-in-3 rooms the shader lights on its neighbours because IPV's panes cover fewer wall cells. */
const LIT = .5;

type Face = 'highland' | 'entry' | 'parkway' | 'pond' | 'end';
function faceOf(a: P2, b: P2): Face {
  const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
  const near = (px: number, pz: number) => Math.hypot(x - px, z - pz) < 3;
  if (near(2960.5, -900)) return 'highland';
  if (near(2937.7, -878.9) || near(2939.7, -872.8) || near(2933.3, -869.4)) return 'entry';
  if (near(2936.8, -836.5)) return 'parkway';
  if (near(2962.4, -825.4) || near(2958.8, -839.3) || near(2954.5, -856.3) || near(2975.2, -884)) return 'pond';
  return 'end';
}

/** A pale stucco frame rising past the brick, with windows or recessed balconies. */
function frameBay(w: Wall, k: Pane, u0: number, u1: number, roof: number, low: number, bay: number, balconies: boolean) {
  const floors = floorsAt(roof, low);
  w.panel(k.mesh, u0, u1, roof - floors * STOREY, roof + PARAPET + .7, .2, pale);
  for (let f = 0; f < floors; f++) {
    const floorY = roof - (f + 1) * STOREY, u = (u0 + u1) / 2;
    if (balconies) {
      w.panel(k.mesh, u0 + .5, u1 - .5, floorY + .15, floorY + 2.75, .22, accent);
      window(w, k, u, u1 - u0 - 2, floorY + .2, floorY + 2.5, f, bay * 8 + 7, .24);
      balcony(w, k.mesh, k.high, u0 + .35, u1 - .35, floorY + .1, rail, 1.4);
    } else window(w, k, u, u1 - u0 - 2.4, floorY + .7, floorY + 2.6, f, bay * 8, .24);
  }
}

/** Shopfronts between brick piers on a stone plinth that takes up the fall of the street. */
function retail(w: Wall, k: Pane, u0: number, u1: number, roof: number, ground: Ground, bay: number) {
  const low = w.low(ground, u0, u1, roof - loftsHeight), head = roof - floorsAt(roof, low) * STOREY;
  const count = Math.max(1, Math.round((u1 - u0) / 4)), step = (u1 - u0) / count;
  for (let i = 0; i < count; i++) {
    const l = u0 + i * step, street = w.low(ground, l, l + step, low);
    const sill = Math.min(street + 1, head - 1.6);
    w.panel(k.mesh, l, l + step, low - 1, sill, .16, stone);
    window(w, k, l + step / 2, step - .9, sill + .1, Math.min(head - .35, sill + 3), 5, bay * 8 + i, .1, .6);
    w.panel(k.mesh, l, l + step, Math.min(head - .3, sill + 3.1), head, .18, pale);
    if (k.high) w.panel(k.mesh, l, l + step, sill + .7, sill + .82, .5, iron);
  }
}

function street(w: Wall, k: Pane, roof: number, ground: Ground,
  plan: readonly (readonly ['brick' | 'balcony' | 'windows' | 'column', number])[]) {
  segments(w.length, plan).forEach(({ kind, u0, u1 }, i) => {
    const low = w.low(ground, u0, u1, roof - loftsHeight);
    if (kind === 'brick') brickBay(w, k, u0, u1, roof, low, i);
    else if (kind === 'column') w.box(k.mesh, u0, u1, roof - floorsAt(roof, low) * STOREY, roof + PARAPET + 1.2, 0, .35, pale);
    else frameBay(w, k, u0, u1, roof, low, i, kind === 'balcony');
    retail(w, k, u0, u1, roof, ground, i);
  });
}

/** The pond side: parking floors behind mustard walls, white flats above, a brick end to the south. */
function pondSide(w: Wall, k: Pane, roof: number, ground: Ground, bay: number) {
  const upper = roof - 3 * STOREY, low = w.low(ground, 0, w.length, roof - loftsHeight);
  w.panel(k.mesh, 0, w.length, low - 1, upper, .08, mustard);
  for (let y = upper - 2.4; y > low + .2; y -= STOREY)
    for (let u = 1.2; u + 2.6 < w.length; u += 4.2) w.panel(k.mesh, u, u + 2.6, y, y + 1.5, .11, '#3f4443');
  w.panel(k.mesh, 0, w.length, upper, roof + PARAPET, .08, pale);
  const columns = Math.max(1, Math.round(w.length / 5)), step = w.length / columns;
  for (let c = 0; c < columns; c++) for (let f = 0; f < 3; f++) {
    const floorY = roof - (f + 1) * STOREY, u = (c + .5) * step;
    if ((c + bay) % 2) {
      window(w, k, u, 2.2, floorY + .12, floorY + 2.5, f, bay * 40 + c, .1);
      balcony(w, k.mesh, k.high, u - step * .42, u + step * .42, floorY + .1, rail, 1.1);
    } else window(w, k, u, 2.2, floorY + .7, floorY + 2.6, f, bay * 40 + c, .1);
  }
}

/** Glass to the roof in the corner recess, and the lit lobby door. */
function entryFace(w: Wall, k: Pane, roof: number, ground: Ground, bay: number) {
  const street = w.low(ground, 0, w.length, roof - loftsHeight);
  w.panel(k.mesh, .2, w.length - .2, street - .5, roof - .4, .06, '#5d6a70');
  for (let y = roof - STOREY; y > street + 1; y -= STOREY) {
    window(w, k, w.length / 2, w.length - 1.4, y + .5, y + 2.6, Math.round(roof - y), bay, .09, .5);
    w.panel(k.mesh, .1, w.length - .1, y - .2, y + .15, .3, stone);
  }
  window(w, k, w.length / 2, Math.min(3, w.length - 1), street, street + 2.8, 9, bay + 50, .1, 1);
}

/** The corner of the recess, and the way out from it, between the two wings. */
const notch = { a: [2934.5, -882.7] as P2, b: [2928, -868.3] as P2, sign: [2931.44, -877.39] as P2 };
const out: P2 = [-.89, -.45];

/** The white name pylon stands in front of the recess and its bridge; its letters face the corner. */
function pylon(mesh: Builder, roof: number, ground: Ground, signs?: Builder) {
  const [x, z] = notch.sign, side: P2 = [-out[1], out[0]];
  const at = (u: number, v: number): P2 => [x + side[0] * u + out[0] * v, z + side[1] * u + out[1] * v];
  if (signs) {
    const probe = wall(at(.65, .3), at(-.65, .3), 1), [px, pz] = probe.at(0, 1), [qx, qz] = probe.at(0);
    const face = wall(at(.65, .3), at(-.65, .3), (px - qx) * out[0] + (pz - qz) * out[1] > 0 ? 1 : -1);
    // A pale panel behind the letters: the sign layer glows in its own colour at night, so the
    // panel lights up behind dark lettering. By day it is the pylon's own colour, unchanged.
    face.panel(signs, .1, 1.2, roof - 11.3, roof + .2, .03, pale);
    // u runs to the viewer's right from the street.
    lettering('IPV LOFTS', .2, true, (x0, x1, y0, y1) =>
      face.panel(signs, .35 + x0, .35 + x1, roof - .2 + y0, roof - .2 + y1, .06, '#4b5459'));
    return;
  }
  const base = (ground(x, z) ?? roof - loftsHeight) - .5;
  const corners = [at(-.65, .3), at(.65, .3), at(.65, -.25), at(-.65, -.25)];
  const top = roof + 2.4;
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4];
    mesh.quad([p[0], base, p[1]], [q[0], base, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], pale);
  });
  mesh.quad([corners[0][0], top, corners[0][1]], [corners[1][0], top, corners[1][1]],
    [corners[2][0], top, corners[2][1]], [corners[3][0], top, corners[3][1]], pale);
}

/** The pond (OSM way 217605908), clockwise in City x/z. */
const pondRing: P2[] = [[3003.72, -779.46], [3008.2, -782.81], [3011.38, -786.93], [3013.72, -797.02], [3013.63, -809.36],
  [3012.88, -820.85], [3009.79, -830], [3003.07, -836.36], [2998.58, -837.39], [2993.91, -835.8], [2990.64, -830.57],
  [2986.62, -825.15], [2985.59, -819.45], [2986.9, -813.75], [2990.07, -809.82], [2994.37, -805.43], [2997.46, -800.85],
  [2999.05, -796.56], [2999.14, -792.25], [2998.21, -789.36], [2995.96, -785.99]];

/** A low stone kerb round the water, with a black rail along the west walk. */
function pond(mesh: Builder, high: boolean, ground: Ground) {
  const sign = outwardSign(pondRing);
  pondRing.forEach((a, i) => {
    const b = pondRing[(i + 1) % pondRing.length], w = wall(a, b, sign);
    const ya = ground(...a), yb = ground(...b);
    if (ya === null || yb === null) return;
    const quad = (o0: number, o1: number, h0: number, h1: number, colour: string) => {
      const p = (u: number, y: number, v: number) => { const [x, z] = w.at(u, v); return [x, y, z]; };
      mesh.quad(p(0, ya + h0, o0), p(w.length, yb + h0, o0), p(w.length, yb + h1, o1), p(0, ya + h1, o1), colour);
    };
    quad(0, 0, -.4, .45, stone);
    quad(0, .6, .45, .45, '#b9b5ab');
    quad(.6, .6, .45, -.4, stone);
    if (!high || (a[0] + b[0]) / 2 > 2999) return;
    quad(.5, .5, 1.3, 1.45, iron);
    for (let u = 0; u < w.length; u += 2.4) {
      const y = ya + (yb - ya) * u / w.length;
      w.panel(mesh, u, u + .14, y + .45, y + 1.35, .5, iron);
    }
  });
}

export function loftsFinish(building: VBuilding, high: boolean, ground: Ground): BuildingFinish {
  const [outer] = building.rings;
  const sign = outwardSign(outer), seed = seedOf(loftsId);
  return {
    wall: brick, roof: roofColour, parapet: PARAPET, windowStyle: 8,
    drawSigns: (mesh, _ring, top) => pylon(mesh, top - PARAPET, ground, mesh),
    dressRoof(mesh, ring, roof, lamps) {
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], w = wall(a, b, sign), kind = faceOf(a, b);
        const k: Pane = { mesh, lamps, high, seed, face: i, share: LIT };
        // The N Highland edge runs south-west from the far end; the Parkway edge runs away from the entry.
        if (kind === 'highland') street(w, k, roof, ground, [['brick', 13], ['balcony', 7], ['windows', 9],
          ['balcony', 7], ['windows', 8], ['balcony', 7], ['column', 2], ['brick', 6]]);
        else if (kind === 'parkway') street(w, k, roof, ground,
          [['brick', 6], ['column', 2], ['balcony', 7], ['windows', 10], ['balcony', 7], ['brick', 16], ['balcony', 6], ['brick', 11]]);
        else if (kind === 'entry') entryFace(w, k, roof, ground, i);
        else if (kind === 'pond') pondSide(w, k, roof, ground, i);
        else if (w.length >= 5) brickBay(w, k, 0, w.length, roof, w.low(ground, 0, w.length, roof - loftsHeight), i);
      });
      // The bridge terrace that crosses the recess below the roof.
      const bridge = wall(notch.a, notch.b, sign), y = roof - STOREY - .1;
      bridge.box(mesh, 0, bridge.length, y - .35, y, -1.2, .6, '#8b8d88');
      bridge.panel(mesh, 0, bridge.length, y + .15, y + 1.1, .58, rail);
      pylon(mesh, roof, ground);
      pond(mesh, high, ground);
      if (!high) return;
      for (const [x, z] of [[2943, -880], [2960, -892], [2978, -903], [2939, -852], [2947, -830], [2952, -812]] as P2[])
        mesh.box(2.8, 1, 2.2, x, roof + .5, z, '#96988f');
    },
  };
}
