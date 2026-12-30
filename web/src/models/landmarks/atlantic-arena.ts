import { DoubleSide, Group, Mesh, MeshLambertMaterial } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { atlanticFacade } from './atlantic-facade';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * The basketball arena on 17th Street at Atlantic Station (OSM way 1078514010): a long ribbed-metal
 * vault with flat end walls. Local frame: +x east, +z south, `origin` City x and z. y = 0 is the deck
 * top, 276.25 m NAVD88, which is where 17th Street meets the north side. The ground to the east is
 * lower, and the end wall runs down to it: the map's 26 m is that base to the crest. It was built
 * after the Georgia point cloud was flown, so every height is an estimate from street photos. The end
 * walls are placed from the same photos: the busy east end over its terrace, and the plain west end.
 * Sign bands and the badge plate are blank: no team lettering or logo.
 */
export const ARENA_FRAME = { origin: [-444.2, -4100] as P2, axis: [1, 0] as P2 };
export const HALF_LENGTH = 46.6, HALF_WIDTH = 26;
/** Where the straight side walls end, and the top of the vault. */
export const SPRING = 7.5, CREST = 17;
/** The base of the walls on the low side, below the deck: the map's 26 m under the crest. */
export const BOTTOM = CREST - 26;
export const METAL = '#dcdedc', ROOF = '#c3c8cc', RIB = '#a9aeb2', BASE = '#6c6d70';
const CANOPY = '#85888c', DOOR = '#76838c', LAMP = '#ffe2b0';
const BASE_RIB = '#56575a', SIGN = '#cfcfca', TRIM = '#45474b', STONE = '#c9c3b4', SHRUB = '#5f6e4c', UMBRELLA = '#a8866a';
/** The top of the east end's dark lower wall, 6.7 m above its foot. */
const BASE_TOP = BOTTOM + 6.7;

/** The vault's section: height at `u`, from -1 at the north wall to 1 at the south. */
export const vaultAt = (u: number) => SPRING + (CREST - SPRING) * Math.max(0, 1 - Math.abs(u) ** 2.4) ** .62;

/** Section points from the north eave to the south eave, closer together near the steep shoulders. */
function section(steps: number) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = -Math.cos(Math.PI * i / steps);
    return [u * HALF_WIDTH, vaultAt(u)] as const;
  });
}

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;
type End = (s: -1 | 1, z0: number, z1: number, y0: number, y1: number, out: number, color: string, batch?: Builder) => void;

/**
 * Both end walls, in upright strips under the vault. The strips follow the section's own points so
 * the wall meets the roof. Ribs are flush colour (High only); the east end is dark below.
 */
function endWalls(body: Builder, points: readonly (readonly [number, number])[], low: boolean) {
  const L = HALF_LENGTH, W = HALF_WIDTH;
  const roof = (z: number) => {
    const i = Math.max(1, points.findIndex(p => p[0] >= z - 1e-6));
    const [z0, y0] = points[i - 1], [z1, y1] = points[i];
    return y0 + (y1 - y0) * (z - z0) / (z1 - z0);
  };
  const ribs: [number, number][] = [];
  if (!low) for (let z = -W + 2.6; z < W - 1; z += 2.6) ribs.push([z - .2, z + .2]);
  const cuts = [...new Set([...points.map(p => p[0]), ...ribs.flat()])].sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const z0 = cuts[i - 1], z1 = cuts[i], y0 = roof(z0), y1 = roof(z1), mid = (z0 + z1) / 2;
    const rib = ribs.some(([a, b]) => mid > a && mid < b);
    body.quad([-L, BOTTOM, z0], [-L, BOTTOM, z1], [-L, y1, z1], [-L, y0, z0], rib ? RIB : METAL);
    body.quad([L, BASE_TOP, z1], [L, BASE_TOP, z0], [L, y0, z0], [L, y1, z1], rib ? RIB : METAL);
    body.quad([L, BOTTOM, z1], [L, BOTTOM, z0], [L, BASE_TOP, z0], [L, BASE_TOP, z1], rib ? BASE_RIB : BASE);
  }
}

/** A dark louvre with two pale blades. */
function louvre(end: End, s: -1 | 1, z: number, y: number, low: boolean) {
  end(s, z - .9, z + .9, y, y + .8, .06, TRIM);
  if (!low) for (const h of [.2, .5]) end(s, z - .8, z + .8, y + h, y + h + .1, .09, RIB);
}

/**
 * The east end, seen from Market Street (Street View, December 2025). +z is south, the viewer's left.
 * The terrace's drop to the parking below is not modelled: its furniture stands at the wall's foot.
 */
function eastEnd(shell: Shell, end: End, low: boolean) {
  const { body, lights } = shell;
  const L = HALF_LENGTH, y = BOTTOM;
  const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color: string) =>
    shell.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color, color);
  // The entrance at the south corner: glazed doors, a flat canopy, and the sign board on it.
  for (let k = 0; k < 4; k++) end(1, 19 + k * 1.65, 20.45 + k * 1.65, y, y + 2.7, .12, DOOR, lights);
  box(L, L + 1.9, 17, 26, y + 2.9, y + 3.2, TRIM);
  lights.quad([L + .2, y + 2.89, 18], [L + 1.6, y + 2.89, 18], [L + 1.6, y + 2.89, 25], [L + .2, y + 2.89, 25], LAMP);
  box(L + 1.5, L + 1.75, 18, 25, y + 3.2, y + 4.2, TRIM);
  body.quad([L + 1.76, y + 3.45, 24.5], [L + 1.76, y + 3.45, 18.5], [L + 1.76, y + 3.95, 18.5], [L + 1.76, y + 3.95, 24.5], SIGN);
  // The roll-up door, and a single door beyond it.
  end(1, -20.7, -15.5, y, y + 4, .1, '#7a7c80');
  if (!low) for (let h = .5; h < 4; h += .5) end(1, -20.7, -15.5, y + h, y + h + .06, .13, TRIM);
  end(1, -25.4, -24.2, y, y + 2.5, .12, DOOR);
  louvre(end, 1, -21.4, 7.2, low);
  // The badge plate, blank: a chamfered dark board with a paler inset.
  for (const [hw, hh, out, color] of [[2.2, 2.5, .2, TRIM], [1.7, 2, .24, '#77797e']] as const) {
    const c = .7, cy = 10.5;
    const ring = [[-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c], [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c]];
    for (let i = 0; i < 8; i++) {
      const [z0, y0] = ring[i], [z1, y1] = ring[(i + 1) % 8];
      body.tri([L + out, cy, 0], [L + out, cy + y1, z1], [L + out, cy + y0, z0], color);
    }
  }
  // One globe lamp on the dark wall (seen), and one over the roll-up door (estimated).
  end(1, -.35, .35, y + 5.4, y + 6.1, .16, LAMP, lights);
  end(1, -18.4, -17.8, y + 4.5, y + 5, .16, LAMP, lights);
  // Terrace: stone planters with shrubs, and closed café umbrellas.
  for (const z of [13, 8.6, 3.7, -3]) {
    box(L + 2.6, L + 3.8, z - .7, z + .7, y, y + 1, STONE);
    if (!low) box(L + 2.9, L + 3.5, z - .3, z + .3, y + 1, y + 2, SHRUB);
  }
  for (const z of [-7.3, -10.6, -13.8]) {
    box(L + 1.9, L + 2.1, z - .1, z + .1, y, y + 1.1, TRIM);
    const top = [L + 2, y + 2.7, z];
    const foot = [[L + 1.55, z - .45], [L + 2.45, z - .45], [L + 2.45, z + .45], [L + 1.55, z + .45]];
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = foot[i], [x1, z1] = foot[(i + 1) % 4];
      body.tri([x0, y + 1.1, z0], top, [x1, y + 1.1, z1], UMBRELLA);
    }
  }
}

function building(shell: Shell, low: boolean) {
  const { body, lights, paint } = shell;
  const metal = (draw: () => void) => low ? draw() : paint(surfaces.metal(), draw);
  const L = HALF_LENGTH, W = HALF_WIDTH;
  const points = section(low ? 14 : 20);
  const quad = (a: number[], b: number[], c: number[], d: number[], color: string, batch: Builder = body) => batch.quad(a, b, c, d, color);
  /** A panel on a side wall (z = ±W), `out` metres proud. */
  const side = (s: -1 | 1, x0: number, x1: number, y0: number, y1: number, out: number, color: string, batch: Builder = body) => {
    const z = s * (W + out);
    if (s > 0) quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color, batch);
    else quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], color, batch);
  };
  /** A panel on an end wall (x = ±L). */
  const end = (s: -1 | 1, z0: number, z1: number, y0: number, y1: number, out: number, color: string, batch: Builder = body) => {
    const x = s * (L + out);
    if (s > 0) quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], color, batch);
    else quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], color, batch);
  };

  // Standing ribs are flush strips of a darker colour: raised ones ink into speckles.
  const spacing = low ? 7.75 : 3.1, rib = .34;
  const cuts = [-L];
  for (let x = -L + spacing; x < L - 1; x += spacing) cuts.push(x - rib / 2, x + rib / 2);
  cuts.push(L);
  const strips = cuts.slice(1).map((x1, i) => [cuts[i], x1, i % 2 === 1] as const);

  metal(() => {
    for (const s of [-1, 1] as const) {
      if (low) side(s, -L, L, BOTTOM, SPRING, 0, METAL);
      else for (const [x0, x1, dark] of strips) side(s, x0, x1, BOTTOM, SPRING, 0, dark ? RIB : METAL);
    }
    for (let i = 1; i < points.length; i++) {
      const [z0, y0] = points[i - 1], [z1, y1] = points[i];
      for (const [x0, x1, dark] of strips) quad([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0], dark ? RIB : ROOF);
    }
  });

  endWalls(body, points, low);
  eastEnd(shell, end, low);
  // The west end is plain down to the ground: two louvres (seen), nothing else.
  for (const [z, y] of [[-17, 6.4], [18, 5.6]]) louvre(end, -1, z, y, low);
  // Three small windows low on the south side, near the west end.
  for (const [x, y] of [[-L + 8, BOTTOM + 4], [-L + 17, BOTTOM + 3], [-L + 17, BOTTOM + 10]]) side(1, x, x + 1.1, y, y + 2.4, .1, TRIM);
  // Entrances on 17th Street: a flat dark canopy over glazed doors. Night lighting is estimated.
  for (const x of [8, 31]) {
    for (let k = 0; k < 3; k++) side(-1, x - 3.3 + k * 2.3, x - 1.4 + k * 2.3, 0, 3, .08, DOOR, lights);
    lights.quad([x - 3.6, 3.36, -W - 2.1], [x + 3.6, 3.36, -W - 2.1], [x + 3.6, 3.36, -W - .3], [x - 3.6, 3.36, -W - .3], LAMP);
    shell.prism([[x - 5, -W - 2.6], [x + 5, -W - 2.6], [x + 5, -W], [x - 5, -W]], 3.4, 3.85, CANOPY, CANOPY);
    if (!low) for (const post of [x - 4.7, x + 4.5]) shell.prism([[post, -W - 2.5], [post + .25, -W - 2.5], [post + .25, -W - 2.25], [post, -W - 2.25]], 0, 3.4, CANOPY, CANOPY);
  }
  // Wall lamps along both long sides and the east end.
  for (let x = -L + 7; x < L - 4; x += low ? 15.5 : 9.3) {
    for (const s of [-1, 1] as const) side(s, x - .45, x + .45, 4.1, 4.75, .12, LAMP, lights);
  }
}

export function createAtlanticArena(low: boolean) {
  const L = HALF_LENGTH, W = HALF_WIDTH;
  const ring: P2[] = [[-L, -W], [L, -W], [L, W], [-L, W]];
  const site: VBuilding = { id: 'lab:atlantic-arena', h: null, floors: null, rings: [ring] };
  const shell = localLandmarkShell([site], site, 'Atlantic Station arena', [0, 0], [1, 0], [], 0, 0)!;
  building(shell, low);
  const model = shell.finish(LAMP, 1);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/** The Lab view: the arena on a stand-in for the deck. */
export function createAtlanticArenaLab(low: boolean) {
  const model = createAtlanticArena(low);
  const b = new Builder();
  const x = HALF_LENGTH + 6, z = HALF_WIDTH + 8;
  // Low ground all round, with 17th Street's deck along the north side.
  b.quad([-x, BOTTOM - .08, -z], [-x, BOTTOM - .08, z], [x, BOTTOM - .08, z], [x, BOTTOM - .08, -z], '#a9a59c');
  const north = -HALF_WIDTH - .02;
  b.quad([-x, -.08, -z], [-x, -.08, north], [x, -.08, north], [x, -.08, -z], '#b9b6ae');
  b.quad([-x, BOTTOM, north], [x, BOTTOM, north], [x, -.08, north], [-x, -.08, north], '#8d8a83');
  const stage = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  stage.name = 'Lab stage: deck stand-in';
  stage.userData.labOnly = true;
  stage.userData.outsideFit = true;
  stage.receiveShadow = true;
  model.group.add(stage);
  return model;
}

/** The distant form: the vault in six facets with its ends, one draw. */
export function createAtlanticArenaFar(night = { value: 0 }) {
  const { body: b, finish } = atlanticFacade('Atlantic Station arena (far)', night);
  const L = HALF_LENGTH, W = HALF_WIDTH;
  const points = section(6);
  for (const s of [-1, 1]) {
    const z = s * W;
    b.quad([-s * L, BOTTOM, z], [s * L, BOTTOM, z], [s * L, SPRING, z], [-s * L, SPRING, z], METAL);
    for (let i = 1; i < points.length; i++) {
      const [z0, y0] = points[i - 1], [z1, y1] = points[i], x = s * L;
      if (s > 0) b.quad([x, BOTTOM, z1], [x, BOTTOM, z0], [x, y0, z0], [x, y1, z1], METAL);
      else b.quad([x, BOTTOM, z0], [x, BOTTOM, z1], [x, y1, z1], [x, y0, z0], METAL);
    }
  }
  for (let i = 1; i < points.length; i++) {
    const [z0, y0] = points[i - 1], [z1, y1] = points[i];
    b.quad([-L, y0, z0], [-L, y1, z1], [L, y1, z1], [L, y0, z0], ROOF);
  }
  b.quad([L + .08, BOTTOM, W], [L + .08, BOTTOM, -W], [L + .08, BASE_TOP, -W], [L + .08, BASE_TOP, W], BASE);
  b.quad([L + .15, 8, 2.2], [L + .15, 8, -2.2], [L + .15, 13, -2.2], [L + .15, 13, 2.2], TRIM);
  const group = finish() as Group;
  return group;
}
