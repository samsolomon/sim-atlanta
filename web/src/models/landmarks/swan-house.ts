import { surfaces, type Surface } from '../../materials';
import { type P2 } from '../../vignette/geom';
import { column, cornice, flat, GLASS, GRAVEL, HEDGE, hip, LAWN, pediment, TRIM, WATER, windows } from './classic-kit';
import { edges, farTower, finishTower, patch, rectangle, towerShell, type Tower } from './tower-kit';

/**
 * Swan House (1928, Philip Trammell Shutze). Local +z is the garden front with its cascade (about
 * west-northwest on the ground); -z is the Doric entrance portico. The site falls about a storey from the
 * entrance court to the garden terrace, and the cascade falls again from the terrace to the lower lawn.
 */
export const TERRACE = 3.6;
export const COURT = TERRACE + 3;
export const EAVE = TERRACE + 11.4;
export const GABLE_TOP = EAVE + 4.6;
const STUCCO = '#e3dccb', STONE = '#c8bca2', SLATE = '#666c73', IRON = '#4b5052', AWNING = '#35604a', WALL = '#a49c8b', DOOR = '#2f3f66';
const HALF = 14, DEPTH = 7;

function house(t: Tower, low: boolean, paint: (surface: Surface, draw: () => void) => void) {
  const plan = rectangle(-HALF, -DEPTH, HALF, DEPTH);
  paint(surfaces.stucco(), () => t.prism(plan, TERRACE, EAVE, STUCCO, SLATE));
  const [rear, east, front, west] = edges(plan);
  cornice(t, -HALF, HALF, -DEPTH, DEPTH, EAVE - .45, .45, .4);
  hip(t, -HALF + .2, HALF - .2, -DEPTH + .2, DEPTH - .2, EAVE, EAVE + 3, 5, 5, SLATE);

  // Garden front: basement, tall main floor, shorter upper floor, nine bays.
  const trim = low ? undefined : STONE;
  windows(t, front, { count: 9, y: TERRACE + 4.1, width: 1.3, height: 2.7, skip: [4], trim, bars: !low });
  windows(t, front, { count: 9, y: TERRACE + 8.2, width: 1.2, height: 1.7, trim, bars: !low });
  if (!low) windows(t, front, { count: 9, y: TERRACE + .9, width: 1.1, height: 1.3, skip: [4], trim });
  // Entrance front, above the court, and the two ends.
  for (const y of [COURT + 1, COURT + 5.2]) {
    windows(t, rear, { count: 9, y, width: 1.25, height: y > COURT + 2 ? 1.8 : 2.5, skip: [3, 4, 5], trim, bars: !low });
    for (const end of [east, west]) windows(t, end, { count: low ? 3 : 4, y, width: 1.2, height: 2, trim });
  }

  // The garden door with its broken pediment, the shell niches and the scrolled gable over the middle bays.
  patch(t, front, .465, .535, TERRACE + 3.4, TERRACE + 6.6, .1, GLASS, true);
  if (!low) {
    patch(t, front, .445, .555, TERRACE + 3.2, TERRACE + 7, .06, STONE);
    pediment(t, -2, 2, TERRACE + 7, TERRACE + 8, DEPTH + .5, DEPTH, STONE, STONE);
    t.body.box(.7, .9, .4, 0, TERRACE + 8.2, DEPTH + .3, STONE);
    for (const x of [-2.6, 2.6]) t.body.box(1, 2, .12, x, TERRACE + 4.8, DEPTH + .1, WALL);
  }
  // Gable: a base, two scroll shoulders, and the little pediment with the round window.
  const z = DEPTH + .05, back = DEPTH - 1;
  const panel = (x0: number, x1: number, y0: number, y1: number) => t.body.box(x1 - x0, y1 - y0, z - back, (x0 + x1) / 2, (y0 + y1) / 2, (z + back) / 2, STUCCO);
  panel(-5.6, 5.6, EAVE, EAVE + 1.1);
  panel(-3.2, 3.2, EAVE + 1.1, EAVE + 3.2);
  for (const side of [-1, 1]) {
    const a = [side * 5.6, EAVE + 1.1, z], b = [side * 3.2, EAVE + 1.1, z], c = [side * 3.2, EAVE + 3.2, z];
    const sweep = [side * 4, EAVE + 1.7, z];
    for (const [p, q] of low ? [[a, c]] : [[a, sweep], [sweep, c]]) {
      if (side > 0) t.body.tri(b, p, q, STUCCO); else t.body.tri(b, q, p, STUCCO);
    }
  }
  pediment(t, -3.6, 3.6, EAVE + 3.2, GABLE_TOP, z + .2, back, STUCCO, STONE);
  const eye = (k: number, sides: number) => [Math.cos(k / sides * Math.PI * 2) * .75, EAVE + 2.1 + Math.sin(k / sides * Math.PI * 2) * .75, z + .06];
  const sides = low ? 6 : 14;
  for (let i = 0; i < sides; i++) t.body.tri([0, EAVE + 2.1, z + .06], eye(i, sides), eye(i + 1, sides), GLASS);
  if (!low) {
    cornice(t, -5.6, 5.6, back, DEPTH - .2, EAVE + 1.1, .15, .3, STONE);
    for (const x of [-5.3, 5.3]) t.body.box(.6, .9, .6, x, EAVE + 1.6, DEPTH - .4, STONE);
    for (const x of [-2.5, 2.5]) t.body.box(.35, 1.2, .35, x, EAVE + 4.5, DEPTH - .4, STONE);
    for (let x = -10.5; x <= 10.5; x += 7) {
      if (Math.abs(x) < 6) continue;
      t.body.box(1, .8, 1.4, x, EAVE + 1.3, DEPTH - 2, TRIM);
    }
    // Quoins at the four corners.
    for (const x of [-HALF, HALF]) for (const zz of [-DEPTH, DEPTH]) {
      for (let y = TERRACE + .2; y < EAVE - 1; y += 2) t.body.box(.9, .7, .12, x - Math.sign(x) * .45, y + .35, zz + Math.sign(zz) * .03, STONE);
    }
  }
  // Two tall chimneys.
  for (const x of [-9, 9]) {
    t.body.box(2.2, 4.2, 1.4, x, EAVE + 2.6, -1, STUCCO);
    if (!low) t.body.box(2.5, .35, 1.7, x, EAVE + 4.85, -1, STONE);
  }

  // Low side loggias with green awnings.
  for (const side of [-1, 1]) {
    const [x0, x1] = side < 0 ? [-HALF - 5.5, -HALF] : [HALF, HALF + 5.5];
    const wing = rectangle(x0, -4, x1, 3);
    paint(surfaces.stucco(), () => t.prism(wing, TERRACE, TERRACE + 4.6, STUCCO, SLATE));
    cornice(t, x0, x1, -4, 3, TERRACE + 4.6, .3, .2);
    const face = edges(wing)[2];
    windows(t, face, { count: 2, y: TERRACE + .3, width: 1.6, height: 2.9, lit: .3 });
    if (!low) for (const x of [x0 + 1.4, x1 - 1.4]) t.body.quad([x - 1, TERRACE + 2.9, 3.9], [x + 1, TERRACE + 2.9, 3.9], [x + 1, TERRACE + 3.7, 3.05], [x - 1, TERRACE + 3.7, 3.05], AWNING);
  }
}

/** The four-column Doric portico on the entrance side. */
function portico(t: Tower, low: boolean) {
  const top = COURT + 7.6, z = -DEPTH - 3.6;
  for (const x of [-5.1, -1.8, 1.8, 5.1]) column(t, x, z + .6, COURT, top, .55, low ? 5 : 12, !low);
  t.body.box(12, 1.4, 4.2, 0, top + .7, -DEPTH - 2.1, TRIM);
  pediment(t, -6.2, 6.2, top + 1.4, top + 4.2, z - .1, -DEPTH + 1.5, TRIM, SLATE);
  const [rear] = edges(rectangle(-HALF, -DEPTH, HALF, DEPTH));
  patch(t, rear, .47, .53, COURT, COURT + 3, .1, DOOR);
  patch(t, rear, .475, .525, COURT + 3.2, COURT + 4, .1, GLASS, true);
  if (!low) {
    patch(t, rear, .45, .55, COURT, COURT + 4.4, .05, STONE);
    for (const x of [-3.5, 3.5]) t.body.box(1.2, 2.4, .25, x, COURT + 2, -DEPTH - .12, STONE);
    for (let x = -5.6; x <= 5.6; x += .8) t.body.box(.3, .5, .1, x, top + .9, z - .05, STONE);
  }
}

/** The curved double stair from the garden terrace up to the door. */
function stairs(t: Tower, low: boolean) {
  const rise = 3.2, steps = low ? 3 : 14;
  t.body.box(4.4, .25, 2.2, 0, TERRACE + rise, DEPTH + 1.1, STONE);
  for (const side of [-1, 1]) {
    // Each flight swings out and round from the terrace to the landing.
    const point = (k: number, r: number): P2 => {
      const a = k / steps * Math.PI * .75;
      return [side * (2 + Math.sin(a) * r), DEPTH + 1.2 + (1 - Math.cos(a)) * r];
    };
    for (let i = 0; i < steps; i++) {
      const y = TERRACE + rise * (1 - (i + 1) / (steps + 1));
      const [a, b, c, d] = [point(i, 2.6), point(i + 1, 2.6), point(i + 1, 4.6), point(i, 4.6)];
      const q = [a, b, c, d].map(([x, z]) => [x, y, z]);
      if (side > 0) t.body.quad(q[0], q[1], q[2], q[3], STONE); else t.body.quad(q[3], q[2], q[1], q[0], STONE);
      // The outer string of the flight down to the terrace.
      const s = [[d[0], TERRACE, d[1]], [c[0], TERRACE, c[1]], [c[0], y, c[1]], [d[0], y, d[1]]];
      if (side > 0) t.body.quad(s[0], s[1], s[2], s[3], WALL); else t.body.quad(s[3], s[2], s[1], s[0], WALL);
      if (!low && i % 2 === 0) t.body.box(.08, .9, .08, d[0], y + .45, d[1], IRON);
    }
  }
}

/** The terrace, the cascade with its flanking stairs, the arched foot wall and the clipped garden. */
function grounds(t: Tower, low: boolean, paint: (surface: Surface, draw: () => void) => void) {
  // Entrance court: a grass bank up to the portico floor, with a gravel drive.
  hip(t, -27, 27, -34, -DEPTH, 0, COURT, 5, 0, LAWN);
  flat(t, -13, 13, -26, -DEPTH - .1, COURT + .04, GRAVEL);
  if (!low) flat(t, -8, 8, -23, -13, COURT + .08, LAWN);
  // Garden terrace under and in front of the house.
  paint(surfaces.concrete(), () => t.prism(rectangle(-22, -DEPTH, 22, 16), 0, TERRACE, WALL, GRAVEL));
  for (const side of [-1, 1]) flat(t, Math.min(side * 8, side * 20), Math.max(side * 8, side * 20), 8, 15, TERRACE + .05, LAWN);

  const foot = 30, run = foot - 16;
  const basins = low ? 3 : 5;
  for (let i = 0; i < basins; i++) {
    const y = TERRACE * (1 - (i + 1) / (basins + 1)), z0 = 16 + run * i / basins, z1 = 16 + run * (i + 1) / basins;
    const w = 1.5 + i * (1.8 / basins);
    t.body.box(w * 2 + .6, y, z1 - z0, 0, y / 2, (z0 + z1) / 2, STONE);
    const sides = low ? 3 : 8;
    const rim = (k: number) => [-w * Math.cos(k / sides * Math.PI), y + .06, z0 + .3 + (z1 - z0 - .4) * Math.sin(k / sides * Math.PI)];
    for (let k = 0; k < sides; k++) t.body.tri([0, y + .06, z0 + .3], rim(k + 1), rim(k), WATER);
    if (!low) t.body.quad([-w * .5, y - TERRACE / (basins + 1), z1 + .03], [w * .5, y - TERRACE / (basins + 1), z1 + .03], [w * .5, y, z1 + .03], [-w * .5, y, z1 + .03], '#a9cdd4');
  }
  for (const side of [-1, 1]) {
    const [x0, x1] = side < 0 ? [-9, -3.9] : [3.9, 9];
    if (low) t.body.quad([x0, 0, foot], [x1, 0, foot], [x1, TERRACE, 16], [x0, TERRACE, 16], STONE);
    else for (let i = 0; i < 18; i++) {
      const y = TERRACE * (1 - (i + 1) / 19);
      t.body.box(x1 - x0, y, run / 18, (x0 + x1) / 2, y / 2, 16 + run * (i + .5) / 18, i % 2 ? STONE : '#b7ab93');
    }
    // The stepped stone walls beside the flights.
    const wx = side * 9.5;
    t.body.quad([wx - .5, TERRACE + 1, 16], [wx - .5, 1, foot], [wx + .5, 1, foot], [wx + .5, TERRACE + 1, 16], TRIM);
    for (const x of [wx - .5, wx + .5]) {
      const q = [[x, 0, foot], [x, 0, 16], [x, TERRACE + 1, 16], [x, 1, foot]];
      if (x > wx) t.body.quad(q[0], q[1], q[2], q[3], WALL); else t.body.quad(q[3], q[2], q[1], q[0], WALL);
    }
    // Lower garden: lawns, hedges and the obelisks.
    flat(t, Math.min(side * 10, side * 24), Math.max(side * 10, side * 24), 16, 42, .05, LAWN);
    t.body.box(11, 1.1, 1.4, side * 16.5, .55, 18, HEDGE);
    if (!low) {
      t.body.box(1.4, 1.1, 18, side * 22, .55, 28, HEDGE);
      for (let k = 0; k < 6; k++) t.body.box(1.6, 1.3, 1.6, side * (11.5 + k * 1.9), .65, 38 - k * k * .25, HEDGE);
    }
    t.body.box(1.3, 1.4, 1.3, side * 14, .7, 43, STONE);
    column(t, side * 14, 43, 1.4, 6, .45, 4, false, STONE);
  }
  flat(t, -10, 10, 30, 42, .06, GRAVEL);
  // The rusticated foot wall with its five dark arches.
  const z = 44;
  t.body.box(26, 1.8, 1, 0, .9, z - .5, WALL);
  for (let i = -2; i <= 2; i++) {
    const sides = low ? 3 : 8, r = 1.6;
    const p = (k: number) => [i * 4.8 - r * Math.cos(k / sides * Math.PI), .1 + 1.3 * Math.sin(k / sides * Math.PI), z + .03];
    for (let k = 0; k < sides; k++) t.body.tri([i * 4.8, .1, z + .03], p(k + 1), p(k), '#3a382f');
  }
}

export function createSwanHouse(low: boolean) {
  const t = towerShell('lab:swan-house', 'Swan House', rectangle(-HALF, -DEPTH, HALF, DEPTH), 1928);
  const paint = (surface: Surface, draw: () => void) => low ? draw() : t.paint(surface, draw);
  house(t, low, paint);
  portico(t, low);
  stairs(t, low);
  grounds(t, low, paint);
  return finishTower(t, '#ffd08a', .75);
}

export const createSwanHouseFar = () => farTower('Swan House', STUCCO, HALF * 2, DEPTH * 2, EAVE + 2);
