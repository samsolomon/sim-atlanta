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

const BRICK = '#995040', STONE = '#cbbfae', GLASS = '#3a4650', FRAME = '#27252a', METAL = '#4d4a47';
const ROOF = '#cfd0cc', SEDUM = '#8d7656', TERRACE = '#b4aa98', COLUMN = '#d8d4cc', RAIL = '#2f2e2c';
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
        panel(e, i * step + gap, (i + 1) * step - gap, sill, head, .04, GLASS, random() < .34 ? lights : body);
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
  panel(north, s0, s1, NORTH_RIBBONS[1][0], NORTH_RIBBONS[3][1], .1, '#1d1c1f');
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
  const ring = rounded(NORTH_PLAN, NORTH_ROUNDED, 5, 1);
  walls(ring).forEach((e, i) => {
    const quad = (y0: number, y1: number, out: number, color: string, d0 = 0, d1 = e.length) => {
      const p = e.at(d0, out), q = e.at(d1, out);
      b.quad([p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], color);
    };
    quad(0, NORTH_PARAPET, 0, BRICK);
    if (e.length < 6) return;
    quad(.2, NORTH_GROUND - .4, .15, GLASS);
    NORTH_RIBBONS.forEach(([sill, head], floor) => {
      const start = b.vertices;
      quad(sill, head, .15, GLASS);
      if ((i + floor) % 3 === 0) mark(start, -2);
    });
  });
  for (const [x, y, z] of ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), [])) {
    const p = (i: number) => [ring[i][0], NORTH_PARAPET - .2, ring[i][1]];
    b.tri(p(x), p(z), p(y), ROOF);
  }
  b.box(57, NORTH_PENTHOUSE - NORTH_PARAPET + .2, 18.6, 1.5, (NORTH_PENTHOUSE + NORTH_PARAPET - .2) / 2, -3.5, METAL);
  return finish();
}
