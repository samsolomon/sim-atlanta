import { BufferGeometry, CylinderGeometry, DoubleSide, Mesh, MeshLambertMaterial, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { Builder, compactAttributes, pointInRing, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';
import { atlanticFacade } from './atlantic-facade';

/**
 * The Atlantic Yards offices, 170 and 200 17th Street NW (OSM ways 943416885 and 1078513137).
 * Local frames: +x east, +z south, metres from each way's area centroid (both are within 0.5° of
 * square to north). y = 0 is the deck top, 276.25 m NAVD88. Every height is an estimate from photos:
 * the Georgia point cloud was flown before either building stood. No company lettering.
 */
export const YARDS_NORTH_FRAME = { way: 943416885, lat: 33.790859, lon: -84.39451, axis: [1, 0] as P2, deckNavd88: 276.25 };

const BRICK = '#bf735c', STONE = '#ddd2c0', GLASS = '#7d858c', FRAME = '#4b4744', METAL = '#85807a';
const ROOF = '#cfd0cc', SEDUM = '#8d7656', TERRACE = '#b4aa98', COLUMN = '#e4e0d8', RAIL = '#4a4744';
const LIT_COLOR = '#ffd59a';

// ---- shared plan helpers ----------------------------------------------------------------------

/** Round the listed corners of a ring with `segments` straight pieces each. */
export function rounded(ring: P2[], corners: number[], radius: number, segments: number): P2[] {
  return ring.flatMap((v, i): P2[] => {
    if (!corners.includes(i)) return [v];
    const toward = (p: P2): P2 => {
      const d = Math.hypot(p[0] - v[0], p[1] - v[1]), r = Math.min(radius, d / 2);
      return [v[0] + (p[0] - v[0]) * r / d, v[1] + (p[1] - v[1]) * r / d];
    };
    const a = toward(ring[(i + ring.length - 1) % ring.length]), b = toward(ring[(i + 1) % ring.length]);
    return Array.from({ length: segments + 1 }, (_, k) => {
      const t = k / segments, u = 1 - t;
      return [u * u * a[0] + 2 * u * t * v[0] + t * t * b[0], u * u * a[1] + 2 * u * t * v[1] + t * t * b[1]] as P2;
    });
  });
}

/** Each wall edge with its outward normal and a point `d` metres along and `out` metres off it. */
function walls(ring: P2[]) {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let n: P2 = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    if (pointInRing((a[0] + b[0]) / 2 + n[0] * .05, (a[1] + b[1]) / 2 + n[1] * .05, ring)) n = [-n[0], -n[1]];
    const at = (d: number, out = 0): P2 => [a[0] + (b[0] - a[0]) * d / length + n[0] * out, a[1] + (b[1] - a[1]) * d / length + n[1] * out];
    return { a, b, n, length, at };
  });
}
type Wall = ReturnType<typeof walls>[number];
type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

function tools(shell: Shell, low: boolean) {
  const { body, lights } = shell;
  const surfaced = (surface: Parameters<Shell['paint']>[0], draw: () => void) => low ? draw() : shell.paint(surface, draw);
  const panel = (e: Wall, d0: number, d1: number, y0: number, y1: number, out: number, color: string, batch: Builder = body) => {
    const p = e.at(d0, out), q = e.at(d1, out);
    batch.quad([p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], color);
  };
  const ledge = (e: Wall, d0: number, d1: number, y: number, near: number, far: number, color: string) => {
    const [p, q, r, s] = [e.at(d0, near), e.at(d1, near), e.at(d1, far), e.at(d0, far)];
    body.quad([p[0], y, p[1]], [q[0], y, q[1]], [r[0], y, r[1]], [s[0], y, s[1]], color);
  };
  const flat = (ring: P2[], y: number, color: string) => {
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
      const p = (i: number) => [ring[i][0], y, ring[i][1]];
      body.tri(p(a), p(c), p(b), color);
    }
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
    body.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, color);
  return { body, lights, surfaced, panel, ledge, flat, box };
}

/** A few short lit stretches along a long far-form floor, so night reads as windows and not stripes. */
function litRuns(length: number, gap: number, size: number, random: () => number, draw: (d0: number, d1: number) => void, phase: number) {
  for (let d = 3 + phase * gap / 2 + random() * 8; d + size + 4 < length; d += gap) draw(d, d + size + random() * 4);
}

// ---- 170 17th Street: the six-storey north block ------------------------------------------------

/** OSM outline with the café canopy projection on the south side taken out of the wall line. */
export const NORTH_PLAN: P2[] = [
  [-44.2, -15.8], [52.7, -14.6], [52.3, 5.6], [33.7, 10.1], [21.1, 12.7], [12.2, 14.2], [2.2, 15.3], [-8.6, 16], [-44.2, 16],
];
const NORTH_ROUNDED = [0, 1, 2, 8];
/** Ground glazing, then four ribbon floors of 4.3 m, then the brick parapet. */
export const NORTH_GROUND = 4.4, NORTH_PITCH = 4.3, NORTH_PARAPET = 23.8, NORTH_ROOF = 22.9;
export const NORTH_RIBBONS = [0, 1, 2, 3].map(i => [6 + i * NORTH_PITCH, 8.9 + i * NORTH_PITCH] as const);
export const NORTH_PENTHOUSE = 29.3;

function northBuilding(shell: Shell, low: boolean) {
  const { body, lights, surfaced, panel, ledge, flat, box } = tools(shell, low);
  const random = rng(943);
  const ring = rounded(NORTH_PLAN, NORTH_ROUNDED, 5, low ? 1 : 3);
  const brick = surfaces.brick({ colour: 'deepRed' });
  const metal = surfaces.metal();
  const pitch = low ? 6 : 3;
  for (const e of walls(ring)) {
    // Brick bands: above the shopfront, between ribbons, and the parapet.
    surfaced(brick, () => {
      let from = NORTH_GROUND;
      for (const [sill, head] of NORTH_RIBBONS) { panel(e, 0, e.length, from, sill, 0, BRICK); from = head; }
      panel(e, 0, e.length, from, NORTH_PARAPET, 0, BRICK);
    });
    const count = Math.max(1, Math.round(e.length / pitch)), step = e.length / count;
    for (const [sill, head] of NORTH_RIBBONS) {
      if (!low) {
        panel(e, 0, e.length, sill, head, -.02, FRAME);
        panel(e, 0, e.length, sill - .14, sill, .06, STONE);
      }
      for (let i = 0; i < count; i++) {
        const gap = low ? 0 : .08;
        // Low's panes sit flush with the brick: a step between them draws a dashed ink line.
        panel(e, i * step + gap, (i + 1) * step - gap, sill, head, low ? 0 : .04, GLASS, random() < .34 ? lights : body);
      }
    }
    // The shopfront. The west end stands back behind round columns.
    const recess = (e.a[0] + e.b[0]) / 2 < -38 ? -1.8 : 0;
    const bays = Math.max(1, Math.round(e.length / (low ? 9 : 4.5)));
    for (let i = 0; i < bays; i++) {
      const d0 = e.length * i / bays, d1 = e.length * (i + 1) / bays;
      if (!low) panel(e, d0, d1, 0, NORTH_GROUND, recess, FRAME);
      panel(e, d0 + (low ? 0 : .1), d1 - (low ? 0 : .1), low ? 0 : .25, NORTH_GROUND - .35, recess + .05, GLASS, random() < .65 ? lights : body);
    }
    if (low) panel(e, 0, e.length, NORTH_GROUND - .35, NORTH_GROUND, recess + .06, FRAME);
    if (recess) {
      ledge(e, 0, e.length, NORTH_GROUND, recess, 0, STONE);
      if (!low && e.length > 8) for (let i = 1; i < 6; i++) {
        const [x, z] = e.at(e.length * i / 6, -.45);
        body.addGeometry(new CylinderGeometry(.32, .32, NORTH_GROUND, 8, 1, true).translate(x, NORTH_GROUND / 2, z), COLUMN);
      }
    }
  }
  flat(ring, NORTH_ROOF, ROOF);
  // The recessed slot on the 17th Street face, with a balcony edge at each of its three floors.
  const north = walls(ring).find(e => e.n[1] < -.9 && e.length > 60)!;
  const along = (x: number) => Math.abs(x - north.a[0]);
  const [s0, s1] = [along(17), along(22.5)].sort((a, b) => a - b);
  panel(north, s0, s1, NORTH_RIBBONS[1][0], NORTH_RIBBONS[3][1], .1, '#3a3a42');
  for (const [sill, head] of NORTH_RIBBONS.slice(1)) {
    ledge(north, s0, s1, sill, .1, .55, STONE);
    panel(north, s0, s1, sill, sill + 1.05, .55, RAIL);
    if (!low) panel(north, s0 + .3, s1 - .3, head - .5, head - .2, .12, LIT_COLOR, lights);
  }

  // Planting along the west and south of the roof, and the east terrace.
  flat([[-41, -12], [-30, -12], [-30, 12], [-41, 12]], NORTH_ROOF + .05, SEDUM);
  flat([[-30, 8], [-8, 8], [24, 7], [24, 11], [-8, 13.4], [-30, 13]], NORTH_ROOF + .05, SEDUM);
  flat([[31, -12], [49, -12], [49, 4], [31, 7]], NORTH_ROOF + .05, TERRACE);
  // Mechanical enclosure and penthouse: dark ribbed metal.
  surfaced(metal, () => {
    box(-27, -9.2, NORTH_ROOF, NORTH_PENTHOUSE - 1, -12.8, 5.8, METAL);
    box(-9, 30, NORTH_ROOF, NORTH_PENTHOUSE, -12.8, 5.8, METAL);
  });
  for (const x of [-23, -18, -13]) body.addGeometry(new CylinderGeometry(1.9, 1.9, .6, low ? 4 : 10).translate(x, NORTH_PENTHOUSE - .7, -3.5), '#82807b');
  // Wall lights washing the penthouse, seen in the dusk photo.
  if (!low) for (let x = -6; x <= 28; x += 5.6) {
    for (const z of [5.86, -12.86]) lights.quad([x, 25.3, z], [x, 26.7, z], [x + .5, 26.7, z], [x + .5, 25.3, z], '#8a6f4e');
  }
  // Slatted pergola over the east terrace.
  const slats = low ? 3 : 9;
  for (let i = 0; i < slats; i++) {
    const z = -11 + i * 12 / (slats - 1);
    box(37, 48, 26, 26.18, z - .18, z + .18, RAIL);
  }
  for (const [x, z] of [[37.4, -10.8], [47.6, -10.8], [37.4, .8], [47.6, .8]]) {
    if (!low) box(x - .12, x + .12, NORTH_ROOF, 26, z - .12, z + .12, RAIL);
    else body.quad([x, NORTH_ROOF, z], [x, 26, z], [x + .25, 26, z], [x + .25, NORTH_ROOF, z], RAIL);
  }
  // The steel café canopy on the courtyard side.
  box(-35.4, -12.5, 4.2, 4.55, 16, 21.2, FRAME);
  for (const x of [-35, -27.5, -20, -12.9]) box(x - .12, x + .12, 0, 4.2, 20.6, 20.84, FRAME);
}

function finishOffice(shell: Shell) {
  const model = shell.finish(LIT_COLOR, .62);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

function officeShell(id: string, name: string, plan: P2[]) {
  const site: VBuilding = { id, h: null, floors: null, rings: [plan] };
  return localLandmarkShell([site], site, name, [0, 0], [1, 0], [], 0, 0)!;
}

/** A tight stand-in for the deck under a building, for the Lab only. */
function deckStage(x0: number, x1: number, z0: number, z1: number) {
  const b = new Builder();
  b.quad([x0, -.08, z0], [x0, -.08, z1], [x1, -.08, z1], [x1, -.08, z0], '#a9a59c');
  const mesh = new Mesh<BufferGeometry, MeshLambertMaterial>(b.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.name = 'Lab stage: deck stand-in';
  mesh.userData.labOnly = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createYardsNorth(low: boolean) {
  const shell = officeShell('lab:yards-north', 'Atlantic Yards north office', NORTH_PLAN);
  northBuilding(shell, low);
  return finishOffice(shell);
}

/** The Lab view: the north office on a deck stand-in. */
export function createYardsNorthLab(low: boolean) {
  const model = createYardsNorth(low);
  model.group.add(deckStage(-48, 56, -20, 25));
  return model;
}

/** The distant form (use beyond 1,150 m): one facade draw, ribbons lit in half their runs. */
export function createYardsNorthFar(night = { value: 0 }) {
  const { body: b, mark, finish } = atlanticFacade('Atlantic Yards north office (far)', night);
  const random = rng(944);
  const ring: P2[] = [[-44.2, -15.8], [52.7, -14.6], [52.3, 5.6], [21.1, 12.7], [-8.6, 16], [-44.2, 16]];
  walls(ring).forEach((e, i) => {
    const quad = (y0: number, y1: number, out: number, color: string, d0 = 0, d1 = e.length) => {
      const p = e.at(d0, out), q = e.at(d1, out);
      b.quad([p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], color);
    };
    quad(0, NORTH_PARAPET, 0, BRICK);
    NORTH_RIBBONS.forEach(([sill, head], floor) => {
      // The lowest ribbon reaches the deck and stands for the shopfront too.
      quad(floor ? sill : .4, head, .15, GLASS);
      litRuns(e.length, 44, 7, random, (d0, d1) => {
        const start = b.vertices;
        quad(sill, head, .2, GLASS, d0, d1);
        mark(start, -2);
      }, (i + floor) % 2);
    });
  });
  for (const [x, y, z] of ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), [])) {
    const p = (i: number) => [ring[i][0], NORTH_PARAPET - .2, ring[i][1]];
    b.tri(p(x), p(z), p(y), ROOF);
  }
  b.box(57, NORTH_PENTHOUSE - NORTH_PARAPET + .2, 18.6, 1.5, (NORTH_PENTHOUSE + NORTH_PARAPET - .2) / 2, -3.5, METAL);
  return finish();
}

// ---- 200 17th Street: the ten-storey south block ------------------------------------------------

export const YARDS_SOUTH_FRAME = { way: 1078513137, lat: 33.790512, lon: -84.393989, axis: [1, 0] as P2, deckNavd88: 276.25 };
/** OSM outline, with the three nearly collinear points of the straight 17th Street face merged. */
export const SOUTH_PLAN: P2[] = [
  [-60.9, -5], [-50.5, -8.7], [-41.6, -11.4], [-33.4, -13.3], [-24.5, -14.9], [-15.5, -16], [-6.2, -16.6],
  [58.8, -16.2], [58.6, 15.2], [3.6, 14.7], [-67.8, 13.9], [-67.4, -2.3],
];
/** A tall ground floor, eight brick-grid floors, a top floor and the parapet. */
export const SOUTH_GROUND = 5.2, SOUTH_PITCH = 3.8;
export const southFloor = (n: number) => SOUTH_GROUND + SOUTH_PITCH * n;
export const SOUTH_PARAPET = 40.2, SOUTH_ROOF = 39.4, SOUTH_PENTHOUSE = 43.4;
/** The straight north face: five equal bays from the east corner, then the column of balconies. */
const FLAT_BAYS = 5, BAYS_FROM = 4.8, LOGGIA: [number, number] = [-2.2, 4.8];

function southBuilding(shell: Shell, low: boolean) {
  const { body, lights, surfaced, panel, ledge, flat, box } = tools(shell, low);
  const random = rng(1078);
  const brick = surfaces.brick({ colour: 'deepRed' });
  const metal = surfaces.metal();
  const window = (e: Wall, d0: number, d1: number, y0: number, y1: number, panes: number, occupancy: number) => {
    if (low) { panel(e, d0, d1, y0, y1, .07, GLASS, random() < occupancy ? lights : body); return; }
    panel(e, d0, d1, y0, y1, .05, FRAME);
    panel(e, d0, d1, y0 - .16, y0, .12, STONE);
    const step = (d1 - d0) / panes;
    for (let i = 0; i < panes; i++) panel(e, d0 + i * step + .09, d0 + (i + 1) * step - .09, y0 + .1, y1 - .1, .09, GLASS, random() < occupancy ? lights : body);
  };
  for (const e of walls(SOUTH_PLAN)) {
    const east = e.n[0] > .9, front = e.n[1] < -.9 && e.length > 40;
    if (east) { eastFace(e); continue; }
    surfaced(brick, () => panel(e, 0, e.length, SOUTH_GROUND, SOUTH_PARAPET, 0, BRICK));
    // The dark two-storey storefront between brick piers on pale bases.
    const shops = Math.max(1, Math.round(e.length / (low ? 11 : 5.4))), shop = e.length / shops;
    surfaced(brick, () => panel(e, 0, e.length, 0, SOUTH_GROUND, -.02, BRICK));
    for (let i = 0; i < shops; i++) {
      panel(e, i * shop + .7, (i + 1) * shop - .7, .2, SOUTH_GROUND - .45, .04, FRAME);
      panel(e, i * shop + .95, (i + 1) * shop - .95, .5, SOUTH_GROUND - .8, .08, GLASS, random() < .7 ? lights : body);
      if (!low) panel(e, i * shop, i * shop + .7, 0, .5, .05, STONE);
    }
    if (front) {
      // `e` may run either way: `along` measures from its first point to a given x.
      const along = (x: number) => Math.abs(x - e.a[0]);
      const span = (x0: number, x1: number) => [along(x0), along(x1)].sort((a, b) => a - b) as [number, number];
      const bay = (Math.max(e.a[0], e.b[0]) - BAYS_FROM) / FLAT_BAYS;
      for (let i = 0; i < FLAT_BAYS; i++) {
        const [d0, d1] = span(BAYS_FROM + i * bay + .8, BAYS_FROM + (i + 1) * bay - .8);
        for (let f = 0; f < 8; f++) window(e, d0, d1, southFloor(f) + .65, southFloor(f) + 3.15, 4, .3);
        // The dark steel band between the two upper window floors.
        panel(e, d0, d1, southFloor(7) - .65, southFloor(7) + .65, .06, FRAME);
      }
      // The top floor in dark ribbed metal, set with five windows.
      const [m0, m1] = span(BAYS_FROM - 7, BAYS_FROM + FLAT_BAYS * bay);
      surfaced(metal, () => panel(e, m0, m1, southFloor(8), SOUTH_PARAPET, .1, METAL));
      for (let i = 0; i < FLAT_BAYS; i++) {
        const [d0, d1] = span(BAYS_FROM + i * bay + 1.8, BAYS_FROM + (i + 1) * bay - 1.8);
        panel(e, d0, d1, southFloor(8) + .6, southFloor(8) + 3.1, .16, GLASS, random() < .5 ? lights : body);
      }
      // The column of recessed balconies.
      const [l0, l1] = span(...LOGGIA);
      panel(e, l0, l1, southFloor(0) + .3, southFloor(8), .06, '#3d3a3a');
      for (let f = 0; f < 8; f++) {
        ledge(e, l0, l1, southFloor(f) + .3, .06, .5, STONE);
        panel(e, l0, l1, southFloor(f) + .3, southFloor(f) + 1.35, .5, RAIL);
        if (!low) panel(e, l0 + .8, l1 - .8, southFloor(f) + 3.25, southFloor(f) + 3.4, .1, LIT_COLOR, lights);
      }
      continue;
    }
    const bays = Math.max(1, Math.round(e.length / 9)), width = e.length / bays;
    const inset = Math.min(.8, width * .12);
    for (let i = 0; i < bays; i++) for (let f = 0; f < 9; f++) {
      window(e, i * width + inset, (i + 1) * width - inset, southFloor(f) + .65, southFloor(f) + 3.15, 3, .28);
    }
  }

  /** Two glass bays in a brick frame, hung on diagonal rods over an open plaza level. */
  function eastFace(e: Wall) {
    const L = e.length, piers = [[0, 1.5], [L / 2 - .75, L / 2 + .75], [L - 1.5, L]];
    const head = southFloor(9) - .2;
    surfaced(brick, () => {
      for (const [a, b] of piers) panel(e, a, b, 0, SOUTH_PARAPET, .02, BRICK);
      panel(e, 0, L, head, SOUTH_PARAPET, 0, BRICK);
    });
    for (const [a, b] of [[1.5, L / 2 - .75], [L / 2 + .75, L - 1.5]]) {
      panel(e, a, b, SOUTH_GROUND, head, -.35, FRAME);
      const cols = low ? 2 : 4, w = (b - a) / cols;
      for (let f = 0; f < 9; f++) for (let i = 0; i < cols; i++) {
        panel(e, a + i * w + .1, a + (i + 1) * w - .1, southFloor(f) + .2, southFloor(f) + SOUTH_PITCH - .35, -.28, GLASS, random() < .3 ? lights : body);
      }
      // The dark verticals and the tie rods crossing them.
      const mid = (a + b) / 2;
      panel(e, mid - .15, mid + .15, 0, head, .03, FRAME);
      for (const d of low ? [a + .4] : [a + .4, a + 1.1, mid + .4, mid + 1.1]) {
        const p = e.at(d, .1), q = e.at(d + (b - a) * .3, .1);
        body.quad([p[0], head, p[1]], [p[0], head - .5, p[1]], [q[0], SOUTH_GROUND, q[1]], [q[0], SOUTH_GROUND + .5, q[1]], FRAME);
      }
      // Set back behind the columns at plaza level.
      panel(e, a, b, 0, SOUTH_GROUND, -3, FRAME);
      panel(e, a + .6, b - .6, .4, SOUTH_GROUND - .8, -2.94, GLASS, lights);
      ledge(e, a, b, SOUTH_GROUND, -3, 0, STONE);
      if (!low) for (const d of [a + (b - a) / 3, a + (b - a) * 2 / 3]) {
        const [x, z] = e.at(d, -.6);
        body.addGeometry(new CylinderGeometry(.45, .45, SOUTH_GROUND, 8, 1, true).translate(x, SOUTH_GROUND / 2, z), COLUMN);
      }
    }
  }

  flat(SOUTH_PLAN, SOUTH_ROOF, ROOF);
  // Roof terrace along the south-east, the metal penthouse, its hatches and the pergola.
  flat([[14, 8], [56, 8], [56, 13.6], [14, 13.6]], SOUTH_ROOF + .05, TERRACE);
  surfaced(metal, () => box(-5, 46, SOUTH_ROOF, SOUTH_PENTHOUSE, -7, 5, METAL));
  for (const [x, z] of [[1, -11], [30, -11]]) box(x, x + 3.5, SOUTH_ROOF, SOUTH_ROOF + 1.3, z - 1.5, z + 1.5, '#b9bab6');
  if (!low) for (const x of [2, 16, 30, 40]) box(x, x + 3, SOUTH_PENTHOUSE, SOUTH_PENTHOUSE + .5, -4, -1, '#b9bab6');
  const slats = low ? 3 : 9;
  for (let i = 0; i < slats; i++) {
    const x = 48 + i * 9 / (slats - 1);
    box(x - .18, x + .18, SOUTH_ROOF + 3, SOUTH_ROOF + 3.18, -.5, 13, RAIL);
  }
  for (const [x, z] of [[48.2, 0], [56.8, 0], [48.2, 12.6], [56.8, 12.6]]) {
    if (!low) box(x - .12, x + .12, SOUTH_ROOF, SOUTH_ROOF + 3, z - .12, z + .12, RAIL);
    else body.quad([x, SOUTH_ROOF, z], [x, SOUTH_ROOF + 3, z], [x + .25, SOUTH_ROOF + 3, z], [x + .25, SOUTH_ROOF, z], RAIL);
  }
  // The dark canopy over the west end's ground floor.
  box(-72, -67, 4.4, 4.8, -1.5, 13.5, FRAME);
  if (!low) for (const z of [-1, 13]) box(-71.6, -71.3, 0, 4.4, z - .15, z + .15, FRAME);
}

export function createYardsSouth(low: boolean) {
  const shell = officeShell('lab:yards-south', 'Atlantic Yards south office', SOUTH_PLAN);
  southBuilding(shell, low);
  return finishOffice(shell);
}

/** Fowler Street's foot below the deck: 260.83 m NAVD88 (south survey). */
export const GARAGE_FOOT = -15.4;
/**
 * The brick parking base under the south office's Fowler and 16th Street faces: brick frame, three
 * louvred levels, a steel beam and a dark ground floor. A separate mesh: the City deck already
 * draws these walls (`southernEdge` in terrain/atlantic-deck.ts), so it is for the Lab only.
 */
export function createYardsGarage(low: boolean) {
  const shell = officeShell('lab:yards-garage', 'Atlantic Yards parking base', SOUTH_PLAN);
  const { body, lights, surfaced, panel } = tools(shell, low);
  const brick = surfaces.brick({ colour: 'deepRed' });
  for (const e of walls(SOUTH_PLAN)) {
    if (!(e.n[0] > .9 || (e.n[1] > .9 && e.length > 40))) continue;
    surfaced(brick, () => panel(e, 0, e.length, GARAGE_FOOT, 0, 0, BRICK));
    const bays = Math.max(1, Math.round(e.length / 15)), width = e.length / bays;
    for (let i = 0; i < bays; i++) {
      const d0 = i * width + .9, d1 = (i + 1) * width - .9;
      panel(e, d0, d1, -10.4, -1.8, .05, '#55524e');
      // Slotted openings at each of the three levels, faintly lit at night.
      for (let level = 0; level < 3; level++) panel(e, d0, d1, -3.6 - level * 2.9, -2.6 - level * 2.9, .09, '#8a857a', lights);
      if (!low) for (let y = -10; y < -2; y += .55) panel(e, d0, d1, y, y + .12, .12, '#6c6862', body);
      panel(e, d0, d1, -11.3, -10.6, .1, FRAME);
      panel(e, d0, d1, GARAGE_FOOT, -11.5, .06, '#444340');
    }
  }
  const model = shell.finish(LIT_COLOR, .3);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/** The Lab view: the south office on a deck stand-in, with its parking base below. */
export function createYardsSouthLab(low: boolean) {
  const office = createYardsSouth(low), garage = createYardsGarage(low);
  garage.group.traverse(o => { o.userData.labOnly = true; });
  office.group.add(garage.group, deckStage(-72, 59, -18, 16));
  // Raised so the parking base stands on the Lab floor instead of hiding under it.
  office.group.position.y = -GARAGE_FOOT;
  return { ...office, setNight(night: number) { office.setNight(night); garage.setNight(night); } };
}

/** The distant form (use beyond 1,150 m): one facade draw, a band for each floor. */
export function createYardsSouthFar(night = { value: 0 }) {
  const { body: b, mark, finish } = atlanticFacade('Atlantic Yards south office (far)', night);
  const random = rng(1079);
  const ring: P2[] = [[-67.8, 13.9], [-67.4, -2.3], [-41.6, -11.4], [-6.2, -16.6], [58.8, -16.2], [58.6, 15.2]];
  walls(ring).forEach((e, i) => {
    const quad = (y0: number, y1: number, out: number, color: string, d0 = 0, d1 = e.length) => {
      const p = e.at(d0, out), q = e.at(d1, out);
      b.quad([p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], color);
    };
    quad(0, SOUTH_PARAPET, 0, BRICK);
    // Five bands stand for the ten floors: the rows cannot be counted from 1,150 m.
    for (let f = 0; f < 5; f++) {
      const y = 1.2 + f * 7.6;
      quad(y, y + 4.8, .15, GLASS);
      litRuns(e.length, 100, 9, random, (d0, d1) => {
        const start = b.vertices;
        quad(y, y + 4.8, .2, GLASS, d0, d1);
        mark(start, -2);
      }, (i + f) % 2);
    }
  });
  for (const [x, y, z] of ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), [])) {
    const p = (i: number) => [ring[i][0], SOUTH_ROOF, ring[i][1]];
    b.tri(p(x), p(z), p(y), ROOF);
  }
  b.box(51, SOUTH_PENTHOUSE - SOUTH_ROOF, 12, 20.5, (SOUTH_PENTHOUSE + SOUTH_ROOF) / 2, -1, METAL);
  return finish();
}
