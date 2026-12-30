import { Group, Mesh, MeshLambertMaterial, DoubleSide, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * The brick garage base under the two Atlantic Yards offices, with the open decks under 17th Street
 * beside it (#1457). Local frame: +x east, +z south (City axes, no rotation). `origin` is City x and
 * z. y = 0 is the parking deck's top (276.25 m NAVD88), where the office models stand; everything
 * here hangs below it, apart from the parapet and rail.
 */
export const YARDS_FRAME = { origin: [-237.5, -4094] as P2, axis: [1, 0] as P2 };
/** Fowler Street below the deck. Lidar ground runs from 260.83 to 260.35 m; one flat level here. */
export const STREET = -15.6;
/** Ground storefronts, the steel beam over them, three screened parking levels, the brick parapet. */
export const BEAM = STREET + 5, SCREEN = BEAM + .7, PARAPET = -1.8, LEVEL = (PARAPET - SCREEN) / 3;

const at = (x: number, z: number): P2 => [x - YARDS_FRAME.origin[0], z - YARDS_FRAME.origin[1]];
const [WEST, SOUTH] = at(-315, -4056), [EAST, NORTH] = at(-162, -4127);
/** The top the offices stand on. */
export const TOP: P2[] = [[WEST, NORTH], [EAST, NORTH], [EAST, SOUTH], [WEST, SOUTH]];
/** The open decks' face under the 17th Street Bridge, and where the soffit ends. */
export const UNDER = { x: -169.3 - YARDS_FRAME.origin[0], north: -4165 - YARDS_FRAME.origin[1], west: -205 - YARDS_FRAME.origin[0] };
/** Market Street's pavement along the west face, falling to the south. City z and metres below the deck. */
const MARKET: P2[] = [[-4127, -.1], [-4100, -1.9], [-4085, -3.4], [-4065, -5.3], [-4053, -6.2]];
/** The top of the stair block on Market Street, above the deck (estimated). */
export const TOWER = 3.6;
export const BAYS = 6, BAY = (SOUTH - NORTH) / BAYS;

export const BRICK = '#b4735e', SCREEN_METAL = '#a29f97', VOID = '#46474b', SIDING = '#7b726a';
export const MESH = '#8a8b86', CONCRETE = '#c2bbab';
const STEEL = '#55585e', JAMB = '#d9d6cc', DOOR = '#a4a6a6', BOLLARD = '#d7b13f', PAVING = '#a9a59a';
const RAIL = '#3f4244', SOFFIT = '#77736a', LAMP = '#e9e2cc';

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

/** A wall from `a` to `b`; positive `out` is its street side. */
function face(a: P2, b: P2) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  const p = (t: number, y: number, out = 0) => [a[0] + dx * t + dz * out, y, a[1] + dz * t - dx * out];
  return { length, p };
}
type Face = ReturnType<typeof face>;

/** East runs north to south, west south to north, south east to west: all face outward. */
const faces = () => ({
  east: face([EAST, NORTH], [EAST, SOUTH]),
  south: face([EAST, SOUTH], [WEST, SOUTH]),
  west: face([WEST, SOUTH], [WEST, NORTH]),
  north: face([WEST, NORTH], [EAST, NORTH]),
  under: face([UNDER.x, UNDER.north], [UNDER.x, NORTH]),
});

function building(shell: Shell, low: boolean) {
  const { body, lights, paint } = shell;
  const brick = (draw: () => void) => low ? draw() : paint(surfaces.brick(), draw);
  const stone = (draw: () => void) => low ? draw() : paint(surfaces.precast({ colour: 'warm' }), draw);
  const rect = (f: Face, t0: number, t1: number, y0: number, y1: number, color: string, out = 0, batch: Builder = body) =>
    batch.quad(f.p(t0, y0, out), f.p(t0, y1, out), f.p(t1, y1, out), f.p(t1, y0, out), color);
  /** A level strip from the wall plane to `out`. */
  const shelf = (f: Face, t0: number, t1: number, y: number, inner: number, out: number, color: string, batch: Builder = body) =>
    batch.quad(f.p(t0, y, inner), f.p(t1, y, inner), f.p(t1, y, out), f.p(t0, y, out), color);
  const { east, south, west, north, under } = faces();

  /** The parapet's coping and the dark rail above it. */
  const crown = (f: Face, from = 0, to = f.length) => {
    stone(() => rect(f, 0, f.length, -.25, .1, CONCRETE, .12));
    if (to - from < 1) return;
    rect(f, from, to, .9, 1.12, RAIL);
    // Few, heavy posts: the ink pass turns thinner ones into dots.
    if (!low) for (let t = from + .2; t < to - .3; t += 4.4) rect(f, t, t + .24, .1, .9, RAIL);
  };

  /** Three parking levels behind horizontal metal slats, with lamps inside. */
  const screen = (f: Face, t0: number, t1: number) => {
    rect(f, t0, t1, SCREEN, PARAPET, VOID, -.7);
    for (let level = 0; level < 3; level++) {
      const floor = SCREEN + level * LEVEL;
      // The deck edge behind the slats.
      stone(() => rect(f, t0, t1, floor, floor + .35, CONCRETE, -.45));
      const slats = low ? 3 : 7;
      for (let k = 0; k < slats; k++) {
        const y = floor + (k + .5) * LEVEL / slats;
        rect(f, t0, t1, y, y + (low ? .6 : .27), SCREEN_METAL);
      }
      // Estimated fittings: no night photograph shows the garage.
      const lamps = low ? 1 : 3;
      for (let k = 0; k < lamps; k++) {
        const t = t0 + (k + .5) * (t1 - t0) / lamps;
        rect(f, t - (low ? 3.8 : 1.4), t + (low ? 3.8 : 1.4), floor + LEVEL - .85, floor + LEVEL - .3, LAMP, -.4, lights);
      }
    }
    if (!low) for (let t = t0 + 1.5; t < t1 - .5; t += 1.5) rect(f, t, t + .07, SCREEN, PARAPET, STEEL, .03);
    for (const t of [t0, t1 - .2]) rect(f, t, t + .2, SCREEN, PARAPET, STEEL, .05);
    rect(f, t0, t1, PARAPET - .25, PARAPET, STEEL, .06);
  };

  /** Brick pier with its two cheeks. */
  const pier = (f: Face, t: number, width: number, foot = STREET) => {
    const t0 = Math.max(0, t - width / 2), t1 = Math.min(f.length, t + width / 2);
    brick(() => {
      rect(f, t0, t1, foot, PARAPET, BRICK, .25);
      for (const edge of [t0, t1]) body.quad(f.p(edge, foot, -.7), f.p(edge, PARAPET, -.7), f.p(edge, PARAPET, .25), f.p(edge, foot, .25), BRICK);
    });
  };

  // Street level along Fowler, north to south. Each entry fills one bay between piers.
  const ribbed = (f: Face, t0: number, t1: number, y0: number, y1: number) => {
    rect(f, t0, t1, y0, y1, SIDING, -.05);
    if (!low) for (let y = y0 + .3; y < y1 - .1; y += .42) rect(f, t0, t1, y, y + .08, STEEL, -.02);
  };
  const storefront = (f: Face, t0: number, t1: number) => {
    ribbed(f, t0, t0 + 1.1, STREET, BEAM);
    ribbed(f, t1 - 1.1, t1, STREET, BEAM);
    const panes = low ? 2 : 6, width = (t1 - t0 - 2.2) / panes;
    for (let k = 0; k < panes; k++) {
      const l = t0 + 1.1 + k * width;
      // Grey mesh screens in dark frames, unlit: no photograph shows them after dark.
      rect(f, l, l + width, STREET, BEAM, MESH, -.1);
      if (!low) rect(f, l, l + .09, STREET, BEAM, STEEL, -.04);
    }
    if (!low) rect(f, t0 + 1.1, t1 - 1.1, STREET + 3.6, STREET + 3.72, STEEL, -.03);
  };
  /** An open way in, `depth` metres deep, lit from its ceiling. */
  const drive = (f: Face, t0: number, t1: number) => {
    const depth = -7, head = BEAM - .5;
    rect(f, t0, t1, STREET, BEAM, VOID, depth);
    for (const t of [t0, t1]) body.quad(f.p(t, STREET, depth), f.p(t, BEAM, depth), f.p(t, BEAM, 0), f.p(t, STREET, 0), CONCRETE);
    shelf(f, t0, t1, head, depth, -.05, SOFFIT);
    shelf(f, t0, t1, STREET + .03, depth, 0, '#55555a');
    for (const out of low ? [-2.5] : [-1.5, -3.5, -5.5]) shelf(f, t0 + 1, t1 - 1, head - .03, out - .25, out, LAMP, lights);
    rect(f, t0, t1, head, BEAM, STEEL, -.02);
    // A strip on the back wall, so the way in reads as lit from the street.
    rect(f, t0 + 2, t1 - 2, head - 1.7, head - 1.3, LAMP, depth + .06, lights);
  };
  /** Two roll-up loading doors between pale jambs. */
  const docks = (f: Face, t0: number, t1: number) => {
    ribbed(f, t0, t1, STREET, BEAM);
    const width = (t1 - t0) / 2;
    for (let k = 0; k < 2; k++) {
      const l = t0 + k * width + 1.3, r = t0 + (k + 1) * width - .5;
      rect(f, l - .7, l, STREET, BEAM - .7, JAMB, .02);
      rect(f, l, r, STREET, BEAM - 1.2, DOOR, .03);
      rect(f, l, r, BEAM - 1.2, BEAM - .4, STEEL, .05);
      if (!low) for (let y = STREET + .5; y < BEAM - 1.3; y += .5) rect(f, l, r, y, y + .05, STEEL, .04);
      for (const t of [l - .35, r + .15]) rect(f, t, t + .2, STREET, STREET + 1.2, BOLLARD, .6);
      rect(f, (l + r) / 2 - .25, (l + r) / 2 + .25, BEAM - .35, BEAM - .15, LAMP, .08, lights);
    }
  };
  const door = (f: Face, t: number, foot = STREET) => {
    rect(f, t, t + 1.5, foot, foot + 2.6, STEEL, .08);
    if (!low) rect(f, t + .15, t + 1.35, foot, foot + 2.45, DOOR, .1);
    rect(f, t + .5, t + 1, foot + 2.75, foot + 2.95, LAMP, .1, lights);
  };

  // The Fowler face: brick piers, screens above, and the street level.
  const ground = [storefront, drive, storefront, storefront, docks, ribbedBay];
  function ribbedBay(f: Face, t0: number, t1: number) {
    ribbed(f, t0, t1, STREET, BEAM);
    door(f, t0 + 3);
  }
  for (let i = 0; i < BAYS; i++) {
    const t0 = i * BAY + .65, t1 = (i + 1) * BAY - .65;
    screen(east, t0, t1);
    ground[i](east, t0, t1);
    rect(east, t0, t1, BEAM, SCREEN, STEEL, .08);
  }
  door(east, 2 * BAY + 1.9);
  // Blank plates where the steel beam carries its street signs, and, estimated, a lamp on each pier.
  for (let i = 0; i <= BAYS; i++) {
    const t = Math.min(east.length - .25, Math.max(.25, i * BAY));
    rect(east, t - .18, t + .18, BEAM - 1.5, BEAM - .9, LAMP, .34, lights);
  }
  if (!low) for (const i of [1, 4]) rect(east, i * BAY + 2.5, i * BAY + 6.5, BEAM + .15, BEAM + .55, VOID, .11);
  brick(() => rect(east, 0, east.length, PARAPET, 0, BRICK, .25));
  shelf(east, 0, east.length, PARAPET, -.7, .25, SOFFIT);
  for (let i = 0; i <= BAYS; i++) pier(east, i * BAY, 1.3);
  // The south office's walls stand on these two edges, so the rail stops where they begin.
  crown(east, 0, -4088 - YARDS_FRAME.origin[1] - NORTH);

  // 16th Street side, behind the townhouses: mostly brick, with screened openings.
  brick(() => rect(south, 0, south.length, STREET, 0, BRICK));
  for (let i = 0; i < 10; i++) {
    const t0 = i * south.length / 10 + 2, t1 = (i + 1) * south.length / 10 - 2;
    for (let level = 0; level < 3; level++) {
      const floor = SCREEN + level * LEVEL;
      rect(south, t0, t1, floor + .7, floor + LEVEL - .5, VOID, .03);
      if (!low) for (let y = floor + 1.1; y < floor + LEVEL - .6; y += .42) rect(south, t0, t1, y, y + .12, SCREEN_METAL, .06);
    }
  }
  crown(south, EAST - at(-289, 0)[0], south.length);

  // Market Street: a solid brick cheek, its coping stepping down with the road.
  brick(() => rect(west, 0, west.length, STREET, 0, BRICK));
  const along = (z: number) => SOUTH + YARDS_FRAME.origin[1] - z;
  const roadAt = (z: number) => {
    const i = Math.max(1, MARKET.findIndex(p => p[0] >= z));
    const [a, h] = MARKET[i - 1], [b, k] = MARKET[i];
    return h + (k - h) * (z - a) / (b - a);
  };
  // A stair block stands above the deck at the north end of the cheek.
  const from = along(-4096), to = along(-4108);
  brick(() => {
    rect(west, from, to, STREET, TOWER, BRICK, .6);
    for (const t of [from, to]) body.quad(west.p(t, STREET, -3), west.p(t, TOWER, -3), west.p(t, TOWER, .6), west.p(t, STREET, .6), BRICK);
  });
  shelf(west, from, to, TOWER, -3, .6, PAVING);
  stone(() => rect(west, from, to, TOWER - .35, TOWER + .05, CONCRETE, .68));
  // The stair's coping steps down with the road.
  const stair = (z0: number, y0: number, z1: number, y1: number) => stone(() => body.quad(
    west.p(along(z0), y0, .1), west.p(along(z0), y0 + .55, .1), west.p(along(z1), y1 + .55, .1), west.p(along(z1), y1, .1), CONCRETE));
  stair(-4075, -.55, -4055, roadAt(-4055) + 1);
  if (!low) for (let i = 0; i < 8; i++) {
    const z = -4075 + i * 2.5;
    const y = -.55 + (roadAt(-4055) + 1.55) * i / 8;
    rect(west, along(z + 2.5), along(z), y - .2, y, STEEL, .09);
  }
  door(west, along(-4088), roadAt(-4088));
  rect(west, along(-4072), along(-4079), -3.1, -2.2, VOID, .05);
  crown(west);

  // The north end is earth and deck beneath 17th Street.
  rect(north, 0, north.length, STREET, 0, CONCRETE);

  // Under the bridge: pale open decks, and the slab that carries 17th Street over the lower drive.
  const n = 3, step = under.length / n;
  rect(under, 0, under.length, STREET, 0, VOID, -1.8);
  for (let level = 0; level < 4; level++) {
    const floor = STREET + level * 3.9;
    stone(() => rect(under, 0, under.length, floor + 2.8, floor + 3.9, CONCRETE, .02));
    shelf(under, 0, under.length, floor + 2.8, -1.8, .02, SOFFIT);
    rect(under, 0, under.length, floor, floor + 1.05, CONCRETE, -.15);
    for (let k = 0; k < n; k++) {
      const t = (k + .5) * step;
      rect(under, t - (low ? 4.5 : 2.4), t + (low ? 4.5 : 2.4), floor + 2.2, floor + 2.75, LAMP, -1.7, lights);
      if (!low) for (const u of [t - step / 4, t + step / 4]) rect(under, u - .05, u + .05, floor + 1.05, floor + 1.5, RAIL, -.1);
    }
    if (!low) rect(under, 0, under.length, floor + 1.45, floor + 1.55, RAIL, -.1);
  }
  stone(() => {
    for (let k = 0; k <= (low ? n : n * 2); k++) {
      const t = k * under.length / (low ? n : n * 2);
      rect(under, Math.max(0, t - .35), Math.min(under.length, t + .35), STREET, 0, CONCRETE, .08);
    }
  });
  // The slab's underside, its edge and, at High, the cross beams.
  const slab = (x0: number, x1: number, z0: number, z1: number, y: number, color: string) =>
    body.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);
  slab(UNDER.west, UNDER.x, UNDER.north, NORTH, -1.2, SOFFIT);
  slab(UNDER.west, UNDER.x, UNDER.north, NORTH, -.02, '#8a8a88');
  const edge = face([UNDER.west, UNDER.north], [UNDER.x, UNDER.north]);
  stone(() => rect(edge, 0, edge.length, -1.2, .1, CONCRETE));
  if (!low) for (let z = UNDER.north + 4; z < NORTH; z += 6) {
    const beam = face([UNDER.x, z], [UNDER.west, z]);
    rect(beam, 0, beam.length, -2, -1.2, SOFFIT);
  }

  // The top the offices stand on.
  for (const [a, b, c] of ShapeUtils.triangulateShape(TOP.map(([x, z]) => new Vector2(x, z)), [])) {
    const p = (i: number) => [TOP[i][0], 0, TOP[i][1]];
    body.tri(p(a), p(c), p(b), PAVING);
  }
}

/** Ground under the lower streets for the Lab view only; a placed garage stands on City's terrain. */
function labStage() {
  const b = new Builder();
  const y = STREET - .03, x0 = WEST - 9, x1 = EAST + 12, z0 = UNDER.north - 3, z1 = SOUTH + 9;
  b.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], '#8d8b85');
  // Market Street's pavement climbing beside the west face, on its fill: most of that wall is below ground.
  for (let i = 1; i < MARKET.length; i++) {
    const [z, h] = MARKET[i - 1], [next, k] = MARKET[i];
    const n = z - YARDS_FRAME.origin[1], m = Math.min(SOUTH, next - YARDS_FRAME.origin[1]), x = WEST - 3;
    b.quad([x, h, n], [x, k, m], [WEST - .05, k, m], [WEST - .05, h, n], '#8f8e88');
    b.quad([x, STREET, n], [x, h, n], [x, k, m], [x, STREET, m], '#9a968c');
  }
  const mesh = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.name = 'Lab stage: lower streets';
  mesh.userData.labOnly = true;
  mesh.userData.outsideFit = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** The garage alone, without the stage. */
export function createYardsGarage(low: boolean) {
  const site: VBuilding = { id: 'lab:yards-garage', h: null, floors: null, rings: [TOP] };
  const shell = localLandmarkShell([site], site, 'Atlantic Yards garage base', [0, 0], [1, 0], [], 0, 0)!;
  building(shell, low);
  const model = shell.finish('#ffd9a0', 1.1);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

export function createYardsGarageLab(low: boolean) {
  const model = createYardsGarage(low);
  model.group.add(labStage());
  return model;
}

/** The distant stand-in: brick walls, one dark parking band per open face, the top and the soffit. */
export function createYardsGarageFar() {
  const b = new Builder();
  const { east, south, west, north, under } = faces();
  const rect = (f: Face, t0: number, t1: number, y0: number, y1: number, color: string, out = 0) =>
    b.quad(f.p(t0, y0, out), f.p(t0, y1, out), f.p(t1, y1, out), f.p(t1, y0, out), color);
  for (const f of [east, south, west, north]) rect(f, 0, f.length, STREET, 0, f === north ? CONCRETE : BRICK);
  rect(east, .6, east.length - .6, STREET, PARAPET, '#45464a', .05);
  for (let i = 1; i < BAYS; i++) rect(east, i * BAY - .65, i * BAY + .65, STREET, PARAPET, BRICK, .1);
  rect(under, 0, under.length, STREET, 0, CONCRETE);
  for (let level = 0; level < 4; level++) rect(under, .5, under.length - .5, STREET + level * 3.9 + 1, STREET + level * 3.9 + 2.8, VOID, .05);
  const flat = (ring: P2[], y: number, color: string) => b.quad(...ring.map(([x, z]) => [x, y, z]) as [number[], number[], number[], number[]], color);
  flat([TOP[0], TOP[3], TOP[2], TOP[1]], 0, PAVING);
  flat([[UNDER.west, UNDER.north], [UNDER.west, NORTH], [UNDER.x, NORTH], [UNDER.x, UNDER.north]], -.02, '#8a8a88');
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = 'Atlantic Yards garage base (far)';
  group.add(mesh);
  return group;
}
