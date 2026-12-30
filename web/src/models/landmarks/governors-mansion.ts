import { surfaces } from '../../materials';
import { column, cornice, flat, GLASS, HEDGE, hip, LAWN, TRIM, WATER, windows } from './classic-kit';
import { edges, farTower, finishTower, patch, rectangle, towerShell } from './tower-kit';

/**
 * Georgia Governor's Mansion (1967, A. Thomas Bradbury). +z is the colonnaded front (about south). The
 * porch outline follows the 32 x 35 m OSM way 267561239; 30 Doric columns, 24 ft, stand right round it.
 */
export const COLUMN_HEIGHT = 7.3;
export const FLOOR = .5;
export const PARAPET = FLOOR + COLUMN_HEIGHT + 1.5;
const BRICK = '#97493a', SHUTTER = '#23272a', ROOF = '#6d7276', IRON = '#2c2e30', PAVE = '#c9bfae', DRIVE = '#8f6d5c', PALE_ROOF = '#dcddd8', ASPHALT = '#8b8a86';
export const ROOF_TOP = PARAPET + 2;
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
  // From the air: a flat rim, a pale sloped roof ring and a flat well full of plant in the middle.
  hip(t, -HX + 2.4, HX - 2.4, -HZ + 2.4, HZ - 2.4, PARAPET + .02, ROOF_TOP, 5, 5, PALE_ROOF, ROOF);
  for (const [x, z] of low ? [[-3, -2]] : [[-4, -3], [3, -4], [-2, 3], [4, 3], [0, 0]]) t.body.box(2.2, .7, 2.2, x, ROOF_TOP + .35, z, '#b9bcbc');
  if (!low) {
    for (const face of edges(rectangle(-HX, -HZ, HX, HZ))) patch(t, face, 0, 1, top + .25, top + .4, .05, '#cfcabd');
  }

  // Grounds, read from the air: lawns, the octagonal motor court and its fountain, the drive, the pool
  // and side terraces, and the rear garden walk. All flat.
  flat(t, -44, 44, -68, 58, .02, LAWN);
  const octagon = (cx: number, cz: number, r: number, y: number, color: string) => {
    const at = (k: number) => [cx + r * Math.cos((k + .5) / 8 * Math.PI * 2), y, cz + r * Math.sin((k + .5) / 8 * Math.PI * 2)];
    for (let k = 0; k < 8; k++) t.body.tri([cx, y, cz], at(k + 1), at(k), color);
  };
  flat(t, -2.2, 2.2, HZ, 25, .06, PAVE);
  octagon(0, 39, 17, .07, PAVE);
  octagon(0, 39, 15.6, .09, DRIVE);
  octagon(0, 39, 7, .11, HEDGE);
  octagon(0, 39, 3, .6, TRIM);
  octagon(0, 39, 2.5, .64, WATER);
  if (!low) t.body.box(.6, 1.8, .6, 0, 1.5, 39, TRIM);
  flat(t, -44, -15, 37, 42, .05, ASPHALT);
  flat(t, 15, 44, 37, 42, .05, ASPHALT);
  flat(t, -40, -HX, -12, 2, .06, DRIVE);
  flat(t, HX, 38, 0, 16, .06, DRIVE);
  flat(t, -38, -20, -26, -13, .06, PAVE);
  flat(t, -36, -23, -23, -16, .09, WATER);
  octagon(18, -55, 6, .07, PAVE);
  octagon(18, -55, 4, .09, HEDGE);
  flat(t, -1.2, 1.2, -46, -HZ, .06, PAVE);
  for (const side of [-1, 1]) {
    t.body.box(.9, .9, 9, side * (HX + 2.5), .45, -HZ + 6, HEDGE);
    t.body.box(.18, 3.2, .18, side * 4, 1.6, 24, IRON);
    patch(t, [[side * 4 + .3, 24.12], [side * 4 - .3, 24.12]], 0, 1, 3.2, 3.9, .02, '#e8d7ac', true);
    if (!low) for (let x = 5; x <= 13; x += 4) t.body.box(1.8, 1.2, 1.8, side * x, .6, 20.5, HEDGE);
  }
  return finishTower(t, '#ffd59a', .75);
}

export const createGovernorsMansionFar = () => farTower('Georgia Governor\'s Mansion', TRIM, HX * 2, HZ * 2, PARAPET);
