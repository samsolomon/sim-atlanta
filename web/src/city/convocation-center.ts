import { surfaces } from '../materials';
import type { GroundGrid } from '../terrain/grid';
import type { P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { landmarkShell } from './landmark-shell';
import { litFacade, seedOf, wound } from './skin-kit';

export const convocationCenterId = 'osm:way:989760078';

// The OSM ring's corners (x east, z south). Photo features below are placed by world x or z along
// these walls; sources and the height solve are in docs/landmarks/convocation-center.md.
const NW: P2 = [231.51, 1221.43], NE: P2 = [307.53, 1222.23], SE: P2 = [307.09, 1305.85], SW: P2 = [232.14, 1305.27];
const origin: P2 = [269.5, 1263.6];

// NAVD88 metres, all estimated from photographs (the building is newer than the 2018 lidar).
/** Top of the parapet; the camera solves span 329–335. */
export const convocationRoofM = 332.5;
const DECK = 332.0, SOFFIT = 317.5, GLASS_HEAD = 331.6;

const metal = '#b9bec2', brick = '#6b6b6d', darkPanel = '#6a7075', slot = '#39434b', blueFin = '#2f4a7c',
  blueReturn = '#2d4e86', frame = '#454d52', membrane = '#dedcd5', unit = '#a8aba8', soffit = '#8f9396';
const glass = ['#7b929c', '#869da6', '#728a95'];

interface Face { from: P2; to: P2; axis: 0 | 1 }
// Each face runs so that litFacade and landmarkShell.facade push their panes outward.
const north: Face = { from: NW, to: NE, axis: 0 }, east: Face = { from: NE, to: SE, axis: 1 },
  south: Face = { from: SE, to: SW, axis: 0 }, west: Face = { from: SW, to: NW, axis: 1 };

/**
 * The Georgia State Convocation Center (Perkins&Will with SLAM, opened 2022): a ribbed silver
 * metal box with narrow vertical slots on a dark brick base that steps with the grade, glazed
 * concourses, a tall blue-lined glass notch at the north-east and south-east corners, and a white
 * roof with two rows of small vents. No logos or lettering. At night the concourse and corner
 * glazing glow in whole runs, with the soffit lights and wall lamps; the metal stays dark.
 */
export function createConvocationCenter(buildings: VBuilding[], site: VBuilding, grid: GroundGrid) {
  if (site.id !== convocationCenterId) return null;
  const shell = landmarkShell(buildings, grid, convocationCenterId, 'Georgia State Convocation Center',
    origin, [1, 0], [[-34, -38], [34, -38], [34, 38], [-34, 38]]);
  if (!shell) return null;
  const { body, lights, prism, paint } = shell;
  // The ground falls 5 m east to west, and Low draws it simplified: sink the walls well under it.
  const foot = shell.base - 1.2;
  const seed = seedOf(convocationCenterId);
  const panels = surfaces.precast({ width: 1.5, height: 5 });

  /** The world point at coordinate `c` along a face, `out` metres proud of it (negative: inside). */
  const at = ({ from, to, axis }: Face, c: number, out = 0): P2 => {
    const t = (c - from[axis]) / (to[axis] - from[axis]);
    const dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz);
    return [from[0] + dx * t + (out * dz) / len - origin[0], from[1] + dz * t - (out * dx) / len - origin[1]];
  };
  /** The two ends of a span, in the face's direction of travel. */
  const span = (face: Face, c0: number, c1: number, out: number): [P2, P2] => {
    const forward = face.to[face.axis] > face.from[face.axis];
    const [a, b] = (c0 < c1) === forward ? [c0, c1] : [c1, c0];
    return [at(face, a, out), at(face, b, out)];
  };
  const wall = (face: Face, c0: number, c1: number, lo: number, hi: number, color: string, out = 0.04) => {
    const [a, b] = span(face, c0, c1, out);
    body.quad([a[0], lo, a[1]], [a[0], hi, a[1]], [b[0], hi, b[1]], [b[0], lo, b[1]], color);
  };
  let panes = 0;
  /** Framed glazing. At night a run is lit whole or dark whole: an arena's concourse, not offices. */
  const glazing = (face: Face, c0: number, c1: number, lo: number, hi: number, rows: number, bay: number, lit: boolean, out = 0) => {
    wall(face, c0, c1, lo, hi, frame, out + 0.03);
    const [a, b] = span(face, c0, c1, out);
    litFacade(shell, seed, panes++, a, b, lo + 0.1, hi - 0.1, rows, bay, 0.9, 0.94, glass, lit ? 1 : 0);
  };
  /** A flat piece in local plan at height y. */
  const flat = (a: P2, b: P2, c: P2, d: P2, y: number, color: string, batch = body) =>
    batch.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], color);

  // ---- the core: brick base, silver box with its two corner notches, parapet and roof ------
  const local = (p: P2): P2 => [p[0] - origin[0], p[1] - origin[1]];
  const ccw = (ring: P2[]) => wound(ring, 1);
  // The base stands back under the box on the east (1.8 m) and south (1.2 m).
  const EAST_BACK = 1.8, SOUTH_BACK = 1.2;
  const base = ccw([local(NW), at(east, NE[1], -EAST_BACK), [at(east, SE[1], -EAST_BACK)[0], at(south, SE[0], -SOUTH_BACK)[1]], at(south, SW[0], -SOUTH_BACK)]);
  prism(base, foot, SOFFIT, brick, soffit, { wall: surfaces.brick({ colour: 'painted' }) });
  const NE_NOTCH = { c0: 296.5, c1: 306.3, depth: 2.2 }, SE_NOTCH = { c0: 299, c1: 306.2, depth: 1.8 };
  const notched = ccw([
    local(NW), at(north, NE_NOTCH.c0), at(north, NE_NOTCH.c0, -NE_NOTCH.depth), at(north, NE_NOTCH.c1, -NE_NOTCH.depth), at(north, NE_NOTCH.c1),
    local(NE), local(SE), at(south, SE_NOTCH.c1), at(south, SE_NOTCH.c1, -SE_NOTCH.depth), at(south, SE_NOTCH.c0, -SE_NOTCH.depth), at(south, SE_NOTCH.c0),
    local(SW),
  ]);
  prism(notched, SOFFIT, GLASS_HEAD, metal, soffit, { wall: panels });
  const full = ccw([local(NW), local(NE), local(SE), local(SW)]);
  prism(full, GLASS_HEAD, DECK, metal, membrane);
  paint(panels, () => {
    // Parapet lip round the membrane.
    for (const f of [north, east, south, west]) wall(f, f.from[f.axis], f.to[f.axis], DECK, convocationRoofM, metal, 0);
  });
  // Soffits: under the east and south overhangs and over the notches.
  flat(local(NE), local(SE), at(east, SE[1], -EAST_BACK), at(east, NE[1], -EAST_BACK), SOFFIT, soffit);
  flat(local(SE), local(SW), at(south, SW[0], -SOUTH_BACK), at(south, SE[0], -SOUTH_BACK), SOFFIT, soffit);
  for (const [face, n] of [[north, NE_NOTCH], [south, SE_NOTCH]] as const) {
    // The notch's ceiling is lit in both night-side photographs.
    flat(at(face, n.c0), at(face, n.c1), at(face, n.c1, -n.depth), at(face, n.c0, -n.depth), GLASS_HEAD - 0.01, soffit, lights);
    glazing(face, n.c0, n.c1, SOFFIT, GLASS_HEAD, 4, 1.7, true, -n.depth);
  }
  // The blue return that faces out of the north-east notch.
  const ra = at(north, NE_NOTCH.c0 + 0.04, -NE_NOTCH.depth), rb = at(north, NE_NOTCH.c0 + 0.04);
  body.quad([ra[0], SOFFIT, ra[1]], [ra[0], GLASS_HEAD, ra[1]], [rb[0], GLASS_HEAD, rb[1]], [rb[0], SOFFIT, rb[1]], blueReturn);

  // ---- north: the big concourse window over brick, the corner brick pier, four slots -------
  paint(panels, () => {
    // Overlap the upper box: butted quads leave a dotted ink seam.
    wall(north, NW[0], 288.6, 311.2, SOFFIT + 0.3, metal);
    wall(north, 288.6, NE[0], 315.4, SOFFIT + 0.3, metal);
  });
  paint(surfaces.brick({ colour: 'painted' }), () => wall(north, NW[0], 247, 311.2, 320.8, brick, 0.07));
  glazing(north, 247, 288.6, 311.2, 321.5, 2, 2.1, true, 0.05);
  glazing(north, 233, 247, 320.9, 322.4, 1, 2.1, true, 0.05);
  glazing(north, 289, 306.6, 310.3, 315.3, 1, 2.2, true);
  for (const x of [248.3, 258.7, 269.5, 280.8]) wall(north, x - 0.5, x + 0.5, 322.8, 331.8, slot, 0.08);
  // Small lamps along the foot of the brick.
  for (const x of [235, 239.5, 244, 248.5]) {
    const [a, b] = span(north, x, x + 0.7, 0.1);
    lights.quad([a[0], 307.6, a[1]], [a[0], 308, a[1]], [b[0], 308, b[1]], [b[0], 307.6, b[1]], '#e8e4d8');
  }

  // ---- east: ground glazing under the overhang, a ribbed bay, two groups of slots ----------
  glazing(east, 1233, 1304, 310.3, SOFFIT - 0.3, 1, 2.4, true, -EAST_BACK);
  wall(east, 1226, 1233, foot, SOFFIT, darkPanel, -EAST_BACK + 0.04);
  glazing(east, NE[1] + 0.4, 1226, 310.3, SOFFIT - 0.3, 1, 1.8, true, -EAST_BACK);
  [1229.7, 1236.9, 1241.4, 1249.1].forEach((z, i) => wall(east, z - 0.5, z + 0.5, 317.9, 331.8, i % 2 ? slot : glass[2], 0.08));
  for (const z of [1290.5, 1294.8, 1299, 1303]) wall(east, z - 0.4, z + 0.4, 318, 331, slot, 0.08);

  // ---- south: the glass band, the corner gate, a louvre -------------------------------------
  glazing(south, 235.8, 306, 313.2, SOFFIT - 0.2, 1, 2.2, true, -SOUTH_BACK);
  glazing(south, SW[0] + 0.4, 235.8, 306.2, SOFFIT - 0.2, 3, 1.7, true, -SOUTH_BACK);
  wall(south, 236.9, 238, 317.7, 331.6, darkPanel, 0.08);

  // ---- west: blue fins, a window band in the base ------------------------------------------
  for (const z of [1283.4, 1289.6, 1295.9, 1298.8]) wall(west, z - 0.35, z + 0.35, 317.8, 331.5, blueFin, 0.08);
  for (const z of [1224.8, 1228, 1231.5, 1235]) wall(west, z - 0.35, z + 0.35, 318, 331, blueFin, 0.08);
  wall(west, NW[1], SW[1] - SOUTH_BACK, 316.9, SOFFIT, darkPanel);
  // No night photograph shows this side, so it stays dark.
  glazing(west, 1240, 1285, 313.4, 316.8, 1, 2.4, false);

  // Soffit lights under the two overhangs.
  for (let z = 1230; z < 1302; z += 8) flat(at(east, z, -0.5), at(east, z + 1.2, -0.5), at(east, z + 1.2, -1.1), at(east, z, -1.1), SOFFIT - 0.03, '#e8e4d8', lights);
  for (let x = 240; x < 296; x += 8) flat(at(south, x, -0.3), at(south, x + 1.2, -0.3), at(south, x + 1.2, -0.9), at(south, x, -0.9), SOFFIT - 0.03, '#e8e4d8', lights);

  // ---- roof: two rows of six vents, four units and a low curb along the north edge ----------
  const box = (x: number, z: number, w: number, l: number, h: number, color = unit) =>
    body.box(w, h, l, x - origin[0], DECK + h / 2, z - origin[1], color);
  for (const x of [257, 282]) for (let i = 0; i < 6; i++) box(x, 1233.8 + i * 12.45, 1.6, 1.6, 0.9);
  for (const x of [251.5, 263.5, 270.5, 282.5]) box(x, 1224.8, 3, 2.2, 1.1);
  box(269.5, 1228.2, 66, 0.4, 0.35, metal);

  // The architect's dusk photo shows cool white light from the glazing.
  const model = shell.finish('#c9dcef', 0.5);
  // The lamps lie on the body's own walls: boxed again for the white placeholder, the two flicker.
  for (const mesh of model.group.children.slice(1)) mesh.userData.noMass = true;
  return model;
}
