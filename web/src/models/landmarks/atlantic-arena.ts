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
 * after the Georgia point cloud was flown, so every height is an estimate from street photos. No team
 * lettering or logo.
 */
export const ARENA_FRAME = { origin: [-444.2, -4100] as P2, axis: [1, 0] as P2 };
export const HALF_LENGTH = 46.6, HALF_WIDTH = 26;
/** Where the straight side walls end, and the top of the vault. */
export const SPRING = 7.5, CREST = 17;
/** The base of the walls on the low side, below the deck: the map's 26 m under the crest. */
export const BOTTOM = CREST - 26;
export const METAL = '#dcdedc', ROOF = '#c3c8cc', RIB = '#a9aeb2', BASE = '#6c6d70';
const CANOPY = '#85888c', DOOR = '#76838c', LAMP = '#ffe2b0';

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
  const spacing = low ? 7.75 : 3.1, rib = low ? .3 : .18;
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
    // End walls, sliced under the vault.
    for (const s of [-1, 1] as const) {
      for (let i = 1; i < points.length; i++) {
        const [z0, y0] = points[i - 1], [z1, y1] = points[i];
        const x = s * L;
        if (s > 0) quad([x, BOTTOM, z1], [x, BOTTOM, z0], [x, y0, z0], [x, y1, z1], METAL);
        else quad([x, BOTTOM, z0], [x, BOTTOM, z1], [x, y1, z1], [x, y0, z0], METAL);
      }
    }
  });

  // The dark lower wall on the east end, with its doors.
  end(1, -W, W, BOTTOM, BOTTOM + 6.4, .08, BASE);
  end(1, 6, 9.4, BOTTOM, BOTTOM + 2.8, .12, DOOR);
  end(1, -12, -10.4, BOTTOM, BOTTOM + 2.6, .12, DOOR);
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
  for (const z of [-18, 0, 18]) end(1, z - .45, z + .45, BOTTOM + 6.8, BOTTOM + 7.5, .14, LAMP, lights);
  // The round plate the team badge hangs on, left blank.
  for (let i = 0; i < 8; i++) {
    const at = (k: number) => [L + .1, 11 + 2.4 * Math.sin(k * Math.PI / 4), 2.4 * Math.cos(k * Math.PI / 4)];
    body.tri([L + .1, 11, 0], at(i), at(i + 1), '#8f9296');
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
  b.quad([L + .08, BOTTOM, W], [L + .08, BOTTOM, -W], [L + .08, BOTTOM + 6.4, -W], [L + .08, BOTTOM + 6.4, W], BASE);
  const group = finish() as Group;
  return group;
}
