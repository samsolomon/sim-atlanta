import type { Mesh, MeshLambertMaterial } from 'three';
import { surfaces } from '../../materials';
import type { P2 } from '../../vignette/geom';
import { bands, edges, farTower, finishTower, lit, patch, rectangle, span, strips, towerShell, turned, type Tower } from './tower-kit';

/**
 * Four Buckhead office towers (Refs #1228). Roof heights come from the 2018 USGS 3DEP returns and
 * plans are simplified from the OpenStreetMap outlines; bay spacing, window sizes and colours are
 * estimates from photographs. Sources are in docs/handoffs/lab-towers-office.md. No tenant names or logos.
 *
 * Each tower is drawn in its own axes and turned to sit as it does on the ground, centred on the
 * mean of its mapped outline's corners, with +x east and +z south.
 */
export const ATLANTA_PLAZA_HEIGHT = 130;
export const TOWER_PLACE_HEIGHT = 123.5;
export const MONARCH_HEIGHT = 118;
export const RESURGENS_HEIGHT = 103;

/** Floor lines, mullions and scattered lit panes on one glass face. */
function curtain(t: Tower, face: [P2, P2], lo: number, hi: number, floor: number, bay: number,
  low: boolean, glass: string, mullion: string, occupancy: number) {
  const step = floor * (low ? 2 : 1), cols = Math.max(1, Math.round(span(face) / (bay * (low ? 2 : 1))));
  const rows = Math.floor((hi - lo) / step);
  if (rows < 1) return;
  for (let y = lo; y < hi - .3; y += step) patch(t, face, 0, 1, y, y + .22, .12, mullion);
  for (let i = 1; i < cols; i++) patch(t, face, i / cols - .12 / span(face), i / cols + .12 / span(face), lo, hi, .05, mullion);
  lit(t, face, lo, lo + rows * step, cols, rows, .86, glass, occupancy);
}

/** A stone face: dark window columns, a stone spandrel at every floor and a few lit rooms. */
function punched(t: Tower, face: [P2, P2], lo: number, hi: number, floor: number, bay: number,
  low: boolean, stone: string, glass: string, occupancy: number, fill = .55) {
  const step = floor * (low ? 2 : 1), cols = Math.max(1, Math.round(span(face) / (bay * (low ? 1.5 : 1))));
  const rows = Math.floor((hi - lo) / step);
  if (rows < 1) return;
  strips(t, face, lo, lo + rows * step, cols, fill, glass);
  for (let k = 0; k <= rows; k++) patch(t, face, 0, 1, lo + k * step - (k === rows ? step * .24 : 0), lo + k * step + (k === rows ? 0 : step * .24), .12, stone);
  lit(t, face, lo, lo + rows * step, cols, rows, .45, glass, occupancy);
  if (low) return;
  // High only: a mullion down the middle of each window column and a sill under each row.
  strips(t, face, lo, lo + rows * step, cols, .07, stone, .1);
  for (let k = 0; k < rows; k++) patch(t, face, 0, 1, lo + k * step + step * .86, lo + k * step + step * .9, .14, stone);
}

// ---------------------------------------------------------------- Atlanta Plaza
const AP = { turn: 57.5, roof: 126, glass: '#56748f', mullion: '#a8bccb', cap: '#4a5661' };
/**
 * Footprint source: OpenStreetMap way 536676279, which the map names after its main tenant. Match by
 * this id, never by name: way 268515314, the one named "Atlanta Plaza", is a building about 8 m tall.
 * The ring is that way's corners in the plan axes below (metres from their mean).
 */
export const ATLANTA_PLAZA_OSM = {
  way: 536676279,
  ring: [[-41.8, 23.6], [34.5, 23.6], [35.1, 11.5], [10.9, -14.4], [5.4, -14.4], [-3.1, -14.5], [-41, -15.4]] as P2[],
};
/** Plan axes: +x along the slab toward its stepped south-southeast end, -z toward the south-southwest. */
export const ATLANTA_PLAZA_MAIN = rectangle(-41.8, -14.4, 8, 23.6);
/** The stepped end: five bays, each a floor lower and shorter across, as the roof returns show. */
export const ATLANTA_PLAZA_STEPS = [
  { from: 8, z: -14.4, roof: 122 }, { from: 13.4, z: -9, roof: 118 }, { from: 18.8, z: -3.2, roof: 114 },
  { from: 24.2, z: 2.6, roof: 110 }, { from: 29.6, z: 8.3, roof: 106 },
];

export function createAtlantaPlaza(low: boolean) {
  const { turn, roof, glass, mullion, cap } = AP;
  const t = towerShell('lab:atlanta-plaza', 'Atlanta Plaza', turned(ATLANTA_PLAZA_MAIN, turn), 950);
  const block = (plan: P2[], hi: number, skip = -1) => {
    const world = turned(plan, turn);
    t.prism(world, 0, hi, glass, cap);
    edges(world).forEach((face, i) => { if (i !== skip) curtain(t, face, 7, hi, 3.9, 3, low, glass, mullion, .16); });
    bands(t, world, hi - 1.2, hi, 2, 1.2, '#66819a', .14);
    bands(t, world, 6, 7, 2, 1, '#b9bdb8', .2);
  };
  block(ATLANTA_PLAZA_MAIN, roof);
  ATLANTA_PLAZA_STEPS.forEach(step => block(rectangle(step.from, step.z, step.from + 5.4, 23.6), step.roof, 3));
  // Rooftop plant room along the slab, inside the parapet.
  t.prism(turned(rectangle(-28, -1, 6, 10), turn), roof - .05, ATLANTA_PLAZA_HEIGHT, '#56636f', '#3f4a54');
  // Lit lobby band at the street.
  for (const face of edges(turned(ATLANTA_PLAZA_MAIN, turn))) patch(t, face, .04, .96, .6, 5.6, .09, '#56748a', true);
  return finishTower(t, '#f2d9ac', .5);
}

// ---------------------------------------------------------------- Tower Place 100
const TP = { roof: 114, glass: '#6d909f', mullion: '#c2d0d3', cap: '#6b7a80', slot: '#182a35' };
/** Clockwise from the north corner. Even edges are the long saw-toothed faces, odd ones the flat ones. */
export const TOWER_PLACE_PLAN: P2[] = [
  [-4.4, -28.8], [19.8, -20.2], [27.6, -4], [20.4, 20.4], [3.3, 29], [-20.1, 20.2], [-28.4, 3.7], [-20.9, -20.6],
];

/** A long face cut into shallow teeth, each one proud of the line by up to `depth`. */
function teeth([a, b]: [P2, P2], count: number, depth: number): P2[] {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  const out: P2[] = [];
  for (let i = 0; i < count; i++) {
    const at = (s: number, d: number): P2 => [a[0] + dx * s + dz / length * d, a[1] + dz * s - dx / length * d];
    out.push(at(i / count, -depth), at((i + .7) / count, 0));
  }
  return out;
}

export function towerPlacePlan(low: boolean): P2[] {
  if (low) return TOWER_PLACE_PLAN;
  return edges(TOWER_PLACE_PLAN).flatMap((edge, i) => i % 2 ? [edge[0]] : [edge[0], ...teeth(edge, 8, 1.3)]);
}

export function createTowerPlace(low: boolean) {
  const { roof, glass, mullion, cap, slot } = TP;
  const t = towerShell('lab:tower-place-100', 'Tower Place 100', TOWER_PLACE_PLAN, 100);
  const plan = towerPlacePlan(low);
  t.prism(plan, 0, roof, glass, cap);
  edges(TOWER_PLACE_PLAN).forEach((face, i) => {
    if (i % 2) curtain(t, face, 7, roof - 2, 3.8, 3.7, low, glass, mullion, .2);
    else {
      // Floor lines and lit panes follow the face in front of the teeth.
      for (let y = 7; y < roof - 2; y += low ? 7.6 : 3.8) patch(t, face, 0, 1, y, y + .22, .14, mullion);
      const cols = low ? 4 : 8;
      for (let k = 1; k < cols; k++) patch(t, face, k / cols - .006, k / cols + .006, 7, roof - 2, .1, mullion);
      lit(t, face, 7, 7 + Math.floor((roof - 9) / 7.6) * 7.6, cols, Math.floor((roof - 9) / 7.6), .6, glass, .2);
    }
  });
  // A row of four short slits and two deeper notches below them, on the flat faces, as photographed.
  for (const [i, face] of edges(TOWER_PLACE_PLAN).entries()) {
    if (i % 2 === 0) continue;
    for (const c of [.26, .42, .58, .74]) patch(t, face, c - .055, c + .055, 93, 95, .2, slot);
    for (const c of [.36, .64]) patch(t, face, c - .08, c + .08, 50, 66, .2, slot);
  }
  bands(t, TOWER_PLACE_PLAN, roof - 2, roof, 3, 2, '#86a0a8', .16);
  bands(t, TOWER_PLACE_PLAN, 6, 7, 2, 1, '#c3c6c0', .25);
  // Plant room on the diagonal, then the aerials the returns pick up.
  t.prism([[0, -11], [12, 1], [0, 13], [-12, 1]], roof - .05, 121, '#5d7079', '#4d5a60');
  for (const [x, z, top] of [[-3, -1, TOWER_PLACE_HEIGHT], [3, 3, 122.6], [1, -4, 122]] as const) {
    t.prism(rectangle(x - .18, z - .18, x + .18, z + .18), 120.9, top, '#c8cccd', '#c8cccd');
  }
  for (const face of edges(TOWER_PLACE_PLAN)) patch(t, face, .06, .94, .6, 5.6, .18, '#6a8a98', true);
  return withGreenStrips(finishTower(t, '#f4dcb0', .5));
}

/**
 * The vertical green lights of the night photographs, as their own mesh with its own emissive colour
 * and no shader hook. City's static batch merges it with the body and lamps into one lit-wall draw;
 * the Lab, which does not batch, draws it as a third.
 */
function withGreenStrips(model: ReturnType<typeof finishTower>) {
  const s = towerShell('lab:tower-place-100-strips', 'Tower Place 100 strips', TOWER_PLACE_PLAN, 100);
  edges(TOWER_PLACE_PLAN).forEach((face, i) => {
    for (const at of i % 2 ? [.02, .5, .98] : [.02, .34, .66, .98]) {
      patch(s, face, at - .3 / span(face), at + .3 / span(face), 24, TP.roof - .3, .24, TP.mullion, true);
    }
  });
  const [body, strips] = finishTower(s, '#000000', 0).group.children as Mesh[];
  body.geometry.dispose();
  (body.material as MeshLambertMaterial).dispose();
  const material = strips.material as MeshLambertMaterial;
  // The warm lamps' brightness, turned green.
  material.emissive.setRGB(.086, .895, .322);
  model.group.add(strips);
  return {
    ...model,
    setNight(night: number) {
      model.setNight(night);
      material.emissiveIntensity = night * .5;
    },
  };
}

// ---------------------------------------------------------------- Monarch Tower
const MT = { turn: 45.6, stone: '#f3e6d3', trim: '#fbf4e8', glass: '#566a7e', cap: '#8d887f' };
/** Plan axes: +x southeast along the slab, -z northeast. Corners are stepped, as mapped. */
export const MONARCH_PLAN: P2[] = [
  [-36, -13], [-25, -16], [12, -20], [30, -18], [36, -9], [37, 3], [32, 12], [23, 16], [-6, 17], [-25, 18],
  [-34, 15], [-40, 6], [-40, -6],
];
const MT_UPPER: P2[] = [[-36, -12], [-25, -17], [0, -20], [24, -18.5], [24, 15], [-25, 17], [-34, 14], [-39, 6], [-39, -6]];
/** The bowed ribbon glazing of the northeast face, from northwest to southeast, then back inside the stone. */
export const MONARCH_GLAZING: P2[] = [[-29, -17], [-16, -20], [1, -21.8], [17, -22], [31, -19.4], [31, -14], [-29, -13]];
/** The loggia's front line along the top of that face. */
export const MONARCH_LOGGIA: P2[] = [[-31, -17.2], [-16, -19.4], [0, -20.6], [12, -20.3], [26, -18.8]];

export function createMonarchTower(low: boolean) {
  const { turn, stone, trim, glass, cap } = MT;
  const t = towerShell('lab:monarch-tower', 'Monarch Tower', turned(MONARCH_PLAN, turn), 3424);
  // Low leaves the stucco paint off: its grain is too fine to see there and costs 6 bytes a vertex.
  const stoneWall = low ? {} : { wall: surfaces.stucco() };
  const mass = (plan: P2[], lo: number, hi: number, windows: (face: [P2, P2]) => boolean = () => true) => {
    const world = turned(plan, turn);
    t.prism(world, lo, hi, stone, cap, stoneWall);
    edges(world).forEach((face, i) => {
      const own: [P2, P2] = [plan[i], plan[(i + 1) % plan.length]];
      if (span(face) > 5 && windows(own)) punched(t, face, Math.max(lo, 9), hi - 1, 3.8, low ? 4 : 3.2, low, stone, glass, .17, .45);
    });
    bands(t, world, hi - .8, hi, 2, .8, trim, .3);
  };
  // No windows are drawn on the stone that the glazing covers.
  mass(MONARCH_PLAN, 0, 88, ([a, b]) => !(a[1] <= -16 && b[1] <= -16 && a[0] >= -25 && b[0] <= 30));
  mass(MT_UPPER, 88, 101.7);
  // The top floors stand back behind the loggia.
  const top: P2[] = [[-36, -11], [-30, -15.5], [0, -18], [24, -16], [24, 15], [-25, 16], [-34, 13], [-39, 5], [-39, -5]];
  mass(top, 101.7, 109.7, () => false);
  const world = turned(top, turn);
  for (const face of edges(world).slice(1, 3)) patch(t, face, .02, .98, 102.6, 109, .06, glass);
  // Ribbon glazing nearly the whole length of the northeast face.
  const glazing = turned(MONARCH_GLAZING, turn);
  t.prism(glazing, 9, 88, glass, cap);
  for (const face of edges(glazing).slice(0, 4)) {
    for (let y = 9; y < 86; y += low ? 7.6 : 3.8) patch(t, face, 0, 1, y, y + 1.1, .12, trim);
    lit(t, face, 9, 85, Math.max(1, Math.round(span(face) / 5)), low ? 10 : 20, .8, glass, .15);
    // High only: the mullions dividing each ribbon.
    if (!low) strips(t, face, 9, 88, Math.round(span(face) / 3), .05, trim, .08);
  }
  // Stone base with tall lobby openings.
  const base = turned(MONARCH_PLAN, turn);
  bands(t, base, 8, 9, 2, 1, trim, .4);
  for (const face of edges(base)) if (span(face) > 8) {
    const bays = Math.round(span(face) / (low ? 8 : 5));
    strips(t, face, 1, 7, bays, .6, glass, .16);
    lit(t, face, .7, 7.7, bays, 1, .5, glass, .8);
  }
  // The loggia: tall piers under a projecting cornice, the length of the face.
  const [w, , , , e] = MONARCH_LOGGIA, piers = low ? 8 : 12, half = low ? 1.2 : .95;
  const front = (x: number) => {
    const i = Math.max(1, MONARCH_LOGGIA.findIndex(p => p[0] >= x));
    const [a, b] = [MONARCH_LOGGIA[i - 1], MONARCH_LOGGIA[i]];
    return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  };
  for (let i = 0; i < piers; i++) {
    const x = w[0] + .9 + (e[0] - w[0] - 1.8) * i / (piers - 1), z = front(x) + .8;
    t.prism(turned(rectangle(x - half, z - .75, x + half, z + .75), turn), 101.7, 113.8, stone, trim);
  }
  const cornice = turned([...MONARCH_LOGGIA.map(([x, z]): P2 => [x, z - .7]),
    ...[...MONARCH_LOGGIA].reverse().map(([x, z]): P2 => [x, z + 4])], turn);
  t.prism(cornice, 113.6, 115.4, trim, cap);
  for (const face of edges(cornice).slice(0, 4)) patch(t, face, .03, .97, 114.1, 114.9, .08, trim, true);
  // Open stone frames at the northwest end, and the mast behind them.
  for (const [z0, z1] of [[-11, -4], [3, 10]]) {
    for (const z of [z0, z1]) t.prism(turned(rectangle(-39, z - .7, -37.4, z + .7), turn), 101.7, 114.5, stone, cap);
    t.prism(turned(rectangle(-39, z0 - .7, -37.4, z1 + .7), turn), 114.4, 116.2, trim, cap);
  }
  t.prism(turned(rectangle(-35, -6, -25, 6), turn), 109.6, 113, stone, cap, stoneWall);
  const [[mx, mz]] = turned([[-30, 0]], turn);
  t.prism(rectangle(mx - .25, mz - .25, mx + .25, mz + .25), 112.9, MONARCH_HEIGHT, '#cfd2d0', '#cfd2d0');
  return finishTower(t, '#f6d9a6', .55);
}

// ---------------------------------------------------------------- Resurgens Plaza
const RP = { turn: -32.75, stone: '#d9d0c0', trim: '#e9e3d6', glass: '#2b3947', cap: '#8f8b82', deck: '#4a4640' };
/** Plan axes: +x east-northeast along East Paces Ferry Road, +z south-southeast. */
export const RESURGENS_BASE = rectangle(-36.4, -19.5, 64.8, 18.8);
export const RESURGENS_SLAB = rectangle(-19, -19.5, 44, 18.8);

export function createResurgensPlaza(low: boolean) {
  const { turn, stone, trim, glass, cap, deck } = RP;
  const t = towerShell('lab:resurgens-plaza', 'Resurgens Plaza', turned(RESURGENS_BASE, turn), 945);
  const stoneWall = low ? {} : { wall: surfaces.stucco() };
  // Podium: open parking levels under the two wings, their roofs at 42 m.
  const base = turned(RESURGENS_BASE, turn);
  t.prism(base, 0, 42, stone, cap, stoneWall);
  for (const face of edges(base)) {
    const cols = Math.round(span(face) / 6);
    // Low draws each parking level as one long opening rather than bay by bay.
    for (let y = 6; y < 25; y += 3.4) {
      if (low) patch(t, face, .02, .98, y, y + 1.7, .05, deck);
      else strips(t, face, y, y + 1.7, cols, .84, deck);
    }
    punched(t, face, 27, 40.5, 3.4, 4.2, low, stone, glass, .12);
    // High only: the piers that carry across the open parking levels.
    if (!low) strips(t, face, 5, 25.4, cols, .14, stone, .14);
  }
  bands(t, base, 41.2, 42, 2, .8, trim, .3);
  bands(t, base, 25.4, 26.4, 2, 1, trim, .3);
  // The central slab: tall stone piers around dark bays, set back once below the roof.
  const slab = turned(RESURGENS_SLAB, turn);
  t.prism(slab, 41.9, 82, stone, cap, stoneWall);
  for (const face of edges(slab)) punched(t, face, 43, 81, 3.8, 3.5, low, stone, glass, .18);
  bands(t, slab, 81, 82, 2, 1, trim, .4);
  const upper = turned(rectangle(-17, -17.5, 42, 16.8), turn);
  t.prism(upper, 81.9, 96.3, stone, cap, stoneWall);
  for (const face of edges(upper)) punched(t, face, 82.5, 95, 4.1, 3.5, low, stone, glass, .18);
  bands(t, upper, 95.2, 96.6, 2, 1.4, trim, .45);
  // Projecting centre bays on both long faces.
  for (const z of [[-21, -19], [18.3, 20.3]] as const) {
    const bay = turned(rectangle(2, z[0], 23, z[1]), turn);
    t.prism(bay, 41.9, 88, stone, trim, stoneWall);
    for (const face of edges(bay)) if (span(face) > 10) punched(t, face, 43, 87, 3.8, 3.5, low, stone, glass, .18);
  }
  // Rooftop rooms.
  t.prism(turned(rectangle(-3, -11, 27, 11), turn), 96.2, RESURGENS_HEIGHT, trim, cap, stoneWall);
  // Uplights on the piers above the podium roof and under the top cornice, as in the dusk photographs.
  for (const [plan, lo, hi] of [[slab, 42.5, 52], [upper, 83, 89]] as const) {
    for (const face of edges(plan)) {
      const n = Math.max(2, Math.round(span(face) / (low ? 14 : 7)));
      for (let i = 0; i <= n; i++) {
        const s = .015 + .97 * i / n;
        patch(t, face, s - .4 / span(face), s + .4 / span(face), lo, hi, .2, trim, true);
      }
    }
  }
  // Warm light at the foot of the piers.
  for (const face of edges(base)) lit(t, face, .5, 5.5, Math.round(span(face) / 6), 1, .55, '#59504a', .85);
  return finishTower(t, '#ffc06a', .6);
}

export const atlantaPlazaFar = () => farTower('Atlanta Plaza', AP.glass, 62, 56, ATLANTA_PLAZA_HEIGHT);
export const towerPlaceFar = () => farTower('Tower Place 100', TP.glass, 48, 48, TP.roof);
export const monarchTowerFar = () => farTower('Monarch Tower', MT.stone, 52, 52, 109.7);
export const resurgensPlazaFar = () => farTower('Resurgens Plaza', RP.stone, 88, 72, 96.3);
