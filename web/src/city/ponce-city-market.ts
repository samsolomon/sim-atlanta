import { DoubleSide, Mesh, MeshLambertMaterial } from 'three';
import { surfaces } from '../materials';
import type { GroundGrid } from '../terrain/grid';
import { Builder, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { lampShadowsOff, landmarkShell } from './landmark-shell';
import { pcmCourtyard, pcmParapet, pcmRooftop, pcmSign } from './ponce-city-market-roof';
import { litFacade, seedOf, wound } from './skin-kit';

export const ponceCityMarketId = 'osm:way:184803195';
/** The 1926 shipping room in the courtyard, mapped as its own building: this model draws it too. */
export const ponceShippingRoomId = 'osm:way:619595557';

// The OSM ring is a rotated rectangle set: its north (Ponce de Leon) facade runs 4.11 degrees off
// east, and every other edge is square to it. The frame below is that rotation, with the origin at
// the tower's base. Plan numbers are metres in it (u along the facade, v toward the BeltLine's south).
// Sources, the part-by-part reading and the estimates are in docs/landmarks/ponce-city-market.md.
const ORIGIN: P2 = [2409, -2142];
const AXIS: P2 = [Math.cos((4.1067 * Math.PI) / 180), Math.sin((4.1067 * Math.PI) / 180)];

/** Floors are 4.6 m apart (nine on the 1926 block, a photographed row count); everything below is above the Ponce entrance. */
export const ponceCityMarketFloorM = 4.6;
/** Parapet top above the Ponce grade: nine floors plus the cornice. */
export const ponceCityMarketRoofAboveM = 42;
/** Tower apex above the same grade: the NRHP's 227 ft is 69.2 m, and the photographed floor count agrees. */
export const ponceCityMarketTowerAboveM = 69.5;

const brick = '#867568', trim = '#d6cdb9', roofTone = '#8f8d88', concrete = '#d2cdc2', copper = '#86a596';
const panes = ['#6b7b83', '#74848c', '#5f7079'];
const storefront = ['#3a4248', '#444d53'];

export function createPonceCityMarket(buildings: VBuilding[], site: VBuilding, grid: GroundGrid) {
  if (site.id !== ponceCityMarketId) return null;
  // Interior probes: the main block, the 1948 wing, the east wing.
  const shell = landmarkShell(buildings, grid, ponceCityMarketId, 'Ponce City Market', ORIGIN, AXIS,
    [[-60, 20], [-90, 70], [30, 100]]);
  if (!shell) return null;
  const { body, lights, prism, paint } = shell;
  const [c, s] = AXIS;
  const world = (u: number, v: number): P2 => [ORIGIN[0] + u * c - v * s, ORIGIN[1] + u * s + v * c];
  // The Ponce entrance grade: mean of the north facade, where the tower's doors are.
  let g = 0;
  for (let u = -100; u <= 55; u += 5) g += grid.sample(...world(u, 3.5))!;
  const ground = g / 32;
  const floor = ponceCityMarketFloorM, roof = ground + ponceCityMarketRoofAboveM;
  const foot = shell.base - 1.2;
  const seed = seedOf(ponceCityMarketId);
  const brickSurface = surfaces.brick({ colour: 'deepRed' });

  // ---- the body: the mapped ring without the east ramp, one roof level ---------------------
  const ring = shell.ring;
  // The ramp strip's corners are found by position, not index, so a ring that starts elsewhere still splices.
  const near = (p: P2, u: number, v: number) => Math.abs(p[0] - u) < 0.15 && Math.abs(p[1] - v) < 0.15;
  const core: P2[] = [];
  for (const p of ring) {
    if (p[0] > 68 && p[0] < 72.6 && p[1] > 64 && p[1] < 157) continue;
    core.push(near(p, 63, 156.4) ? [62.7, 156.4] : near(p, 62.4, 64.4) ? [62.7, 64.4] : p);
  }
  if (core.length !== ring.length - 3) return null;
  const plan = wound(core, 1);
  prism(plan, foot, roof, brick, roofTone, { wall: brickSurface });

  /** An edge, directed so its right-hand normal points out of `polygon`. */
  const outward = (polygon: P2[], a: P2, b: P2): [P2, P2] => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    const m: P2 = [(a[0] + b[0]) / 2 + (dz / len) * 0.4, (a[1] + b[1]) / 2 - (dx / len) * 0.4];
    return pointIn(polygon, m) ? [b, a] : [a, b];
  };
  const pointIn = (polygon: P2[], [x, z]: P2) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, zi] = polygon[i], [xj, zj] = polygon[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };

  // ---- the walls: nine rows of one tripartite window per structural bay, a retail band ------
  let face = 0;
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % plan.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 6) return;
    const [p, q] = outward(plan, a, b);
    // The night photographs show far more lit on the south front: the walls facing North Avenue and
    // the two sides of the courtyard.
    const mu = (p[0] + q[0]) / 2, mv = (p[1] + q[1]) / 2;
    const south = q[0] < p[0] - 1 || (mu > -75 && mu < 3 && mv > 45);
    litFacade(shell, seed, face++, p, q, ground + 5.1, roof - 0.9, 8, 6.9, 0.72, 0.56, panes, south ? 0.5 : 0.22);
    litFacade(shell, seed, face++, p, q, ground + 0.8, ground + 4.2, 1, 3.45, 0.86, 0.9, storefront, 0.8);
    // The molded cornice is the one pale line round the roof edge.
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), nx = dz / len * 0.14, nz = -dx / len * 0.14;
    paint(surfaces.limestone({ colour: 'warm', course: 0.8 }), () =>
      body.quad([p[0] + nx, roof - 1.1, p[1] + nz], [p[0] + nx, roof + 0.05, p[1] + nz], [q[0] + nx, roof + 0.05, q[1] + nz], [q[0] + nx, roof - 1.1, q[1] + nz], trim));
  });

  // ---- the east ramp: concrete, lower than the wing -----------------------------------------
  const ramp: P2[] = wound([[62.7, 64.4], [72.4, 64.4], [72.4, 156.4], [62.7, 156.4]], 1);
  const rampTop = ground + 6 * floor;
  prism(ramp, foot, rampTop, concrete, '#a9a59c', { wall: surfaces.concrete({ colour: 'board' }) });
  // Open parking levels 2-6: dark slots along the east face, in whole runs.
  litFacade(shell, seed, 200, [72.4, 64.4], [72.4, 156.4], ground + floor + 0.6, rampTop - 0.8, 5, 9, 0.9, 0.42, ['#3d3f41', '#46484a'], 0);

  // ---- the tower: limestone doors, brick shaft, two cream bands, a copper cap ---------------
  const TU0 = -8, TU1 = 9, TV0 = -1.1, TV1 = 15.9;
  const box = (u0: number, u1: number, v0: number, v1: number): P2[] => wound([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 1);
  const doors = ground + 2 * floor;
  const beltLo = ground + 53.5, shaftTop = ground + 63, capTop = ground + 66, apex = ground + ponceCityMarketTowerAboveM;
  prism(box(TU0, TU1, TV0, TV1), foot, doors, trim, trim, { wall: surfaces.limestone({ colour: 'warm', course: 1.2 }) });
  prism(box(TU0, TU1, TV0, TV1), doors - 0.05, shaftTop, brick, brick, { wall: brickSurface });
  const limestone = surfaces.limestone({ colour: 'warm', course: 0.9 });
  prism(box(TU0 - 0.7, TU1 + 0.7, TV0 - 0.7, TV1 + 0.7), beltLo, beltLo + 1.8, trim, trim, { wall: limestone });
  prism(box(TU0 - 1.4, TU1 + 1.4, TV0 - 1.4, TV1 + 1.4), shaftTop, capTop, trim, trim, { wall: limestone });
  // The pyramidal copper roof under its bracketed eaves.
  const cu = [(TU0 + TU1) / 2, (TV0 + TV1) / 2];
  const r: P2[] = [[TU0 - 1.4, TV0 - 1.4], [TU1 + 1.4, TV0 - 1.4], [TU1 + 1.4, TV1 + 1.4], [TU0 - 1.4, TV1 + 1.4]];
  paint(surfaces.agedCopper({ colour: 'muted', seam: 0.6 }), () => {
    r.forEach((a, i) => {
      const b = r[(i + 1) % 4];
      body.tri([a[0], capTop, a[1]], [cu[0], apex, cu[1]], [b[0], capTop, b[1]], copper);
    });
  });
  // Tower windows: a column of small ones on each floor, two arched ones under the eaves.
  const towerFaces: [P2, P2][] = [[[TU0, TV0], [TU1, TV0]], [[TU1, TV0], [TU1, TV1]], [[TU1, TV1], [TU0, TV1]], [[TU0, TV1], [TU0, TV0]]];
  towerFaces.forEach(([a, b], i) => {
    const [p, q] = outward(box(TU0, TU1, TV0, TV1), a, b);
    litFacade(shell, seed, 100 + i, p, q, roof + 1, beltLo - 0.4, 2, 8.5, 0.3, 0.6, panes, 0.2);
    litFacade(shell, seed, 110 + i, p, q, beltLo + 3.2, shaftTop - 1.2, 1, 8.5, 0.3, 0.9, panes, 0.1);
  });

  // The tower's cap is lit from below at night.
  for (const [a, b] of towerFaces) {
    const [p, q] = outward(box(TU0, TU1, TV0, TV1), a, b);
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), nx = dz / len * 0.2, nz = -dx / len * 0.2;
    lights.quad([p[0] + nx, shaftTop - 0.7, p[1] + nz], [p[0] + nx, shaftTop - 0.1, p[1] + nz], [q[0] + nx, shaftTop - 0.1, q[1] + nz], [q[0] + nx, shaftTop - 0.7, q[1] + nz], trim);
  }

  // ---- the roof, the sign and the courtyard (ponce-city-market-roof.ts) ----------------------
  pcmParapet(shell, plan, roof, brick, trim);
  pcmRooftop(shell, roof);
  const letters = new Builder();
  pcmSign(shell, roof, letters);
  const shipping = buildings.find(b => b.id === ponceShippingRoomId && b.rings.length === 1);
  if (shipping) {
    const local: P2[] = shipping.rings[0].map(([x, z]) => [(x - ORIGIN[0]) * c + (z - ORIGIN[1]) * s, -(x - ORIGIN[0]) * s + (z - ORIGIN[1]) * c]);
    let sum = 0;
    for (const [x, z] of shipping.rings[0]) sum += grid.sample(x, z) ?? shell.base;
    pcmCourtyard(shell, local, sum / shipping.rings[0].length, brick);
  }

  // The sign glows its own colour: a second lit mesh, which the landmark batch draws as one more
  // glow range of the same draw (materials/landmark-batch.ts).
  const model = shell.finish('#f2d5a5', 0.6);
  const sign = new Mesh(letters.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive: '#ff9c33', emissiveIntensity: 0 }));
  sign.castShadow = sign.receiveShadow = !lampShadowsOff;
  model.group.add(sign);
  // The courtyard's pergola terrace stands between the two mapped buildings, up to 10.5 m from
  // either: the aerial imagery shows it there.
  model.group.userData.footprint = { maxProjection: 11 };
  return {
    group: model.group,
    buildings: model.buildings.filter(b => b !== shipping),
    setNight(night: number) {
      model.setNight(night);
      sign.material.emissiveIntensity = night * 0.95;
    },
  };
}
