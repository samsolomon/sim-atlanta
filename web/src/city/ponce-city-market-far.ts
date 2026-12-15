// Ponce City Market's far form: what City's east strip draws while row S6 is not built
// (city/east-far.ts). The near model's footprint, heights, colours and window grid as flat cells of
// vertex colour: no relief, no letters, no texture. The lit windows are the near model's own
// (the same pane hash), so the building keeps its pattern across the swap at night.
import { BufferGeometry, ShapeUtils, Vector2 } from 'three';
import type { Builder, P2 } from '../vignette/geom';
import {
  ponceCityMarketAxis as AXIS, ponceCityMarketColours as COLOUR, ponceCityMarketCore, ponceCityMarketFloorM as FLOOR,
  ponceCityMarketId, ponceCityMarketOrigin as ORIGIN, ponceCityMarketRoofAboveM, ponceShippingRoomId,
} from './ponce-city-market';
import { PCM_SIGN } from './ponce-city-market-roof';
import { PCM_BLADE, PCM_TOWER, PCM_TOWER_M } from './ponce-city-market-tower';
import { litHash, seedOf, wound } from './skin-kit';

type P3 = [number, number, number];
type Ring = [number, number][];

/** Vertex-coloured quads in world metres, as east-far.ts farBuffers makes them. */
export interface FarSink {
  quads(place: (x: number, y: number, z: number) => [number, number, number]): Pick<Builder, 'quad'>;
  geometry(positions: Float32ArrayConstructor): BufferGeometry;
}

/** The night meshes: each keeps the near model's lamp colour and peak. */
export const PCM_FAR_GLOWS = [
  ['lamps', '#f2d5a5', 0.6], ['sign', '#ff9c33', 2.3], ['flood', '#7a3c22', 0.36], ['wash', '#f2d5a5', 0.24], ['red', '#d3141c', 0.75],
] as const;
type Glow = (typeof PCM_FAR_GLOWS)[number][0];

export interface PcmFar {
  /** The unlit parts, for the strip's masses mesh. */
  body: BufferGeometry;
  glows: { name: Glow; emissive: string; peak: number; geometry: BufferGeometry }[];
  /** Whether a point is on the site, so the baked boxes there give way. */
  covers(x: number, z: number): boolean;
}

const [C, S] = AXIS;
const world = (u: number, v: number): P2 => [ORIGIN[0] + u * C - v * S, ORIGIN[1] + u * S + v * C];
const local = ([x, z]: readonly number[]): P2 => [(x - ORIGIN[0]) * C + (z - ORIGIN[1]) * S, -(x - ORIGIN[0]) * S + (z - ORIGIN[1]) * C];
const box = (u0: number, u1: number, v0: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const inside = (ring: readonly P2[], x: number, z: number) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
};

/** The site in the model's frame: the building, its courtyard and its ramp. 725 Ponce is east of it. */
export const pcmFarCovers = (x: number, z: number) => {
  const [u, v] = local([x, z]);
  return u > -115 && u < 80 && v > -10 && v < 175;
};

interface Cells { y0: number; y1: number; rows: number; face: number; bay: number; fill: number; verticalFill: number; panes: readonly string[]; lit: number }

export function pcmFarForm(buildings: readonly { id: string; rings: Ring[] }[], groundAt: (x: number, z: number) => number, sink: () => FarSink): PcmFar | null {
  const site = buildings.find(b => b.id === ponceCityMarketId);
  if (!site) return null;
  const mapped = site.rings[0].map(local);
  const [first, last] = [mapped[0], mapped[mapped.length - 1]];
  if (first[0] === last[0] && first[1] === last[1]) mapped.pop();
  const core = ponceCityMarketCore(mapped);
  if (!core) return null;
  const plan = wound(core, 1);
  const { brick, trim, roofTone, concrete, panes, storefront } = COLOUR;
  const seed = seedOf(ponceCityMarketId);

  // The Ponce entrance grade, sampled as the near model samples it.
  let ground = 0;
  for (let u = -100; u <= 55; u += 5) ground += groundAt(...world(u, 3.5));
  ground /= 32;
  const roof = ground + ponceCityMarketRoofAboveM;
  const lowest = Math.min(...plan.map(p => groundAt(...world(...p))));
  const foot = lowest - 1.2;

  const bodySink = sink(), glowSinks = new Map<Glow, FarSink>(PCM_FAR_GLOWS.map(([name]) => [name, sink()]));
  const place = (u: number, y: number, v: number): [number, number, number] => { const [x, z] = world(u, v); return [x, y, z]; };
  const body = bodySink.quads(place);
  const glow = Object.fromEntries([...glowSinks].map(([name, s]) => [name, s.quads(place)])) as Record<Glow, Pick<Builder, 'quad'>>;

  /** A point `t` of the way from a to b, `out` metres to the right of travel. */
  const on = (a: P2, b: P2, t: number, y: number, out = 0): P3 => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    return [a[0] + dx * t + (out * dz) / len, y, a[1] + dz * t - (out * dx) / len];
  };
  const panel = (into: Pick<Builder, 'quad'>, a: P2, b: P2, t0: number, t1: number, y0: number, y1: number, colour: string, out = 0) => {
    if (y1 - y0 > 0.01) into.quad(on(a, b, t0, y0, out), on(a, b, t0, y1, out), on(a, b, t1, y1, out), on(a, b, t1, y0, out), colour);
  };
  /**
   * Rows of panes between piers, in one plane: litFacade's cells, its hash and its lit share. The
   * wall between and over the rows, up to `end`, is `wall`, with `courses` let into it.
   */
  const windows = (a: P2, b: P2, cells: Cells, wall: string, end = cells.y1, courses: [number, number][] = []) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.max(1, Math.round(length / cells.bay)), pitch = (cells.y1 - cells.y0) / cells.rows;
    const band = (from: number, to: number) => {
      for (const [c0, c1] of courses) {
        if (c0 < from || c1 > to) continue;
        panel(body, a, b, 0, 1, from, c0, wall);
        panel(body, a, b, 0, 1, c0, c1, trim);
        from = c1;
      }
      panel(body, a, b, 0, 1, from, to, wall);
    };
    let below = cells.y0;
    for (let j = 0; j < cells.rows; j++) {
      const y0 = cells.y0 + (j + (1 - cells.verticalFill) / 2) * pitch, y1 = y0 + cells.verticalFill * pitch;
      band(below, y0);
      let t = 0;
      for (let i = 0; i < count; i++) {
        const l = (i + (1 - cells.fill) / 2) / count, r = (i + (1 + cells.fill) / 2) / count;
        panel(body, a, b, t, l, y0, y1, wall);
        const colour = cells.panes[Math.min(cells.panes.length - 1, Math.floor(litHash(seed, cells.face, j, i + 4096) * cells.panes.length))];
        panel(litHash(seed, cells.face, j, i) < cells.lit ? glow.lamps : body, a, b, l, r, y0, y1, colour);
        t = r;
      }
      panel(body, a, b, t, 1, y0, y1, wall);
      below = y1;
    }
    band(below, end);
  };
  const prism = (ring: readonly P2[], y0: number, y1: number, wall: string, top: string, into = body) => {
    ring.forEach((a, i) => panel(into, a, ring[(i + 1) % ring.length], 0, 1, y0, y1, wall));
    for (const tri of ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), [])) {
      const [a, b, c] = tri.map(i => [ring[i][0], y1, ring[i][1]] as P3);
      into.quad(a, b, c, c, top);
    }
  };
  /** Directed so the right-hand normal points out of the plan, as the near model lays its windows. */
  const outward = (a: P2, b: P2): [P2, P2] => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    return inside(plan, (a[0] + b[0]) / 2 + (dz / len) * 0.4, (a[1] + b[1]) / 2 - (dx / len) * 0.4) ? [b, a] : [a, b];
  };

  // ---- the walls: the near model's faces in its order, so each window keeps its hash ----------
  let face = 0;
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % plan.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // The parapet and its coping run round every edge.
    panel(body, a, b, 0, 1, roof, roof + 1, brick);
    panel(body, a, b, 0, 1, roof + 1, roof + 1.25, trim);
    if (length < 6) { panel(body, a, b, 0, 1, foot, roof, brick); return; }
    const [p, q] = outward(a, b);
    const mu = (p[0] + q[0]) / 2, mv = (p[1] + q[1]) / 2;
    const south = q[0] < p[0] - 1 || (mu > -75 && mu < 3 && mv > 45);
    const terrace = mu > -75 && mu < 3 && mv > 44 && mv < 47;
    const lo = ground + (terrace ? 12.6 : 5.1);
    const upper: Cells = { y0: lo, y1: roof - 0.9, rows: terrace ? 6 : 8, face: face++, bay: 6.9, fill: 0.74, verticalFill: 0.64, panes, lit: south ? 0.68 : 0.55 };
    const shop: Cells = { y0: ground + 0.8, y1: ground + 4.2, rows: 1, face: face++, bay: 3.45, fill: 0.86, verticalFill: 0.9, panes: storefront, lit: 0.8 };
    panel(body, p, q, 0, 1, foot, shop.y0, brick);
    windows(p, q, shop, brick);
    // The course over the retail floor (not on the terrace side) and the one under the top storey.
    if (!terrace) { panel(body, p, q, 0, 1, shop.y1, ground + 4.5, brick); panel(body, p, q, 0, 1, ground + 4.5, ground + 4.95, trim); }
    panel(body, p, q, 0, 1, terrace ? shop.y1 : ground + 4.95, lo, brick);
    windows(p, q, upper, brick, roof - 1.1, [[roof - 5.6, roof - 5.15]]);
    panel(body, p, q, 0, 1, roof - 1.1, roof, trim);
  });
  for (const tri of ShapeUtils.triangulateShape(plan.map(([u, v]) => new Vector2(u, v)), [])) {
    const [a, b, c] = tri.map(i => [plan[i][0], roof, plan[i][1]] as P3);
    body.quad(a, b, c, c, roofTone);
  }

  // ---- the roof line: raised ends on Ponce, the south bays, stair heads, screens, pavilions -----
  for (const [u0, u1] of [[-108, -90], [44, 62]] as const) {
    panel(body, [u0 + 2, 2.45], [u1 - 2, 2.45], 0, 1, roof + 1, roof + 2.2, brick);
    panel(body, [u0 + 6, 2.45], [u1 - 6, 2.45], 0, 1, roof + 2.2, roof + 3.1, brick);
    panel(body, [u0 + 6, 2.45], [u1 - 6, 2.45], 0, 1, roof + 3.1, roof + 3.4, trim);
  }
  for (const [u0, u1, top, bays] of [[-14, 1.8, 5, 3], [-72.6, -65, 3.5, 1]] as const) {
    const [nw, ne, se, sw] = box(u0, u1, 40, 45.95);
    for (const [a, b] of [[nw, ne], [ne, se], [sw, nw]] as const) panel(body, a, b, 0, 1, roof, roof + top, brick);
    panel(body, se, sw, 0, 1, ground - 1, ground + 9.6, brick);
    windows(se, sw, { y0: ground + 9.6, y1: roof + top - 0.8, rows: 8, face: 320 + bays, bay: (u1 - u0) / bays, fill: 0.5, verticalFill: 0.6, panes, lit: 0.6 }, brick);
    prism(box(u0, u1, 40, 45.95), roof + top - 0.8, roof + top, brick, brick);
    prism(box(u0, u1, 40, 45.95), roof + top, roof + top + 0.4, trim, trim);
  }
  for (const [u0, u1, v0, v1, h] of [[-107, -99, 46, 56, 5.5], [-84, -76, 88, 98, 4.5], [50, 61, 66, 76, 5.5], [4, 13, 156, 166, 4.5], [-99, -92, 4, 11, 4]] as const) {
    prism(box(u0, u1, v0, v1), roof, roof + h, brick, roofTone);
    prism(box(u0 - 0.25, u1 + 0.25, v0 - 0.25, v1 + 0.25), roof + h, roof + h + 0.35, trim, trim);
  }
  for (const [u, v, w, d] of [[-93, 52, 7, 5], [16, 50, 8, 6]] as const) prism(box(u - w / 2, u + w / 2, v - d / 2, v + d / 2), roof, roof + 6.5, '#2f3032', '#2f3032');
  for (const [u0, u1, v0, v1, h, wall] of [[-95.9, -76.9, 20.2, 32, 3.6, '#d8d4cb'], [-71.8, -59.2, 19.5, 25.7, 3.6, '#a8a49b'],
    [-4.3, 13.5, 17, 37.6, 4.5, '#bcb8ae'], [18, 44.4, 13.4, 32.2, 4.4, '#dedad2']] as const) prism(box(u0, u1, v0, v1), roof, roof + h, wall, '#e4e1d9');
  // The white drop tower and its red cap.
  prism(box(-36.6, -35, 20.3, 21.9), roof, roof + 6.2, '#e9e6df', '#e9e6df');
  prism(box(-37.4, -34.2, 19.5, 22.7), roof + 6.2, roof + 7.6, '#c0432f', '#c0432f');

  // ---- the roof sign: a slab where each letter stands, no lettering -----------------------------
  const widths = [0.44, 0.46, 0.46, 0.46, 0.4, 0, 0.46, 0.14, 0.42, 0.5, 0, 0.62, 0.5, 0.46, 0.48, 0.4, 0.42];
  const units = widths.reduce((sum, w) => sum + (w || 0.3), 0) + 0.11 * (widths.length - 1);
  const signFoot = roof + PCM_SIGN.aboveRoof;
  let along = PCM_SIGN.u0;
  for (const w of widths) {
    const span = ((w || 0.3) / units) * PCM_SIGN.width;
    // Six tenths of its place, so the gaps still break up the glow from across the city.
    if (w) prism(box(along + span * 0.2, along + span * 0.8, PCM_SIGN.v - 0.6, PCM_SIGN.v), signFoot, signFoot + PCM_SIGN.height, '#cf5a2c', '#cf5a2c', glow.sign);
    along += span + (0.11 / units) * PCM_SIGN.width;
  }
  prism(box(PCM_SIGN.u0, PCM_SIGN.u0 + PCM_SIGN.width, PCM_SIGN.v - 1.4, PCM_SIGN.v - 0.8), signFoot - 0.6, signFoot, '#4a4642', '#4a4642');
  for (let i = 0; i <= 4; i++) {
    const u = PCM_SIGN.u0 + (i * (PCM_SIGN.width - 0.7)) / 4;
    prism(box(u, u + 0.7, PCM_SIGN.v - 1.4, PCM_SIGN.v - 0.7), roof, signFoot, '#4a4642', '#4a4642');
  }

  // ---- the tower, which holds the water tank --------------------------------------------------
  const M = PCM_TOWER_M, at = (above: number) => ground + above;
  const { u0, u1, v0, v1 } = PCM_TOWER, side = u1 - u0;
  const shaft = (out: number) => wound(box(u0 - out, u1 + out, v0 - out, v1 + out), 1);
  const faces: [P2, P2][] = [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]];
  prism(shaft(0), foot, at(9.2), trim, trim);
  faces.forEach(([a, b], i) => {
    panel(body, a, b, 0, 1, at(9.2), at(12), brick);
    if (i === 0) windows(a, b, { y0: at(12), y1: at(42), rows: 7, face: 130, bay: 4.2, fill: 0.42, verticalFill: 0.6, panes, lit: 0.55 }, brick);
    else panel(body, a, b, 0, 1, at(12), at(42), brick);
    panel(body, a, b, 0, 1, at(42), at(43), trim);
    // The floodlit brick of the upper shaft and belfry, its small windows, and the strings crossed over it.
    panel(glow.flood, a, b, 0, 1, at(43), at(M.belt), brick);
    for (let k = 0; k < 3; k++) {
      const t = (k + 0.5) / 3;
      panel(litHash(seed, 100 + i, 0, k) < 0.7 ? glow.lamps : body, a, b, t - 0.04, t + 0.04, at(44.5), at(47), panes[0], 0.15);
    }
    panel(body, a, b, 0, 1, at(M.belt), at(M.belfry), trim);
    panel(glow.flood, a, b, 0, 1, at(M.belfry), at(M.cornice), brick);
    for (const t of [side / 2 - 2.9, side / 2 + 2.9]) {
      panel(glow.wash, a, b, (t - 1.9) / side, (t + 1.9) / side, at(M.sill), at(M.spring + 1.6), trim, 0.1);
      panel(glow.lamps, a, b, (t - 1.35) / side, (t + 1.35) / side, at(M.sill), at(M.spring + 1.1), '#59656d', 0.2);
    }
    const cross = (t0: number, t1: number, y0: number, y1: number) => {
      for (const [from, to] of [[t0, t1], [t1, t0]]) {
        const p = on(a, b, from / side, y0, 0.3), q = on(a, b, to / side, y1, 0.3);
        glow.lamps.quad([p[0], p[1] - 0.3, p[2]], [p[0], p[1] + 0.3, p[2]], [q[0], q[1] + 0.3, q[2]], [q[0], q[1] - 0.3, q[2]], '#b9a184');
      }
    };
    for (let k = 0; k < 3; k++) cross((k * side) / 3 + 0.15, ((k + 1) * side) / 3 - 0.15, at(43), at(M.belt - 0.2));
    for (const [t0, t1] of [[0.2, 3.5], [13.5, 16.8]]) cross(t0, t1, at(M.belfry + 0.2), at(M.cornice - 0.7));
  });
  prism(shaft(0.8), at(M.belt), at(M.belfry), trim, trim);
  prism(shaft(1), at(M.cornice), at(M.cornice + 1.5), trim, trim);
  prism(shaft(1.7), at(M.cornice + 1.5), at(M.eave), trim, trim);
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, apex = at(M.apex - 0.8);
  const eaves = box(u0 - 1.7, u1 + 1.7, v0 - 1.7, v1 + 1.7), cap = box(cu - 2.3, cu + 2.3, cv - 2.3, cv + 2.3);
  eaves.forEach((a, i) => {
    const j = (i + 1) % 4, b = eaves[j];
    glow.wash.quad([a[0], at(M.eave), a[1]], [cap[i][0], apex, cap[i][1]], [cap[j][0], apex, cap[j][1]], [b[0], at(M.eave), b[1]], i % 2 ? '#6c706c' : '#757975');
  });
  prism(box(cu - 2.55, cu + 2.55, cv - 2.55, cv + 2.55), apex, at(M.apex), trim, trim, glow.wash);
  prism(box(cu - 0.45, cu + 0.45, cv - 0.45, cv + 0.45), at(M.apex), at(M.pole), '#cfd0cc', '#cfd0cc', glow.lamps);
  panel(glow.lamps, [cu + 0.4, cv], [cu + 6.5, cv], 0, 1, at(M.pole) - 3.9, at(M.pole), '#b3343a');
  // The blade on the Ponce face, a plain red plate.
  prism(box(PCM_BLADE.u - 0.4, PCM_BLADE.u + 0.4, v0 - PCM_BLADE.out - 0.25, v0 - 0.25), at(PCM_BLADE.lo), at(PCM_BLADE.hi), '#b52a2c', '#b52a2c', glow.red);

  // ---- the east ramp, its open levels as dark bands -------------------------------------------
  const ramp = wound(box(62.7, 72.4, 64.4, 156.4), 1), rampTop = ground + 6 * FLOOR;
  prism(ramp, foot, ground + FLOOR, concrete, '#a9a59c');
  prism(ramp, ground + FLOOR, rampTop, concrete, '#a9a59c');
  for (let k = 0; k < 5; k++) {
    const y = ground + FLOOR + 1.4 + k * ((rampTop - ground - FLOOR - 1.4) / 5);
    panel(body, [72.4, 64.4], [72.4, 156.4], 0.03, 0.97, y, y + 1.8, '#434547', 0.15);
  }

  // ---- the courtyard: the shipping room under its lawn, the red band, the terrace --------------
  const shipping = buildings.find(b => b.id === ponceShippingRoomId);
  if (shipping) {
    const ring = shipping.rings[0].map(local);
    const yard = shipping.rings[0].reduce((sum, [x, z]) => sum + groundAt(x, z), 0) / shipping.rings[0].length;
    const top = yard + 10;
    prism(wound(ring, 1), foot, top, brick, '#7c8766');
    const [west, east] = ring.map((a, i): [P2, P2] => [a, ring[(i + 1) % ring.length]])
      .reduce((best, edge) => edge[0][1] + edge[1][1] > best[0][1] + best[1][1] ? edge : best)
      .sort((a, b) => a[0] - b[0]);
    panel(glow.red, [west[0] + 3, west[1] + 0.3], [east[0] - 3, east[1] + 0.3], 0, 1, top - 4.4, top - 1, '#b8272d');
    const us = ring.map(p => p[0]), vs = ring.map(p => p[1]);
    // Its deck stands one floor over the courtyard's grade, not the Ponce one.
    prism(box(Math.min(...us), Math.max(...us), 46, Math.min(...vs)), yard - 1, yard + 4.6, '#a9a299', '#b9b1a4');
  }

  return {
    body: bodySink.geometry(Float32Array),
    glows: PCM_FAR_GLOWS.map(([name, emissive, peak]) => ({ name, emissive, peak, geometry: glowSinks.get(name)!.geometry(Float32Array) })),
    covers: pcmFarCovers,
  };
}
