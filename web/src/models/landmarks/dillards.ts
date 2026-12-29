import { DoubleSide, Group, Mesh, MeshLambertMaterial, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { atlanticFacade } from './atlantic-facade';
import { Builder, compactAttributes, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Atlantic Station's department store block (OSM way 269542267, its three building parts).
 * Local frame: +x east, +z south (City axes, no rotation). `origin` is the City x and z of the
 * footprint's centre. y = 0 is the parking deck's top, so the deck builder only rebases y. The
 * store starts there; the curved platform below it is a separate mesh.
 */
export const DILLARDS_FRAME = { origin: [-258, -4275.5] as P2, axis: [1, 0] as P2 };
/** The deck top in metres NAVD88, and the same in City y (City zero is 323.8 m). */
export const DECK_NAVD88 = 276.25, DECK_CITY_Y = -47.55;
/**
 * Heights above the deck. The 17.2 m store roof, 20.4 m bay crest, 5.9 m east strip roof, its
 * 8.4 m parapet and the 11.5 m north wing roof are from the 2018 USGS lidar; the rest are estimates.
 */
export const ROOF = 17.2, PARAPET = 17.8, SHOULDER = 18.6, CREST = 20.4;
export const EAST_ROOF = 5.9, EAST_PARAPET = 8.4, NORTH_PARAPET = 12;
/** The ramp deck under the Fowler wall: its level part, its low north end, and the road below it. */
export const PLATFORM = { top: -4.4, northTop: -8.8, ground: -13.2, south: 49.5, turn: 21.1, north: -.5 };

/** The store's plan: west, east, north and south faces, and the lower strips beside them. */
export const PLAN = { west: -54, mid: 35.5, east: 54, north: -23.5, south: 49.7, wingWest: -53.5, wingEast: 13.4, wingNorth: -50 };
/** The tall arched bays: the middle of the Market (z) and 17 1/2 (x) ones, their width, and the
 * ends (x) of the one beside the north wing. */
export const PAVILION = { west: 12.5, east: 21, south: -9, width: 22, north: [PLAN.wingEast, PLAN.mid] as const };

export const BRICK = '#c4765a', CREAM = '#d9ccb2', STONE = '#cfc6b3', GLASS = '#34404a';
const CONCRETE = '#b2ada3', SOFFIT = '#77736b';
const ROOFING = '#99968e', METAL = '#8b8d8f', AWNING = '#2f3236', FRAME = '#4a4440', DARK = '#2e2b29', TURF = '#5f7d45', SAIL = '#d9cfae';

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

/** A wall from `a` to `b`, seen with the building on the viewer's left in plan. */
function face(a: P2, b: P2) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  /** The point `t` metres along, `y` up and `out` metres in front of the wall. */
  const at = (t: number, y: number, out = 0) => [a[0] + dx * t + dz * out, y, a[1] + dz * t - dx * out];
  return { a, b, length, at };
}
type Face = ReturnType<typeof face>;

function building(shell: Shell, low: boolean) {
  const { body, lights, paint } = shell;
  const random = rng(265);
  const brick = (draw: () => void) => low ? draw() : paint(surfaces.brick(), draw);
  const stone = (draw: () => void) => low ? draw() : paint(surfaces.precast({ colour: 'warm' }), draw);

  const rect = (f: Face, t0: number, t1: number, y0: number, y1: number, color: string, out = 0, batch: Builder = body) =>
    batch.quad(f.at(t0, y0, out), f.at(t0, y1, out), f.at(t1, y1, out), f.at(t1, y0, out), color);
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, color: string) =>
    body.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
    shell.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color, color);

  /** A wall with a brick field, a pale plinth and a cream cornice under the parapet. */
  const wall = (f: Face, top: number, o: { foot?: number; color?: string; plinth?: boolean; from?: number; cornice?: boolean } = {}) => {
    const foot = o.foot ?? 0, from = o.from ?? 0;
    brick(() => rect(f, 0, f.length, foot, top, o.color ?? BRICK));
    if (o.plinth !== false) stone(() => rect(f, 0, f.length, from, from + 1, STONE, .06));
    if (o.cornice !== false) {
      rect(f, -.15, f.length + .15, top - 1.5, top - 1, CREAM, .18);
      rect(f, -.1, f.length + .1, top - .25, top + .05, CREAM, .12);
    }
  };

  /** A pane, lit at night with probability `lit`. */
  const pane = (f: Face, t0: number, t1: number, y0: number, y1: number, lit: number, out = .1) =>
    rect(f, t0, t1, y0, y1, GLASS, out, random() < lit ? lights : body);

  /** A window with a shallow arched head, `rise` high, and a cream surround at High. */
  const arched = (f: Face, t0: number, t1: number, y0: number, spring: number, rise: number, lit: number) => {
    const steps = low ? 3 : 8, mid = (t0 + t1) / 2, half = (t1 - t0) / 2;
    const batch = random() < lit ? lights : body;
    const head = (i: number, grow = 0, out = .1) => {
      const angle = Math.PI * (1 - i / steps);
      return f.at(mid + (half + grow) * Math.cos(angle), spring + (rise + grow) * Math.sin(angle), out);
    };
    rect(f, t0, t1, y0, spring, GLASS, .1, batch);
    for (let i = 0; i < steps; i++) batch.tri(f.at(mid, spring, .1), head(i), head(i + 1), GLASS);
    if (low) return;
    for (let i = 0; i < steps; i++) body.quad(head(i, 0, .14), head(i, .35, .14), head(i + 1, .35, .14), head(i + 1, 0, .14), CREAM);
    // The window's grid: uprights to the springing line and two bars across.
    const columns = Math.max(2, Math.round((t1 - t0) / 1.3));
    for (let k = 1; k < columns; k++) {
      const t = t0 + (t1 - t0) * k / columns;
      rect(f, t - .06, t + .06, y0, spring + rise * Math.sqrt(1 - ((t - mid) / half) ** 2), FRAME, .13);
    }
    const rows = Math.max(1, Math.round((spring - y0) / 1.7));
    for (let k = 1; k <= rows; k++) {
      const y = y0 + (spring - y0) * k / rows;
      rect(f, t0, t1, y - .06, y + .06, FRAME, .135);
    }
  };

  /** The raised, curved parapet over an arched bay, its crest in the middle. */
  const gable = (f: Face, t0: number, t1: number, color: string) => {
    const steps = low ? 6 : 16;
    const top = (s: number) => {
      // Flat shoulders, then a swell over the middle 60 %.
      const u = Math.min(1, Math.max(0, (s - .2) / .6));
      return SHOULDER + (CREST - SHOULDER) * Math.sin(u * Math.PI) ** 2;
    };
    const t = (i: number) => t0 + (t1 - t0) * i / steps;
    for (let i = 0; i < steps; i++) {
      const y0 = top(i / steps), y1 = top((i + 1) / steps);
      brick(() => body.quad(f.at(t(i), PARAPET, .05), f.at(t(i), y0, .05), f.at(t(i + 1), y1, .05), f.at(t(i + 1), PARAPET, .05), color));
      body.quad(f.at(t(i), y0 - .2, .25), f.at(t(i), y0 + .25, .25), f.at(t(i + 1), y1 + .25, .25), f.at(t(i + 1), y1 - .2, .25), CREAM);
      // Its back follows the same curve, and a coping closes the top, so it isn't hollow from above.
      brick(() => body.quad(f.at(t(i), ROOF, -.4), f.at(t(i + 1), ROOF, -.4), f.at(t(i + 1), y1 + .25, -.4), f.at(t(i), y0 + .25, -.4), color));
      body.quad(f.at(t(i), y0 + .25, -.4), f.at(t(i + 1), y1 + .25, -.4), f.at(t(i + 1), y1 + .25, .25), f.at(t(i), y0 + .25, .25), CREAM);
    }
    for (const s of [t0, t1]) brick(() => body.quad(f.at(s, PARAPET - 1, -.4), f.at(s, SHOULDER, -.4), f.at(s, SHOULDER, .05), f.at(s, PARAPET - 1, .05), color));
  };

  /** The three tall arched windows: the middle one tallest. */
  const arches = (f: Face, centre: number, sill: number) => {
    for (const [offset, width, spring] of [[-6.4, 4.6, 12.4], [0, 5.6, 13.6], [6.4, 4.6, 12.4]]) {
      arched(f, centre + offset - width / 2, centre + offset + width / 2, sill, spring, 1.3, 1);
    }
    // Piers between and beside them, with cream caps.
    for (const offset of [-9.8, -3.35, 3.35, 9.8]) {
      brick(() => rect(f, centre + offset - .55, centre + offset + .55, 0, 15.2, BRICK, .22));
      rect(f, centre + offset - .7, centre + offset + .7, 15.2, 15.6, CREAM, .26);
    }
  };

  /** A street entrance: pale surround, dark glazed doors and a plain canopy. No lettering. */
  const entrance = (f: Face, centre: number) => {
    stone(() => rect(f, centre - 6, centre + 6, 0, 5, STONE, .3));
    pane(f, centre - 4.2, centre + 4.2, 0, 3.3, 1, .34);
    if (!low) for (let k = 1; k < 6; k++) rect(f, centre - 4.2 + k * 1.4 - .05, centre - 4.2 + k * 1.4 + .05, 0, 3.3, FRAME, .37);
    const [x0, , z0] = f.at(centre - 7, 0, .1), [x1, , z1] = f.at(centre + 7, 0, 1.7);
    box(Math.min(x0, x1), Math.max(x0, x1), 4.6, 5.7, Math.min(z0, z1), Math.max(z0, z1), METAL);
  };

  /** Street bays: a shopfront under an awning, a square window and an arched one above. */
  const bays = (f: Face, from: number, to: number, count: number, shops = true) => {
    const width = (to - from) / count;
    for (let k = 0; k < count; k++) {
      const t0 = from + width * k, mid = t0 + width / 2, half = Math.min(2.2, width * .34);
      if (shops) {
        pane(f, t0 + .8, t0 + width - .8, .4, 3.6, .9);
        body.quad(f.at(t0 + .6, 3.8, 1), f.at(t0 + .6, 4.4, .1), f.at(t0 + width - .6, 4.4, .1), f.at(t0 + width - .6, 3.8, 1), AWNING);
      }
      pane(f, mid - half, mid + half, 6, 8.9, .18);
      arched(f, mid - half, mid + half, 10.4, 13, .7, .14);
      if (!low) {
        for (const y of [6, 10.4]) rect(f, mid - half - .2, mid + half + .2, y - .25, y, CREAM, .16);
        rect(f, mid - .06, mid + .06, 6, 8.9, FRAME, .13);
      }
      brick(() => rect(f, t0 - .4, t0 + .4, 0, 15.2, BRICK, .18));
      rect(f, t0 - .5, t0 + .5, 4.9, 5.3, CREAM, .22);
    }
  };

  const { west, mid, east, north, south, wingWest, wingEast, wingNorth } = PLAN;
  const half = PAVILION.width / 2;

  // West face, along Market Street: faces -x, so it runs north.
  const westFace = face([west, south], [west, north]);
  const westCentre = south - PAVILION.west;
  wall(westFace, PARAPET);
  bays(westFace, .6, westCentre - half, 4);
  bays(westFace, westCentre + half, westFace.length - .2, 4);
  arches(westFace, westCentre, 6.4);
  entrance(westFace, westCentre);
  gable(westFace, westCentre - half, westCentre + half, BRICK);

  // South face, along 17 1/2 Street: faces +z, so it runs west.
  const southFace = face([mid, south], [west, south]);
  const southCentre = mid - PAVILION.south;
  wall(southFace, PARAPET);
  bays(southFace, .6, southCentre - half, 5);
  bays(southFace, southCentre + half, southFace.length - .4, 5);
  arches(southFace, southCentre, 6.4);
  entrance(southFace, southCentre);
  gable(southFace, southCentre - half, southCentre + half, BRICK);

  // North face of the store: behind the north wing only the top is seen.
  wall(face([west, north], [wingEast, north]), PARAPET, { plinth: false });
  // Beside the wing, the tall arched wall that looks over the apron toward the Connector.
  const apronFace = face([wingEast, north], [mid, north]);
  wall(apronFace, PARAPET);
  arches(apronFace, apronFace.length / 2, 7);
  gable(apronFace, 0, apronFace.length, BRICK);
  // The store's upper east wall, set back above the Fowler strip: a row of small arched windows
  // and, in the middle, the raised bay.
  const upperEast = face([mid, north], [mid, south]);
  wall(upperEast, PARAPET, { color: BRICK, plinth: false, foot: EAST_ROOF - .7 });
  const middle = PAVILION.east - north;
  rect(upperEast, 0, upperEast.length, 11, 11.7, CREAM, .2);
  // Pairs between brick piers: four pairs north of the bay, and the one pair that shows south of it.
  for (const [side, pairs] of [[-1, 4], [1, 1]]) {
    for (let k = 0; k < pairs; k++) {
      const at = middle + side * (9.4 + k * 7.6);
      for (const t of [at, at + side * 3.3]) arched(upperEast, t - 1.3, t + 1.3, 12.1, 13.8, .8, .15);
      const pier = at + side * 5.45;
      brick(() => rect(upperEast, pier - .35, pier + .35, 11.7, 14.9, BRICK, .18));
      rect(upperEast, pier - .45, pier + .45, 14.9, 15.2, CREAM, .22);
    }
  }
  for (const [offset, width] of [[-4.6, 2.8], [0, 4.2], [4.6, 2.8]]) {
    arched(upperEast, middle + offset - width / 2, middle + offset + width / 2, 12.1, 14.2, .9, 1);
  }
  gable(upperEast, middle - 8, middle + 8, BRICK);

  // The low strip toward Fowler: plain brick from the deck up, under a deep cream cornice.
  const notch = east - 4.8, notchSouth = -10.5;
  const strip = (a: P2, b: P2) => {
    const f = face(a, b);
    wall(f, EAST_PARAPET, { color: BRICK });
    rect(f, -.2, f.length + .2, EAST_ROOF, EAST_ROOF + .5, CREAM, .22);
  };
  strip([mid, north], [notch, north]);
  strip([notch, north], [notch, notchSouth]);
  strip([notch, notchSouth], [east, notchSouth]);
  strip([east, notchSouth], [east, south]);
  strip([east, south], [mid, south]);

  // Roofs.
  flat(west, mid, north, south, ROOF, ROOFING);
  flat(mid, notch, north, notchSouth, EAST_ROOF, ROOFING);
  flat(mid, east, notchSouth, south, EAST_ROOF, ROOFING);
  // Plant: the ten large units and two on the low strip, read from the overhead.
  const units: [number, number][] = [[-37, -15], [-22, -15], [-37, -6], [7, -15], [7, -6], [-38, 32], [-38, 41], [-8, 40], [6, 33], [6, 42]];
  for (const [x, z] of low ? units.filter((_, i) => i % 2 === 0) : units) box(x - 3, x + 3, ROOF, ROOF + 1.8, z - 1.6, z + 1.6, METAL);
  for (const z of [0, 38]) box(43, 49, EAST_ROOF, EAST_ROOF + 1.5, z - 1.5, z + 1.5, METAL);
  box(-12, -7, ROOF, ROOF + 2.4, 8, 15, ROOFING);

  // The north wing: two tall storeys under a rooftop play deck.
  const step = 4.8, stepNorth = -44.8;
  const wingSouth = north;
  const upper = (f: Face, count: number) => {
    const width = f.length / count;
    for (let k = 0; k < count; k++) {
      pane(f, k * width + 1, (k + 1) * width - 1, 6.2, 9.6, .2);
      if (!low) {
        rect(f, k * width + .8, (k + 1) * width - .8, 5.9, 6.2, CREAM, .16);
        rect(f, (k + .5) * width - .06, (k + .5) * width + .06, 6.2, 9.6, FRAME, .13);
      }
      brick(() => rect(f, k * width - .35, k * width + .35, 0, 10.2, BRICK, .18));
    }
  };
  // West: the storefront corner carries on from the store.
  const wingW = face([wingWest, wingSouth], [wingWest, wingNorth]);
  wall(wingW, NORTH_PARAPET);
  upper(wingW, 4);
  for (let k = 0; k < 4; k++) pane(wingW, k * wingW.length / 4 + 1, (k + 1) * wingW.length / 4 - 1, .4, 3.8, .85);
  // North: windows over a recessed doorway.
  const wingN = face([wingWest, wingNorth], [step, wingNorth]);
  wall(wingN, NORTH_PARAPET);
  upper(wingN, 9);
  rect(wingN, wingN.length * .7, wingN.length * .7 + 7, 0, 4.2, DARK, .2);
  pane(wingN, wingN.length * .7 + 1.5, wingN.length * .7 + 5.5, 0, 3, 1, .24);
  for (let k = 0; k < 5; k++) pane(wingN, 4 + k * 6.5, 7.5 + k * 6.5, 1.2, 3.8, .5);
  wall(face([step, wingNorth], [step, stepNorth]), NORTH_PARAPET);
  wall(face([step, stepNorth], [wingEast, stepNorth]), NORTH_PARAPET);
  // East: the brick colonnade behind the round apron.
  const wingE = face([wingEast, stepNorth], [wingEast, wingSouth]);
  wall(wingE, NORTH_PARAPET, { plinth: false });
  upper(wingE, 5);
  rect(wingE, .6, wingE.length - .6, 0, 4.6, DARK, .08);
  for (let k = 0; k <= 5; k++) {
    const t = Math.min(wingE.length - .5, Math.max(.5, k * wingE.length / 5));
    stone(() => rect(wingE, t - .55, t + .55, 0, 1.8, STONE, .7));
    brick(() => rect(wingE, t - .45, t + .45, 1.8, 4.6, BRICK, .7));
    if (!low) for (const side of [-.55, .55]) body.quad(wingE.at(t + side, 0, .1), wingE.at(t + side, 4.6, .1), wingE.at(t + side, 4.6, .7), wingE.at(t + side, 0, .7), BRICK);
  }
  brick(() => rect(wingE, 0, wingE.length, 4.6, 5.4, BRICK, .75));
  for (let k = 0; k < 5; k++) pane(wingE, k * wingE.length / 5 + 1.2, (k + 1) * wingE.length / 5 - 1.2, .2, 3.6, .7, .14);

  // The play deck: turf, the shade sails seen from above and a small roof house.
  flat(wingWest, step, wingNorth, wingSouth, NORTH_PARAPET - .9, ROOFING);
  flat(step, wingEast, stepNorth, wingSouth, NORTH_PARAPET - .9, ROOFING);
  const deck = NORTH_PARAPET - .9;
  flat(wingWest + 2, wingEast - 2, stepNorth + 1, wingSouth - 6, deck + .04, TURF);
  for (const [x, z] of [[-46, -41], [-46, -34], [-19, -35], [-10, -37], [7, -40], [7, -33]]) {
    const c = [[x - 3.2, deck + 2.6, z - 3], [x - 3.2, deck + 2.6, z + 3], [x + 3.2, deck + 2.6, z + 3], [x + 3.2, deck + 2.6, z - 3]];
    for (let i = 0; i < 4; i++) body.tri(c[i], c[(i + 1) % 4], [x, deck + 3.5, z], SAIL);
    if (!low) for (const [px, , pz] of c) box(px - .08, px + .08, deck, deck + 2.6, pz - .08, pz + .08, METAL);
  }
  // The tall plant house among the sails, 17.7 m in the lidar.
  box(-6, 1, deck, 17.7, -43, -34, ROOFING);
}

export function createDillards(low: boolean) {
  const { west, east, north, south, wingWest, wingEast, wingNorth } = PLAN;
  const ring: P2[] = [[wingWest, wingNorth], [wingEast, wingNorth], [wingEast, north], [east, north], [east, south], [west, south]];
  const site: VBuilding = { id: 'lab:dillards', h: null, floors: null, rings: [ring] };
  const shell = localLandmarkShell([site], site, 'Atlantic Station department store', [0, 0], [1, 0], [], 0, 0)!;
  building(shell, low);
  const model = shell.finish('#ffd59a', .55);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/**
 * The curved ramp deck along the foot of the Fowler wall, with open bays between its square
 * columns. A separate mesh: the deck builder owns the deck, the roads that reach this and the lower
 * road, and can drop or batch this part on its own. Plan and levels from the overhead and lidar.
 */
export function createDillardsPlatform(low: boolean) {
  const { top, northTop, ground, south, turn, north } = PLATFORM;
  const inner = PLAN.east - .25;
  const curve: P2[] = [[59.5, turn], [65, 23.6], [69.5, 28.6], [74.5, 38.6], [77, 46.7], [78, south]];
  const outline: P2[] = [[inner, turn], ...(low ? curve.filter((_, i) => i % 2 === 0 || i === curve.length - 1) : curve), [inner, south]];
  const hole: P2[] = [[54.6, 31], [59, 31], [64, 39], [64, 43.5], [62, 45.5], [54.6, 45.5]];
  const site: VBuilding = { id: 'lab:dillards-platform', h: null, floors: null, rings: [outline] };
  const shell = localLandmarkShell([site], site, 'Atlantic Station department store platform', [0, 0], [1, 0], [], 0, 0)!;
  const { body, paint } = shell;
  const concrete = (draw: () => void) => low ? draw() : paint(surfaces.concrete({ colour: 'board' }), draw);
  const THICK = .8, RIM = 1;
  /** A fascia and rim along one edge of the slab, from height `a` to height `b`. */
  const edge = (p: P2, q: P2, a: number, b: number) => {
    concrete(() => body.quad([p[0], a - THICK, p[1]], [p[0], a + RIM, p[1]], [q[0], b + RIM, q[1]], [q[0], b - THICK, q[1]], CONCRETE));
  };
  concrete(() => {
    const flat2 = (ring: P2[]) => ring.map(([x, z]) => new Vector2(x, z));
    const all = [...outline, ...hole];
    for (const [a, b, c] of ShapeUtils.triangulateShape(flat2(outline), [flat2(hole)])) {
      const at = (i: number, y: number) => [all[i][0], y, all[i][1]];
      body.tri(at(a, top), at(b, top), at(c, top), CONCRETE);
      body.tri(at(a, top - THICK), at(c, top - THICK), at(b, top - THICK), SOFFIT);
    }
  });
  // The first side of the outline is where the slope joins the level deck: it has no rim.
  for (let i = 2; i < outline.length; i++) edge(outline[i - 1], outline[i], top, top);
  hole.forEach((p, i) => edge(p, hole[(i + 1) % hole.length], top, top));
  // The north end slopes down to the lower road beside the wall.
  const far = 61;
  concrete(() => {
    body.quad([inner, northTop, north], [inner, top, turn], [59.5, top, turn], [far, northTop, north], CONCRETE);
    body.quad([inner, northTop - THICK, north], [far, northTop - THICK, north], [59.5, top - THICK, turn], [inner, top - THICK, turn], SOFFIT);
  });
  edge([far, north], [59.5, turn], northTop, top);
  edge([inner, turn], [inner, north], top, northTop);
  // Square columns under the outer edge and beside the opening; the bays between them stay open.
  const column = ([x, z]: P2, under: number) =>
    concrete(() => shell.prism([[x - .45, z - .45], [x + .45, z - .45], [x + .45, z + .45], [x - .45, z + .45]], ground, under - THICK, CONCRETE, CONCRETE));
  for (const p of [[58.5, 22.5], [66.5, 27], [71.5, 34.5], [74.5, 41], [76, 48], [65.5, 39], [65.5, 46.8], [55.5, 24], [55.5, 47.5]] as P2[]) column(p, top);
  for (const z of [6, 13.5]) column([59, z], northTop + (top - northTop) * (z - north) / (turn - north));
  const model = shell.finish();
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/** What stands under and around the model, for the Lab only: the lower road and a plain deck. */
function labStage() {
  const b = new Builder();
  const g = PLATFORM.ground;
  b.quad([-140, g, -140], [-140, g, 140], [150, g, 140], [150, g, -140], '#8d8b85');
  // The streets on the other three sides are at deck level, so the deck carries on that way.
  const edge = PLAN.east - .4;
  b.quad([-140, -.15, -90], [-140, -.15, 140], [edge, -.15, 140], [edge, -.15, -90], '#b9b5ac');
  b.quad([edge, g, -90], [edge, -.15, -90], [edge, -.15, 140], [edge, g, 140], '#a9a59c');
  const mesh = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.name = 'Lab stage: lower road and deck stand-in';
  mesh.userData.labOnly = true;
  mesh.userData.outsideFit = true; // or the in-app view frames the ground, not the store
  mesh.receiveShadow = true;
  return mesh;
}

/** The Lab view: the store, its platform and the stand-in ground. */
export function createDillardsLab(low: boolean) {
  const store = createDillards(low), platform = createDillardsPlatform(low);
  store.group.add(platform.group, labStage());
  return store;
}

/** The distant stand-in: the three blocks and the raised east bay. */
export function createDillardsFar(night = { value: 0 }) {
  const { body: b, mark, finish } = atlanticFacade('Atlantic Station department store (far)', night);
  const { west, mid, east, north, south, wingWest, wingEast, wingNorth } = PLAN;
  const block = (x0: number, x1: number, z0: number, z1: number, foot: number, top: number, color: string) => {
    const ring: P2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4];
      b.quad([p[0], foot, p[1]], [p[0], top, p[1]], [q[0], top, q[1]], [q[0], foot, q[1]], color);
    });
    b.quad([x0, top, z0], [x0, top, z1], [x1, top, z1], [x1, top, z0], ROOFING);
  };
  block(west, mid, north, south, 0, PARAPET, BRICK);
  block(mid, east, north, south, 0, EAST_PARAPET, BRICK);
  block(mid - .1, mid, PAVILION.east - 8, PAVILION.east + 8, PARAPET, SHOULDER, BRICK);
  block(wingWest, wingEast, wingNorth, north, 0, NORTH_PARAPET, BRICK);
  // Keep the lower Fowler strip solid brick. The four raised bays and the north
  // wing storefronts carry the light, in the same draw as the masonry (style -2).
  const pane = (f: Face, centre: number, width: number, sill: number, head: number, lit = true) => {
    const lo = centre - width / 2, hi = centre + width / 2, start = b.vertices;
    b.quad(f.at(lo, sill, .2), f.at(lo, head, .2), f.at(hi, head, .2), f.at(hi, sill, .2), GLASS);
    if (lit) mark(start, -2);
  };
  const bay = (f: Face, centre: number, upper = false) => {
    for (const side of [-1, 0, 1]) {
      pane(f, centre + side * (upper ? 4.6 : 6.4), upper ? (side ? 2.8 : 4.2) : (side ? 4.6 : 5.6),
        upper ? 12.1 : 6.8, side ? 13.5 : 15);
    }
  };
  bay(face([west, south], [west, north]), south - PAVILION.west);
  bay(face([mid, south], [west, south]), mid - PAVILION.south);
  bay(face([wingEast, north], [mid, north]), (mid - wingEast) / 2);
  bay(face([mid, north], [mid, south]), PAVILION.east - north, true);
  const cornice = (f: Face, top: number) => b.quad(f.at(0, top - 1, .15), f.at(0, top, .15),
    f.at(f.length, top, .15), f.at(f.length, top - 1, .15), CREAM);
  cornice(face([east, north], [east, south]), EAST_PARAPET);
  cornice(face([mid, north], [mid, south]), 11.7);
  const wing = face([wingWest, wingNorth], [wingEast, wingNorth]);
  cornice(wing, NORTH_PARAPET);
  for (let i = 0; i < 9; i++) pane(wing, (i + .5) * wing.length / 9, 4, 5, 9, i % 4 === 1);
  for (let i = 0; i < 5; i++) pane(wing, 5.75 + i * 6.5, 3.5, 1.2, 3.8, i % 2 === 0);
  return finish();
}
