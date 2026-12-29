import { atlanticFacade } from './atlantic-facade';
import { BufferGeometry, Group, Mesh, MeshLambertMaterial, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { Builder, compactAttributes, pointInRing, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Local frame: +x east, +z south, in metres from the centroid of OSM way 1469757369 (the footprint is
 * within 0.2° of square to north). y = 0 is the retail deck, taken as 276.25 m NAVD88 (City y -47.55);
 * the parking levels hang below it on the Fowler and 20th Street sides.
 */
export const AMLI_FRAME = { way: 1469757369, lat: 33.793552, lon: -84.394583, axis: [1, 0] as P2, deckNavd88: 276.25 };
/** The foot of the podium: about Fowler Street at the north-east corner (268 m NAVD88). */
export const PODIUM_FOOT = -8.3;
/** The floor of the open parking bays, and the underside of the slab the apartments sit on. */
export const PARKING_FLOOR = -4.1, SOFFIT_Y = -.45;
/** Height of the top of floor `n` above the deck: a tall ground floor, then 3.1 m floors. */
export const floorTop = (n: number) => n <= 0 ? 0 : 4.2 + 3.1 * (n - 1);
const PARAPET = .9;
/** Roof heights (parapet tops): the west and north wings, the south wing and the five east terraces. */
export const ROOF_MAIN = /* @__PURE__ */ floorTop(10) + PARAPET, ROOF_SOUTH = /* @__PURE__ */ floorTop(8) + PARAPET;
export const TERRACE_FLOORS = [9, 8, 7, 6, 5];

export const WHITE = '#e4e5e3', NAVY = '#68727f', GLASS = '#39414c', BRICK = '#77736f';
const GREY = '#8d939a', ROOF_DECK = '#cfd0cc', UNIT = '#565a5e', CONCRETE = '#b4b1a9', RAIL = '#eef0f1', TRIM = '#f1f1ee';
const GARAGE = '#3a3936', CEILING = '#8e8a7f', DOOR = '#d9dad6';

/** The east wing's slanted street face and its court face, from the OSM outline. */
const eastX = (z: number) => 31 + (z + 56) * .171;
const courtX = (z: number) => Math.max(10.4, 12.6 + (z + 20.6) * .171);

/** East terrace boundaries from north to south: the tower ends at the first, the wing at the last. */
const STEPS = [-34, -25, -16, -7, 2, 11];
/** How far south the continuous balcony band reaches at each floor, lowest first: the terraces. */
const BAND_END = [11, 11, 2, -7, -16, -16, -25, -25, -34];

interface Block { ring: P2[]; floors: number; name: 'west' | 'north' | 'south' | 'terrace' }

export const BLOCKS: Block[] = [
  { name: 'west', floors: 10, ring: [[-35.2, -58], [-11, -58], [-11, 59], [-35.2, 59]] },
  { name: 'north', floors: 10, ring: [[-11, -58], [eastX(-58), -58], [eastX(-34), -34], [courtX(-34), -34], [10.8, -31.5], [-11, -31.5]] },
  { name: 'south', floors: 8, ring: [[-23.4, 59], [-11, 59], [-11, 40], [33, 40], [33, 64], [-23.4, 64]] },
  .../* @__PURE__ */ TERRACE_FLOORS.map((floors, i): Block => {
    const [z0, z1] = [STEPS[i], STEPS[i + 1]];
    return { name: 'terrace', floors, ring: [[courtX(z0), z0], [eastX(z0), z0], [eastX(z1), z1], [courtX(z1), z1]] };
  }),
];

/** The podium under everything, court included. */
export const PODIUM: P2[] = [[-35.2, -58], [eastX(-58), -58], [eastX(11), 11], [36, 40], [33, 64], [-23.4, 64], [-23.4, 59], [-35.2, 59]];

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

/** A wall edge with its outward normal. */
function edges(ring: P2[]) {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let n: P2 = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    if (pointInRing((a[0] + b[0]) / 2 + n[0] * .05, (a[1] + b[1]) / 2 + n[1] * .05, ring)) n = [-n[0], -n[1]];
    /** The point `d` metres along from `a`, `out` metres off the wall. */
    const at = (d: number, out = 0): P2 => [a[0] + (b[0] - a[0]) * d / length + n[0] * out, a[1] + (b[1] - a[1]) * d / length + n[1] * out];
    return { a, b, n, length, at };
  });
}
type Edge = ReturnType<typeof edges>[number];

function building(shell: Shell, low: boolean, trim: Builder) {
  const { body, lights, paint } = shell;
  const random = rng(1469);
  const surfaced = (surface: Parameters<typeof paint>[0], draw: () => void) => low ? draw() : paint(surface, draw);
  const stucco = surfaces.precast({ width: 6, height: 3.1, strength: .6 });
  const concrete = surfaces.concrete({ lift: 1.4 });
  const wall = (a: P2, b: P2, y0: number, y1: number, color: string, batch: Builder = body) =>
    batch.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], color);
  /** A rectangle on a wall, `d0`..`d1` along it and `out` off it. */
  const panel = (e: Edge, d0: number, d1: number, y0: number, y1: number, out: number, color: string, batch: Builder = body) =>
    wall(e.at(d0, out), e.at(d1, out), y0, y1, color, batch);
  /** A level strip between two distances off a wall. */
  const ledge = (e: Edge, d0: number, d1: number, y: number, near: number, far: number, color: string, batch: Builder = body) => {
    const [p, q, r, s] = [e.at(d0, near), e.at(d1, near), e.at(d1, far), e.at(d0, far)];
    batch.quad([p[0], y, p[1]], [q[0], y, q[1]], [r[0], y, r[1]], [s[0], y, s[1]], color);
  };
  const flat = (ring: P2[], y: number, color: string) => {
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
      const point = (i: number) => [ring[i][0], y, ring[i][1]];
      body.tri(point(a), point(c), point(b), color);
    }
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
    body.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, color);
  /** A balcony: slab, its white edge and the rail above it. */
  const balcony = (e: Edge, d0: number, d1: number, y: number, depth: number) => {
    // Low is just the white face of the slab and rail, standing off the wall.
    if (low) { panel(e, d0, d1, y - .28, y + .9, depth, RAIL); return; }
    ledge(e, d0, d1, y, 0, depth, CONCRETE);
    panel(e, d0, d1, y - .28, y, depth, TRIM);
    panel(e, d0, d1, y + .35, y + 1.08, depth, RAIL);
    panel(e, d0, d1, y + 1.02, y + 1.12, depth + .02, TRIM);
    for (const d of [d0, d1]) wall(e.at(d, 0), e.at(d, depth), y, y + 1.08, RAIL);
  };
  const pane = (e: Edge, d0: number, d1: number, y0: number, y1: number, lit: number) =>
    panel(e, d0, d1, y0, y1, .07, GLASS, random() < lit ? lights : body);

  for (const block of BLOCKS) {
    const top = floorTop(block.floors);
    // Coverage is probed once per wall, so the west wing's south face is split where the south wing begins.
    const walls: P2[] = block.name === 'west' ? [...block.ring.slice(0, 3), [-23.4, 59], block.ring[3]] : block.ring;
    for (const e of edges(walls)) {
      // What a neighbouring block already covers, probed just outside the wall's middle.
      const [px, pz] = e.at(e.length / 2, .4);
      const covered = BLOCKS.filter(o => o !== block && pointInRing(px, pz, o.ring)).reduce((h, o) => Math.max(h, floorTop(o.floors) + PARAPET), 0);
      if (covered >= top + PARAPET) continue;
      // The faces the photos show with continuous bands: the tower's and terraces' Fowler side.
      const fowler = e.n[0] > .9 && block.name !== 'south';
      const length = e.length;
      surfaced(stucco, () => panel(e, 0, length, covered, top + PARAPET, 0, WHITE));
      // The dark walls behind the Fowler balconies.
      const banded = (floor: number) => {
        if (!fowler) return 0;
        const south = BAND_END[floor];
        if (south === undefined) return 0;
        // Distance along the wall covered by the band, measured from its north end.
        const [z0, z1] = [Math.min(e.a[1], e.b[1]), Math.max(e.a[1], e.b[1])];
        return Math.max(0, Math.min(z1, south) - z0) / (z1 - z0) * length;
      };
      const forward = e.b[1] > e.a[1];
      const span = (d: number): [number, number] => forward ? [0, d] : [length - d, length];
      for (let floor = 0; floor < block.floors; floor++) {
        const y0 = floorTop(floor), y1 = floorTop(floor + 1);
        if (y1 <= covered + .5) continue;
        const reach = banded(floor);
        if (reach > 0) {
          const [d0, d1] = span(reach);
          panel(e, d0, d1, y0, y1 - .28, .035, NAVY);
        }
      }
      // Punched windows.
      const bay = low ? 5.6 : 2.9;
      const bays = Math.max(1, Math.floor((length - .6) / bay)), pitch = (length - .6) / bays;
      // Recessed balcony stacks, every few bays on the Market, 20th and court faces.
      const stack = (i: number) => !fowler && bays > 3 && i % 5 === 2;
      const first = (block.name === 'west' && e.n[0] < -.9) || (block.name === 'west' && e.n[1] > .9) ? 2 : 0;
      const from = Math.max(floorTop(first), covered);
      if (low) {
        // Painted: a dark strip up each column of windows, cut into panes by a white band at every floor.
        for (let i = 0; i < bays && from < top - 1; i++) {
          const d = .3 + i * pitch;
          panel(e, d + pitch * .25, d + pitch * .75, from, top - .5, .05, stack(i) ? NAVY : GLASS);
          for (let floor = first; floor < block.floors; floor++) {
            if (floorTop(floor) < covered - .5 || random() >= .1) continue;
            panel(e, d + pitch * .25, d + pitch * .75, floorTop(floor) + .45, floorTop(floor + 1) - .5, .1, GLASS, lights);
          }
        }
        for (let floor = Math.max(1, first); floor < block.floors; floor++) {
          if (floorTop(floor) > covered + .5) panel(e, 0, length, floorTop(floor) - .5, floorTop(floor) + .45, .15, WHITE);
        }
      } else for (let i = 0; i < bays; i++) {
        const d = .3 + i * pitch;
        if (stack(i) && from < top) panel(e, d, d + Math.min(pitch, 3.4), from, top, .045, NAVY);
        for (let floor = first; floor < block.floors; floor++) {
          const y0 = floorTop(floor), y1 = floorTop(floor + 1);
          if (y0 < covered - .5) continue;
          const wide = stack(i) || random() < .35;
          const width = Math.min(pitch - .5, wide ? pitch * .72 : pitch * .42);
          const at = d + (pitch - width) * (i % 2 ? .3 : .6);
          pane(e, at, at + width, y0 + .45, y1 - .5, .2);
          if (stack(i) && floor > 0) balcony(e, d, d + Math.min(pitch, 3.4), y0, .45);
        }
      }
      // The deep continuous balconies of the Fowler face, wrapping 9 m round the north-east corner.
      for (let floor = 0; floor < Math.min(block.floors, BAND_END.length); floor++) {
        const reach = banded(floor), y = floorTop(floor);
        if (reach > .5) {
          const [d0, d1] = span(reach);
          balcony(e, d0, d1, y, 1.5);
        }
      }
      if (block.name === 'north' && e.n[1] < -.9) {
        const east = e.a[0] > e.b[0];
        for (let floor = 0; floor < 9; floor++) balcony(e, ...(east ? [0, 8] as const : [length - 8, length] as const), floorTop(floor), 1.5);
      }
    }
    // Roof, just below the parapet.
    flat(block.ring, top + .2, ROOF_DECK);
  }

  // Stacked corner balconies: the Market and Tower Street corner, and the south wing's east end.
  const corner = (x: number, z: number, dx: number, dz: number, size: number, from: number, to: number) => {
    const faces: [P2, P2, P2][] = [[[x, z], [x + dx * size, z], [0, -dz]], [[x, z], [x, z + dz * size], [-dx, 0]]];
    for (const [a, c, n] of faces) {
      const e: Edge = { a, b: c, n, length: size, at: (d, o = 0) => [a[0] + (c[0] - a[0]) * d / size + n[0] * o, a[1] + (c[1] - a[1]) * d / size + n[1] * o] };
      for (let f = from; f < to; f++) balcony(e, 0, size, floorTop(f), 1.3);
    }
  };
  corner(-35.2, 59, 1, -1, 7, 2, 9);
  corner(33, 64, -1, -1, 6, 1, 7);
  corner(33, 40, -1, 1, 6, 1, 7);
  corner(-35.2, -58, 1, 1, 6, 2, 9);

  // The grey roof houses stepping up each terrace, and the rows of condensers on every roof.
  TERRACE_FLOORS.forEach((floors, i) => {
    const z0 = STEPS[i], z1 = STEPS[i + 1], y = floorTop(floors) + .2;
    const x = courtX((z0 + z1) / 2);
    box(x + 2, x + 11, y, y + 2.6, z0, z0 + 4.2, GREY);
    if (!low) for (let k = 0; k < 4; k++) box(x + 13 + k * 1.6, x + 14.1 + k * 1.6, y, y + .9, z0 + 4.8, z0 + 6.4, UNIT);
  });
  const units = (x0: number, z0: number, nx: number, nz: number, y: number) => {
    if (low) { flat([[x0, z0], [x0 + nx * 1.7, z0], [x0 + nx * 1.7, z0 + nz * 2.2], [x0, z0 + nz * 2.2]], y + .3, UNIT); return; }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) box(x0 + i * 1.7, x0 + i * 1.7 + 1.1, y, y + .9, z0 + j * 2.2, z0 + j * 2.2 + 1.3, UNIT);
  };
  const roofY = floorTop(10) + .2;
  for (const [x, z, nx, nz] of [[-28, -52, 2, 8], [-22, -30, 2, 7], [-28, -6, 2, 6], [-28, 18, 3, 5], [-28, 40, 2, 4], [-6, -53, 8, 2], [-6, -41, 6, 2], [13, -52, 5, 2]] as const) {
    units(x, z, nx, nz, roofY);
  }
  units(-4, 48, 8, 2, floorTop(8) + .2);
  units(19, 49, 5, 2, floorTop(8) + .2);
  box(-21, -15, roofY, roofY + 2.4, -24, -16, GREY);
  box(-21, -15, roofY, roofY + 2.4, 28, 36, GREY);

  // The Market Street plinth: two storeys of dark brick with shopfront glass, wrapping the south-west corner.
  const plinth: [P2, P2][] = [[[-35.2, -58], [-35.2, 59.8]], [[-36, 59], [-23.4, 59]]];
  // It stops just under the first balcony trim, so its cap and that slab never share a plane.
  const cap = floorTop(2) - .35;
  // The plinth stands 0.8 m proud; close its two ends.
  wall([-36, -58], [-35.2, -58], 0, cap, BRICK);
  wall([-23.4, 59], [-23.4, 59.8], 0, cap, BRICK);
  for (const [a, b] of plinth) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const out: P2 = a[0] === b[0] ? [-1, 0] : [0, 1];
    const e: Edge = { a, b, n: out, length, at: (d, o = 0) => [a[0] + (b[0] - a[0]) * d / length + out[0] * o, a[1] + (b[1] - a[1]) * d / length + out[1] * o] };
    surfaced(surfaces.brick({ colour: 'brown' }), () => panel(e, 0, length, 0, cap, .8, BRICK));
    // The south cap starts past the corner square the west one already covers.
    ledge(e, out[1] ? .8 : 0, length, cap, 0, .8, BRICK);
    const bays = Math.max(1, Math.round(length / 8));
    for (let i = 0; i < bays; i++) {
      const d0 = length * i / bays + 1.4, d1 = length * (i + 1) / bays - 1.4;
      panel(e, d0, d1, .3, 5, .85, GLASS, random() < .7 ? lights : body);
    }
  }
  // Tower Street entrance: pale columns under the first balcony floor, glass behind, a dark canopy.
  const tower = edges(BLOCKS[2].ring).find(e => e.n[1] > .9 && e.length > 40)!;
  panel(tower, 0, tower.length, 0, floorTop(1) - .3, .1, NAVY);
  // The long balcony bands over the entrance, on floors two to eight of the day photo's south-west view.
  const bands = [-18 - tower.a[0], 10 - tower.a[0]].map(d => tower.b[0] > tower.a[0] ? d : -d).sort((a, b) => a - b) as [number, number];
  panel(tower, ...bands, floorTop(1), floorTop(8) - .3, .055, NAVY);
  for (let f = 1; f < 8; f++) balcony(tower, ...bands, floorTop(f), 1.3);
  for (let d = 2; d < tower.length; d += low ? 14 : 7) {
    panel(tower, d + 1.4, d + 5, .2, 3.6, .14, GLASS, random() < .8 ? lights : body);
    box(tower.at(d)[0] - .45, tower.at(d)[0] + .45, 0, floorTop(1), 64 - .2, 64 + .9, DOOR);
  }
  box(-2, 12, 3.55, 3.95, 64, 66.4, UNIT);

  // Court: the deck garden between the wings, its lawn, pool and pavilion, open to Fowler.
  flat([[-11, -31.5], [courtX(-31.5), -31.5], [courtX(11), 11], [36, 40], [-11, 40]], .02, CONCRETE);
  flat([[-8, -17], [5, -17], [8, 8], [-8, 8]], .05, '#65804d');
  flat([[13, 26], [27, 26], [27, 35], [13, 35]], .08, '#4fa9bd');
  box(-11, 1, 3.3, 3.7, 9, 21, TRIM);
  if (!low) for (const [x, z] of [[-.2, 9.8], [-.2, 20.2], [-10.2, 9.8], [-10.2, 20.2]]) box(x, x + .4, 0, 3.3, z - .2, z + .2, UNIT);

  podium(shell, low, { panel, ledge, flat, box, surfaced, concrete });

  // The violet strip along the parapets of the tower and terraces, lit in the dusk photo.
  if (!low) for (const block of BLOCKS) {
    if (block.name !== 'terrace' && block.name !== 'north') continue;
    for (const e of edges(block.ring)) {
      if (!(e.n[0] > .9 || e.n[1] < -.9)) continue;
      const top = floorTop(block.floors) + PARAPET;
      const [a, b] = [e.at(0, .05), e.at(e.length, .05)];
      trim.quad([a[0], top - .32, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], [b[0], top - .32, b[1]], '#d9c4ee');
    }
  }
}

/** The two parking levels below the deck: a concrete base, then open bays under the recessed slab edge. */
function podium(shell: Shell, low: boolean, tools: {
  panel: (e: Edge, d0: number, d1: number, y0: number, y1: number, out: number, color: string, batch?: Builder) => void;
  ledge: (e: Edge, d0: number, d1: number, y: number, near: number, far: number, color: string, batch?: Builder) => void;
  flat: (ring: P2[], y: number, color: string) => void;
  box: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) => void;
  surfaced: (surface: ReturnType<typeof surfaces.concrete>, draw: () => void) => void;
  concrete: ReturnType<typeof surfaces.concrete>;
}) {
  const { panel, ledge, box, surfaced, concrete, flat } = tools;
  const { lights } = shell;
  for (const e of edges(PODIUM)) {
    // Fowler (east) and 20th Street (north) stand clear of the ground; the other sides meet the deck.
    const open = (e.n[0] > .7 || e.n[1] < -.7) && e.length > 8;
    if (!open) {
      surfaced(concrete, () => panel(e, 0, e.length, PODIUM_FOOT, 0, 0, CONCRETE));
      continue;
    }
    surfaced(concrete, () => panel(e, 0, e.length, PODIUM_FOOT, PARKING_FLOOR + .9, 0, CONCRETE));
    ledge(e, 0, e.length, PARKING_FLOOR, -5, 0, GARAGE);
    panel(e, 0, e.length, PARKING_FLOOR, SOFFIT_Y, -5, GARAGE);
    // The lit parking level, the brightest thing at the foot of the dusk photo.
    panel(e, .5, e.length - .5, PARKING_FLOOR + .7, PARKING_FLOOR + 1.7, -4.95, CEILING, lights);
    ledge(e, 0, e.length, SOFFIT_Y, -5, 0, CEILING);
    panel(e, 0, e.length, SOFFIT_Y, 0, 0, TRIM);
    ledge(e, 0, e.length, 0, -5, 0, CONCRETE);
    const bays = Math.max(1, Math.round(e.length / 8));
    for (let i = 0; i <= bays; i++) {
      const [x, z] = e.at(Math.min(e.length - .4, Math.max(.4, e.length * i / bays)), -1.1);
      const d = Math.min(e.length - .4, Math.max(.4, e.length * i / bays));
      if (low) panel(e, d - .35, d + .35, PARKING_FLOOR, SOFFIT_Y, -.75, CONCRETE);
      else box(x - .35, x + .35, PARKING_FLOOR, SOFFIT_Y, z - .35, z + .35, CONCRETE);
    }
    if (!low) for (let i = 0; i < bays; i++) {
      const d = e.length * (i + .5) / bays;
      ledge(e, d - .9, d + .9, SOFFIT_Y - .02, -3.2, -2.8, '#efe6cc', lights);
    }
  }
  // The deck over the court and under the wings.
  flat(PODIUM, -.02, CONCRETE);
  // 20th Street: the lit resident entrance, and the tall roll-up service doors at the west end.
  const north = edges(PODIUM).find(e => e.n[1] < -.9)!;
  const east = north.a[0] < north.b[0];
  const along = (x: number) => east ? x - north.a[0] : north.a[0] - x;
  const span = (x0: number, x1: number): [number, number] => east ? [along(x0), along(x1)] : [along(x1), along(x0)];
  panel(north, ...span(9, 17), PODIUM_FOOT, PODIUM_FOOT + 3.2, .06, GARAGE);
  panel(north, ...span(10, 16), PODIUM_FOOT + 2.6, PODIUM_FOOT + 2.95, .1, '#efe6cc', lights);
  for (const x of [-33, -24.5, -16]) panel(north, ...span(x, x + 6.5), PODIUM_FOOT, -.9, .08, DOOR);
  if (!low) for (const x of [-4, 2, 20, 27]) panel(north, ...span(x, x + .7), PODIUM_FOOT + 3, PODIUM_FOOT + 3.5, .1, '#efe6cc', lights);
}

export function createAmliAtlanticStation(low: boolean) {
  const site: VBuilding = { id: 'lab:amli-atlantic-station', h: null, floors: null, rings: [PODIUM] };
  const shell = localLandmarkShell([site], site, 'AMLI Atlantic Station', [0, 0], [1, 0], [], 0, 0)!;
  const trim = new Builder();
  building(shell, low, trim);
  const model = shell.finish('#ffd9a0', .6);
  let led: MeshLambertMaterial | null = null;
  if (!low) {
    led = new MeshLambertMaterial({ vertexColors: true, side: 2, emissive: '#8b3fd0', emissiveIntensity: 0 });
    const mesh = new Mesh<BufferGeometry, MeshLambertMaterial>(trim.geometry(), led);
    model.group.add(mesh);
  }
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  // The Lab's own stage: the low street, and the deck-level streets to the west and south.
  const stage = new Builder();
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
    stage.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, color);
  slab(-35.2, 70, PODIUM_FOOT - .4, PODIUM_FOOT - .05, -82, 64.1, '#77756f');
  slab(-62, -35.3, PODIUM_FOOT - .4, -.04, -74, 84, '#8b877e');
  slab(-35.3, 46, PODIUM_FOOT - .4, -.04, 64.1, 84, '#8b877e');
  const ground = new Mesh(stage.geometry(), new StaticLandmarkMaterial());
  ground.userData.labOnly = true;
  ground.receiveShadow = true;
  model.group.add(ground);
  return {
    ...model,
    setNight(night: number) {
      model.setNight(night);
      if (led) led.emissiveIntensity = night * 2.2;
    },
  };
}

// Fit the kit's punched windows (3.4 m) and Fowler ribbons (3.6 m) to the 3.1 m
// storeys by interpolating the shader's world-space base above the 4.2 m shop level.
export function createAmliAtlanticStationFar(night = { value: 0 }, deckY = -47.55) {
  const { body: b, mark, finish } = atlanticFacade('AMLI Atlantic Station (far)', night);
  const prism = (ring: P2[], y0: number, y1: number, wing?: Block['name']) => {
    for (const e of edges(ring)) {
      const { a, b: c } = e;
      const wall = (lo: number, hi: number, color: string) =>
        b.quad([a[0], lo, a[1]], [a[0], hi, a[1]], [c[0], hi, c[1]], [c[0], lo, c[1]], color);
      if (!wing) { wall(y0, y1, CONCRETE); continue; }
      const start = b.vertices;
      const fowler = e.n[0] > .9 && (wing === 'north' || wing === 'terrace');
      wall(y0, y1 - PARAPET, fowler ? '#b2b7c0' : '#bfc2c7');
      mark(start, fowler ? 1 : 0, y => deckY + (y - 4.2) * (1 - (fowler ? 3.6 : 3.4) / 3.1));
      wall(y1 - PARAPET, y1, WHITE);
    }
    for (const [x, y, z] of ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), [])) {
      const p = (i: number) => [ring[i][0], y1, ring[i][1]];
      b.tri(p(x), p(z), p(y), ROOF_DECK);
    }
  };
  prism(PODIUM, PODIUM_FOOT, 0);
  for (const block of BLOCKS) prism(block.ring, 0, floorTop(block.floors) + PARAPET, block.name);
  b.quad([13, .08, 26], [13, .08, 35], [27, .08, 35], [27, .08, 26], '#4fa9bd');
  return finish();
}
