import { surfaces } from '../../materials';
import { column, cornice, flat, GLASS, GRAVEL, HEDGE, hip, LAWN, TRIM, windows } from './classic-kit';
import { edges, farTower, finishTower, patch, rectangle, towerShell } from './tower-kit';

/**
 * Georgia Governor's Mansion (1967, A. Thomas Bradbury). +z is the colonnaded front (about south). The
 * porch outline follows the 32 x 35 m OSM way 267561239; 30 Doric columns, 24 ft, stand right round it.
 */
export const COLUMN_HEIGHT = 7.3;
export const FLOOR = .5;
export const PARAPET = FLOOR + COLUMN_HEIGHT + 1.5;
const BRICK = '#97493a', SHUTTER = '#23272a', ROOF = '#6d7276', IRON = '#2c2e30', PAVE = '#c9bfae', DRIVE = '#a5755c';
const HX = 16, HZ = 17.5, PORCH = 3.6;
/** 8 along the front and back, 9 along each side, corners shared: 30. */
export const COLUMNS: [number, number][] = [
  ...Array.from({ length: 8 }, (_, i) => -HX + .6 + i * (2 * HX - 1.2) / 7).flatMap(x => [[x, HZ - .6], [x, -HZ + .6]] as [number, number][]),
  ...Array.from({ length: 7 }, (_, i) => -HZ + .6 + (i + 1) * (2 * HZ - 1.2) / 8).flatMap(z => [[-HX + .6, z], [HX - .6, z]] as [number, number][]),
];

export function createGovernorsMansion(low: boolean) {
  const t = towerShell('lab:governors-mansion', 'Georgia Governor\'s Mansion', rectangle(-HX, -HZ, HX, HZ), 1968);
  const paint = low ? <T>(_: unknown, draw: () => T) => draw() : t.paint;
  const bx = HX - PORCH, bz = HZ - PORCH, top = FLOOR + COLUMN_HEIGHT;
  // Porch floor and the brick house inside it.
  t.prism(rectangle(-HX, -HZ, HX, HZ), 0, FLOOR, PAVE, PAVE);
  const body = rectangle(-bx, -bz, bx, bz);
  paint(surfaces.brick({ colour: 'deepRed' }), () => t.prism(body, FLOOR, top, BRICK, ROOF));
  const [rear, east, front, west] = edges(body);
  for (const [face, count] of [[front, 7], [rear, 7], [east, 8], [west, 8]] as const) {
    const skip = face === front ? [3] : [];
    for (const [y, height] of [[FLOOR + .5, 2.9], [FLOOR + 4.4, 2.2]]) {
      windows(t, face, { count, y, width: 1.15, height, skip: y < 2 ? skip : [], trim: low ? undefined : TRIM, shutters: SHUTTER, bars: !low });
    }
  }
  // Front door with its surround, and the little iron balcony above.
  patch(t, front, .46, .54, FLOOR, FLOOR + 3.1, .1, SHUTTER);
  patch(t, front, .465, .535, FLOOR + 3.2, FLOOR + 3.8, .1, GLASS, true);
  if (!low) {
    patch(t, front, .445, .555, FLOOR, FLOOR + 4, .05, TRIM);
    for (const x of [-1.9, 1.9]) patch(t, front, .5 - x / (2 * bx) - .015, .5 - x / (2 * bx) + .015, FLOOR + .4, FLOOR + 2.8, .09, GLASS, true);
    t.body.box(3.6, .18, 1.1, 0, FLOOR + 4.15, bz + .55, TRIM);
    t.body.box(3.6, .07, .07, 0, FLOOR + 5.2, bz + 1.05, IRON);
    for (let x = -1.75; x <= 1.8; x += .35) t.body.box(.05, .9, .05, x, FLOOR + 4.7, bz + 1.05, IRON);
    for (const x of [-2.6, 2.6]) { t.body.box(.7, .7, .7, x, FLOOR + .35, bz + .6, IRON); column(t, x, bz + .6, FLOOR + .7, FLOOR + 2.2, .35, 6, false, HEDGE); }
  }
  // The colonnade, the porch ceiling and the deep white entablature.
  for (const [x, z] of COLUMNS) column(t, x, z, FLOOR, top, .46, low ? 4 : 12, !low);
  t.body.quad([-HX, top, -HZ], [HX, top, -HZ], [HX, top, HZ], [-HX, top, HZ], TRIM);
  for (const face of edges(rectangle(-HX, -HZ, HX, HZ))) patch(t, face, 0, 1, top, PARAPET - .4, 0, TRIM);
  cornice(t, -HX, HX, -HZ, HZ, PARAPET - .4, .4, .55);
  hip(t, -HX + .5, HX - .5, -HZ + .5, HZ - .5, PARAPET, PARAPET + 1.6, 6, 6, ROOF);
  for (const x of [-7, 7]) t.body.box(1.6, 2.4, 1.2, x, PARAPET + 2, -3, BRICK);
  if (!low) {
    for (const face of edges(rectangle(-HX, -HZ, HX, HZ))) patch(t, face, 0, 1, top + .25, top + .4, .05, '#cfcabd');
    for (const x of [-7, 7]) t.body.box(1.85, .25, 1.45, x, PARAPET + 3.3, -3, TRIM);
  }

  // Grounds: lawns, the front walk, the brick drive, hedges and lamp posts, all on the flat.
  flat(t, -40, 40, -38, 46, .02, LAWN);
  flat(t, -2.2, 2.2, HZ, 30, .06, PAVE);
  flat(t, -34, 34, 30, 37, .05, DRIVE);
  flat(t, -28, -21, -24, 30, .05, DRIVE);
  if (!low) flat(t, -34, 34, 29.5, 30, .08, GRAVEL);
  for (const side of [-1, 1]) {
    t.body.box(.9, .9, 2 * bz, side * (HX + 2.5), .45, 0, HEDGE);
    t.body.box(.18, 3.2, .18, side * 4, 1.6, 28, IRON);
    patch(t, [[side * 4 + .3, 28], [side * 4 - .3, 28]], 0, 1, 3.2, 3.9, .02, '#e8d7ac', true);
    if (!low) for (let z = -12; z <= 12; z += 8) t.body.box(1.8, 1.4, 1.8, side * (HX + 5), .7, z, HEDGE);
  }
  return finishTower(t, '#ffd59a', .75);
}

export const createGovernorsMansionFar = () => farTower('Georgia Governor\'s Mansion', TRIM, HX * 2, HZ * 2, PARAPET);
