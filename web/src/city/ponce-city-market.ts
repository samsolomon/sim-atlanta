import { DoubleSide, Mesh, MeshLambertMaterial } from 'three';
import { surfaces } from '../materials';
import type { GroundGrid } from '../terrain/grid';
import { Builder, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { lampShadowsOff, landmarkShell } from './landmark-shell';
import { pcmCourtyard, pcmParapet, pcmPlant, pcmRooftop, pcmSign, pcmSouthFront } from './ponce-city-market-roof';
import { pcmCourse, pcmRelief } from './ponce-city-market-facade';
import { pcmTower } from './ponce-city-market-tower';
import { litFacade, seedOf, wound } from './skin-kit';

export const ponceCityMarketId = 'osm:way:184803195';
/** The 1926 shipping room in the courtyard, mapped as its own building: this model draws it too. */
export const ponceShippingRoomId = 'osm:way:619595557';

// The OSM ring is a rotated rectangle set: its north (Ponce de Leon) facade runs 4.11 degrees off
// east, and every other edge is square to it. The frame below is that rotation, with the origin at
// the tower's base. Plan numbers are metres in it (u along the facade, v toward the BeltLine's south).
// Sources, the part-by-part reading and the estimates are in docs/landmarks/ponce-city-market.md.
export const ponceCityMarketOrigin: P2 = [2409, -2142];
export const ponceCityMarketAxis: P2 = [Math.cos((4.1067 * Math.PI) / 180), Math.sin((4.1067 * Math.PI) / 180)];
const ORIGIN = ponceCityMarketOrigin, AXIS = ponceCityMarketAxis;

/** Floors are 4.6 m apart (nine on the 1926 block, a photographed row count); everything below is above the Ponce entrance. */
export const ponceCityMarketFloorM = 4.6;
/** Parapet top above the Ponce grade: nine floors plus the cornice. */
export const ponceCityMarketRoofAboveM = 42;
/** Tower apex above the same grade: the NRHP's 227 ft is 69.2 m, and the photographed floor count agrees. */
export const ponceCityMarketTowerAboveM = 69.5;

/** The far form (ponce-city-market-far.ts) draws in these too. */
export const ponceCityMarketColours = {
  brick: '#8c6b5c', trim: '#d6cdb9', roofTone: '#8f8d88', concrete: '#d2cdc2',
  panes: ['#5c6c75', '#66767f', '#51626b'], storefront: ['#3a4248', '#444d53'],
};
const { brick, trim, roofTone, concrete, panes, storefront } = ponceCityMarketColours;

/** The mapped ring (in the model's frame) without its east ramp strip, or null if it no longer splices. */
export function ponceCityMarketCore(ring: readonly P2[]): P2[] | null {
  // The ramp strip's corners are found by position, not index, so a ring that starts elsewhere still splices.
  const near = (p: P2, u: number, v: number) => Math.abs(p[0] - u) < 0.15 && Math.abs(p[1] - v) < 0.15;
  const core: P2[] = [];
  for (const p of ring) {
    if (p[0] > 68 && p[0] < 72.6 && p[1] > 64 && p[1] < 157) continue;
    core.push(near(p, 63, 156.4) ? [62.7, 156.4] : near(p, 62.4, 64.4) ? [62.7, 64.4] : p);
  }
  return core.length === ring.length - 3 ? core : null;
}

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
  const core = ponceCityMarketCore(ring);
  if (!core) return null;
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
    // The night photographs show most windows lit, the south front most of all: the walls facing
    // North Avenue and the two sides of the courtyard.
    const mu = (p[0] + q[0]) / 2, mv = (p[1] + q[1]) / 2;
    const south = q[0] < p[0] - 1 || (mu > -75 && mu < 3 && mv > 45);
    // Over the courtyard the first floor above the terrace is the painted panels (pcmSouthFront).
    const terrace = mu > -75 && mu < 3 && mv > 44 && mv < 47;
    const grid = { lo: ground + (terrace ? 12.6 : 5.1), hi: roof - 0.9, rows: terrace ? 6 : 8, bay: 6.9, fill: 0.74, verticalFill: 0.64 };
    litFacade(shell, seed, face++, p, q, grid.lo, grid.hi, grid.rows, grid.bay, grid.fill, grid.verticalFill, panes, south ? 0.68 : 0.55);
    pcmRelief(shell, p, q, grid, { brick, trim });
    // String courses over the retail floor and under the top storey.
    if (!terrace) pcmCourse(shell, p, q, ground + 4.5, trim);
    pcmCourse(shell, p, q, roof - 5.6, trim);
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

  // ---- the tower (ponce-city-market-tower.ts) ------------------------------------------------
  const letters = new Builder(), bulbs = new Builder(), red = new Builder(), blue = new Builder();
  const tent = new Builder(), flood = new Builder(), wash = new Builder();
  pcmTower(shell, ground, foot, seed, { bulbs, red, blue, tent, flood, wash }, { brick, trim, panes });

  // ---- the roof, the sign and the courtyard (ponce-city-market-roof.ts) ----------------------
  pcmParapet(shell, plan, roof, brick, trim);
  pcmRooftop(shell, roof, { bulbs, blue });
  pcmPlant(shell, roof, brick, trim);
  pcmSign(shell, roof, letters);
  const shipping = buildings.find(b => b.id === ponceShippingRoomId && b.rings.length === 1);
  // The courtyard stands a floor above the Ponce grade, so the painted panels start at its terrace.
  let yard = ground;
  if (shipping) yard = shipping.rings[0].reduce((sum, [x, z]) => sum + (grid.sample(x, z) ?? shell.base), 0) / shipping.rings[0].length;
  pcmSouthFront(shell, seed, ground, roof, brick, trim, panes, yard + 4.6);
  if (shipping) {
    const local: P2[] = shipping.rings[0].map(([x, z]) => [(x - ORIGIN[0]) * c + (z - ORIGIN[1]) * s, -(x - ORIGIN[0]) * s + (z - ORIGIN[1]) * c]);
    const at = (u: number, v: number) => grid.sample(...world(u, v)) ?? shell.base;
    pcmCourtyard(shell, local, yard, brick, { bulbs, red }, at);
  }

  // Each light colour is its own mesh with its own glow, which the landmark batch draws as more glow
  // ranges of the same draw (materials/landmark-batch.ts). The first is the shell's warm white.
  const model = shell.finish('#f2d5a5', 0.6);
  // The sign and the tent of strings stand free against the dark, where the City's ink pass darkens
  // thin shapes, so they glow past white (much higher blooms into a glare close up).
  const glows = ([['pcm-sign', letters, '#ff9c33', 2.3], ['pcm-bulbs', bulbs, '#ffcf85', 1.15], ['pcm-red', red, '#d3141c', 0.75],
    ['pcm-blue', blue, '#2f78ff', 1.1], ['pcm-tent', tent, '#ffd595', 2.2], ['pcm-flood', flood, '#7a3c22', 0.36],
    ['pcm-wash', wash, '#f2d5a5', 0.24]] as const).map(([name, builder, emissive, peak]) => {
    const mesh = new Mesh(builder.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive, emissiveIntensity: 0 }));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = !lampShadowsOff;
    model.group.add(mesh);
    return { mesh, peak };
  });
  // The courtyard lawn and its string lights lie between the wings, up to 48 m from any mapped
  // wall; the test holds everything past 11 m to near the ground.
  model.group.userData.footprint = { maxProjection: 49 };
  return {
    group: model.group,
    buildings: model.buildings.filter(b => b !== shipping),
    setNight(night: number) {
      model.setNight(night);
      for (const { mesh, peak } of glows) mesh.material.emissiveIntensity = night * peak;
    },
  };
}
