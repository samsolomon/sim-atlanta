import { DoubleSide, Group, Mesh, MeshLambertMaterial, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { atlanticFacade } from './atlantic-facade';
import { Builder, compactAttributes, pointInRing, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * The hotel at 17th and State, Atlantic Station (OSM way 884897813). Local frame: +x east, +z south,
 * `origin` City x and z. y = 0 is the deck top, 276.25 m NAVD88. It was built after the Georgia point
 * cloud was flown, so heights are estimated from street photos. No hotel name or logo.
 */
export const HOTEL_FRAME = { origin: [-629.5, -4092.8] as P2, axis: [1, 0] as P2 };
export const GROUND = 5.6, PITCH = 3.4, FLOORS = 5, ROOF = GROUND + PITCH * FLOORS + .2, PARAPET = 24, WING = 6;
export const BRICK = '#a3a4a4', TAN = '#d8cfba', PALE = '#d9d6cd', GLASS = '#8598a8', BLUE = '#6f9bd0';
const FRAME = '#e6e3da', DARK = '#5a5d62', ROOFING = '#9c9a94', LAMP = '#ffdca6';

const local = ([x, z]: P2): P2 => [x - HOTEL_FRAME.origin[0], z - HOTEL_FRAME.origin[1]];
/** The six-storey outline from the two OSM parts, without the low wing in the middle of the east side. */
export const PLAN: P2[] = ([
  [-647.8, -4054.6], [-613.1, -4054.3], [-613, -4066.1], [-611, -4066.1], [-611, -4079.3], [-627.3, -4079.4],
  [-627.1, -4112.2], [-612.3, -4112.1], [-612.1, -4131.3], [-643.9, -4131.4], [-643.9, -4129.3], [-646.2, -4129.3],
  [-646.3, -4124.9], [-647.3, -4124.9],
] as P2[]).map(local);
/** The single-storey wing that fills the notch. */
export const WING_PLAN: P2[] = ([[-627.2, -4112.2], [-612.3, -4112.1], [-612.4, -4079.3], [-627.3, -4079.4]] as P2[]).map(local);
const [WEST_X, NORTH_Z] = local([-647.3, -4131.4]);
/** The stucco bay with the entrance and the stair's blue glass runs this far east of State. */
const ENTRY = WEST_X + 12;

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

/** Each wall with its outward normal and a point `t` metres along and `out` metres off it. */
function walls(ring: P2[]) {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let n: P2 = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    if (pointInRing((a[0] + b[0]) / 2 + n[0] * .05, (a[1] + b[1]) / 2 + n[1] * .05, ring)) n = [-n[0], -n[1]];
    const p = (t: number, y: number, out = 0) => [a[0] + (b[0] - a[0]) * t / length + n[0] * out, y, a[1] + (b[1] - a[1]) * t / length + n[1] * out];
    return { a, b, n, length, p };
  });
}
type Wall = ReturnType<typeof walls>[number];

/** What a wall wears: the north entry and the south face differ from the grey brick. */
function dress(w: Wall) {
  if (w.n[1] > .9 && w.length > 25) return 'pale';
  return 'brick';
}

function building(shell: Shell, low: boolean) {
  const { body, lights, paint } = shell;
  const random = rng(884);
  const brick = (draw: () => void) => low ? draw() : paint(surfaces.brick({ colour: 'brown' }), draw);
  const stucco = (draw: () => void) => low ? draw() : paint(surfaces.stucco(), draw);
  const rect = (w: Wall, t0: number, t1: number, y0: number, y1: number, color: string, out = 0, batch: Builder = body) =>
    batch.quad(w.p(t0, y0, out), w.p(t0, y1, out), w.p(t1, y1, out), w.p(t1, y0, out), color);
  const pane = (w: Wall, t0: number, t1: number, y0: number, y1: number, lit: number, color = GLASS) => {
    rect(w, t0, t1, y0, y1, color, .08, random() < lit ? lights : body);
    if (low) return;
    rect(w, t0 - .15, t1 + .15, y1, y1 + .28, FRAME, .12);
    rect(w, t0 - .12, t1 + .12, y0 - .12, y0, FRAME, .14);
    rect(w, (t0 + t1) / 2 - .04, (t0 + t1) / 2 + .04, y0, y1, DARK, .1);
  };

  for (const w of walls(PLAN)) {
    const pale = dress(w) === 'pale';
    (pale ? stucco : brick)(() => rect(w, 0, w.length, 0, PARAPET, pale ? PALE : BRICK));
    // The pale top storey band over the brick, the ground floor's cornice and the coping.
    if (!pale) stucco(() => rect(w, 0, w.length, GROUND + PITCH * 4 + .1, PARAPET - .4, TAN, .03));
    rect(w, 0, w.length, GROUND, GROUND + .5, FRAME, .12);
    rect(w, 0, w.length, PARAPET - .4, PARAPET, FRAME, .14);
    if (w.length < 6) continue;
    const bays = Math.max(1, Math.round(w.length / 4.4)), width = w.length / bays;
    for (let i = 0; i < bays; i++) {
      const t0 = i * width, mid = t0 + width / 2;
      const x = w.p(mid, 0)[0];
      // Stucco bays: every third on State, and the entry end of the 17th Street face.
      const entry = w.n[1] < -.9 && x < ENTRY;
      const bay = entry || w.n[0] < -.9 && i % 3 === 1;
      if (bay) stucco(() => rect(w, t0, t0 + width, GROUND + .5, PARAPET - .4, TAN, .05));
      const blue = entry && x > ENTRY - width;
      for (let f = 0; f < FLOORS; f++) {
        const y = GROUND + .2 + f * PITCH;
        if (blue) rect(w, mid - 1.1, mid + 1.1, y + .4, y + PITCH, BLUE, .1, f % 2 ? lights : body);
        else pane(w, mid - 1, mid + 1, y + 1, y + 2.8, .28);
      }
      // Tall ground floor windows.
      pane(w, t0 + .7, t0 + width - .7, 1.4, 4.5, .7);
    }
    // A plinth course, and a slim lamp between the ground windows.
    rect(w, 0, w.length, 0, .9, DARK, .1);
    for (let i = 1; i < bays; i += low ? 3 : 2) rect(w, i * width - .12, i * width + .12, 2.4, 3.6, FRAME, .16, lights);
  }

  // The entrance canopy on 17th Street.
  const cx = WEST_X + 6;
  shell.prism([[cx - 5, NORTH_Z - 2.6], [cx + 5, NORTH_Z - 2.6], [cx + 5, NORTH_Z + 1], [cx - 5, NORTH_Z + 1]], 4.3, 5, TAN, FRAME);
  lights.quad([cx - 3, 4.26, NORTH_Z - 2], [cx + 3, 4.26, NORTH_Z - 2], [cx + 3, 4.26, NORTH_Z - .4], [cx - 3, 4.26, NORTH_Z - .4], LAMP);

  const roof = (ring: P2[], y: number) => {
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
      const p = (i: number) => [ring[i][0], y, ring[i][1]];
      body.tri(p(a), p(c), p(b), ROOFING);
    }
  };
  roof(PLAN, ROOF);
  roof(WING_PLAN, WING);
  for (const w of walls(WING_PLAN)) {
    if (w.n[0] < -.9) continue; // the inner side stands against the main block
    brick(() => rect(w, 0, w.length, 0, WING, BRICK));
    rect(w, 0, w.length, WING - .35, WING, FRAME, .1);
    const bays = Math.max(1, Math.round(w.length / 5));
    for (let i = 0; i < bays; i++) pane(w, i * w.length / bays + .8, (i + 1) * w.length / bays - .8, 1.2, 4.2, .6);
  }
  // Roof plant and the stair head over the entry (estimated).
  const [sx, sz] = local([-645, -4128]);
  shell.prism([[sx, sz], [sx + 8, sz], [sx + 8, sz + 6], [sx, sz + 6]], ROOF, PARAPET + 1.6, TAN, ROOFING);
  for (const [x, z] of [[-640, -4112], [-640, -4090], [-636, -4068]].map(p => local(p as P2))) {
    shell.prism([[x, z], [x + 5, z], [x + 5, z + 8], [x, z + 8]], ROOF, ROOF + 1.5, '#b4b4ae', '#b4b4ae');
  }
}

export function createAtlanticHotel(low: boolean) {
  const site: VBuilding = { id: 'lab:atlantic-hotel', h: null, floors: null, rings: [PLAN] };
  const shell = localLandmarkShell([site], site, 'Atlantic Station hotel', [0, 0], [1, 0], [], 0, 0)!;
  building(shell, low);
  const model = shell.finish(LAMP, .65);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/** The Lab view: the hotel on a stand-in for the deck. */
export function createAtlanticHotelLab(low: boolean) {
  const model = createAtlanticHotel(low);
  const b = new Builder();
  b.quad([-24, -.08, -45], [-24, -.08, 45], [24, -.08, 45], [24, -.08, -45], '#a9a59c');
  const stage = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  stage.name = 'Lab stage: deck stand-in';
  stage.userData.labOnly = true;
  stage.userData.outsideFit = true;
  stage.receiveShadow = true;
  model.group.add(stage);
  return model;
}

/** The distant form: the blocks' walls with one window band a floor, one draw. */
export function createAtlanticHotelFar(night = { value: 0 }) {
  const { body: b, mark, finish } = atlanticFacade('Atlantic Station hotel (far)', night);
  const ring: P2[] = ([
    [-647.8, -4054.6], [-611, -4054.6], [-611, -4079.3], [-627.3, -4079.4], [-627.1, -4112.2], [-612.3, -4112.1],
    [-612.1, -4131.3], [-647.3, -4131.4],
  ] as P2[]).map(local);
  walls(ring).forEach((w, i) => {
    const quad = (y0: number, y1: number, color: string, out: number) => b.quad(w.p(0, y0, out), w.p(0, y1, out), w.p(w.length, y1, out), w.p(w.length, y0, out), color);
    quad(0, PARAPET, dress(w) === 'pale' ? PALE : BRICK, 0);
    // Short runs of glass, so that only some of them light.
    const runs = Math.max(1, Math.round(w.length / 14)), run = w.length / runs;
    for (let f = -1; f < FLOORS; f++) {
      const y = f < 0 ? 1.4 : GROUND + 1.2 + f * PITCH, top = y + (f < 0 ? 3.1 : 1.8);
      for (let r = 0; r < runs; r++) {
        const t0 = r * run + .6, t1 = (r + 1) * run - .6, start = b.vertices;
        if (t1 <= t0) continue;
        b.quad(w.p(t0, y, .15), w.p(t0, top, .15), w.p(t1, top, .15), w.p(t1, y, .15), GLASS);
        if ((i + f * 2 + r * 3 + 5) % 5 === 0) mark(start, -2);
      }
    }
  });
  for (const [x, y, z] of ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), [])) {
    const p = (i: number) => [ring[i][0], ROOF, ring[i][1]];
    b.tri(p(x), p(z), p(y), ROOFING);
  }
  return finish() as Group;
}
