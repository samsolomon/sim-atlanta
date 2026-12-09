import { Color } from 'three';
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';
import { warehouseId } from './new-realm-brewing';

export const factoryId = 'osm:way:185605331';
export const southWarehouseId = 'osm:way:211747265';
export const factoryHeight = 16.8;
// The street elevation is a low-chroma blonde, even on the sunlit side.
const buff = '#c4bfb2';
const brickPier = surfaces.brick({ colour: 'brown' }).colour;
const paint = surfaces.brick({ colour: 'painted' }).colour;
const concrete = surfaces.precast().colour;
const glass = surfaces.curtainGlass({ tint: 'blue' }).colour;
const frame = '#555b59', sill = '#c9c4b6', roofColour = '#c4c4bb';

export function factoryBuildings(buildings: VBuilding[]) {
  return buildings.map(b => b.id === factoryId ? { ...b, h: factoryHeight, hTier: 'inferred' as const } : b);
}

/** Metres along a wall and out from it. The mapped exterior rings run clockwise in scene x/z. */
function elevation(a: P2, b: P2) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
  const p = (u: number, y: number, out: number) => [a[0] + ux * u - uz * out, y, a[1] + uz * u + ux * out];
  const panel = (mesh: Builder, u: number, width: number, lo: number, hi: number, out: number, colour: string) =>
    mesh.quad(p(u, lo, out), p(u + width, lo, out), p(u + width, hi, out), p(u, hi, out), colour);
  function box(mesh: Builder, u: number, width: number, lo: number, hi: number, back: number, front: number, colour: string) {
    panel(mesh, u, width, lo, hi, front, colour);
    for (const edge of [u, u + width])
      mesh.quad(p(edge, lo, back), p(edge, hi, back), p(edge, hi, front), p(edge, lo, front), colour);
    mesh.quad(p(u, hi, back), p(u, hi, front), p(u + width, hi, front), p(u + width, hi, back), colour);
    panel(mesh, u, width, lo, hi, back, colour);
  }
  return { length, panel, box };
}
type Wall = ReturnType<typeof elevation>;

const recessHead = new Color('#c4c0b4');

function stairTower(w: Wall, body: Builder, wash: Builder, base: number, top: number) {
  const width = 9, u = w.length - width - .5, crown = top + 2.2;
  w.box(body, u, width, base - .5, crown, -5.8, 1, buff);
  w.panel(body, u + 1.1, 6.8, base + .1, crown - 2, 1.06, concrete);
  for (let bay = 0; bay < 3; bay++) {
    const x = u + 1.55 + bay * 2.16;
    // The three concealed downlights brighten the upper glass courses. Interpolate
    // the reflected light across the existing glass quad, keeping its ribs distinct.
    const start = wash.col.length;
    w.panel(wash, x, 1.64, base + 1, crown - 2.65, 1.12, '#7e857e');
    for (const vertex of [2, 4, 5]) recessHead.toArray(wash.col, start + vertex * 3);
    for (let y = base + 2; y < crown - 3; y += 1.05)
      w.panel(body, x, 1.64, y, y + .08, 1.15, '#aebbb3');
    w.panel(body, x + .78, .09, base + 1, crown - 2.65, 1.16, sill);
  }
  // Ralph McGill reaches this end of the facade one storey above the low corner.
  const landing = base + 4.5;
  w.box(body, u + 1.15, 6.7, base - .5, landing, 1, 1.95, concrete);
  w.panel(wash, u + 3.55, 1.9, landing, landing + 2.25, 1.2, '#c7c4b3');
  w.panel(body, u + 4.45, .12, landing, landing + 2.25, 1.24, concrete);
  for (let i = 0; i < 5; i++) w.panel(body, u + .85 + i * 1.62, .68, crown - .95, crown - .55, 1.07, '#ae997c');
}

function ribbon(w: Wall, body: Builder, lamps: Builder, span: number, top: number, firstFloor: number) {
  const bays = Math.max(1, Math.floor(span / 4.6)), pitch = span / bays;
  for (let floor = firstFloor; floor < 4; floor++) {
    const y = top - factoryHeight + floor * 4.05 + .95;
    w.panel(body, .2, span - .4, y - .2, y + .02, .15, sill);
    for (let i = 0; i < bays; i++) {
      const u = i * pitch + .42, width = pitch - .84;
      if (i > 0) w.panel(body, u - .57, .34, y, y + 2.65, .05, brickPier);
      w.panel(body, u, width, y, y + 2.65, .08, frame);
      for (let k = 0; k < 3; k++) {
        const light = (i * 7 + floor * 13) % 11 < 3;
        w.panel(light ? lamps : body, u + .12 + k * (width - .16) / 3, (width - .16) / 3 - .1, y + .12, y + 2.53, .12, light ? '#9b9281' : glass);
      }
      w.panel(body, u, width, y + 1.64, y + 1.75, .16, frame);
    }
  }
}

const factory: BuildingFinish = {
  wall: buff, roof: roofColour, parapet: 0,
  drawRing(body, ring, _hole, base, top, lamps, wash = lamps) {
    ring.forEach((a, i) => {
      const w = elevation(a, ring[(i + 1) % ring.length]);
      w.panel(body, 0, w.length, base - .8, top, 0, buff);
      if (w.length < 10) return;
      const front = i === ring.length - 1;
      // The east garage and south warehouse stand four metres uphill. Their roofs cover
      // three storeys of these party walls. Only the uppermost ribbon opens above them.
      const firstFloor = i === 1 || i === 3 ? 3 : 0;
      ribbon(w, body, lamps, front ? w.length - 10 : w.length, top, firstFloor);
      if (front) stairTower(w, body, wash, base, top);
    });
  },
  dressRoof(body, ring, top) {
    const wall = elevation(ring[6], ring[0]);
    wall.box(body, 8, 12, top, top + 1.8, -31, -24, '#a5a69d');
    wall.box(body, 11, 7, top + 1.8, top + 2.1, -30, -25, frame);
    wall.box(body, 23, 4, top, top + 1.1, -41, -34, concrete);
  },
};

function warehouse(north: boolean): BuildingFinish {
  return {
    wall: paint, roof: north ? concrete : roofColour, parapet: 0, dressParts: north,
    drawRing(body, ring, _hole, base, top, lamps, wash = lamps) {
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], w = elevation(a, b);
        w.panel(body, 0, w.length, base - .8, top, 0, paint);
        // The three cut faces close the warehouse behind the separate brewery.
        if (north && i >= 4 && i <= 6) return;
        if (w.length < 9) return;
        const trail = b[0] > a[0] && b[1] > a[1];
        const loading = b[0] < a[0] && b[1] < a[1];
        if (!trail && !loading) return;
        const bays = Math.max(1, Math.round(w.length / 7.5)), pitch = w.length / bays;
        for (let k = 0; k < bays; k++) {
          const u = k * pitch + .65, width = pitch - 1.3;
          const occupied = trail && k % 5 !== 2 && k % 5 !== 4;
          w.panel(occupied ? wash : body, u, width, top - 3, top - 1.05, .1, occupied ? '#9d9c90' : glass);
          for (let j = 1; j < 5; j++) w.panel(body, u + width * j / 5, .11, top - 3, top - 1.05, .14, sill);
          w.panel(body, u, width, top - 2.15, top - 2.03, .14, sill);
          w.panel(body, u, width, base + .45, top - 3.7, .08, loading ? '#848782' : frame);
          if (loading) {
            for (let j = 1; j <= 4; j++) w.panel(body, u, width, top - 3.8 - j * .6, top - 3.72 - j * .6, .12, '#646963');
            w.box(body, u, width, base - .4, base + .48, 0, 1.25, concrete);
          } else {
            w.panel(occupied ? lamps : body, u + .25, width - .5, base + .6, top - 3.9, .12, occupied ? '#918775' : glass);
            w.panel(body, u + width / 2, .14, base + .5, top - 3.7, .16, frame);
          }
        }
      });
    },
    dressRoof(body, ring, top) {
      const w = north ? elevation(ring[2], ring[3]) : elevation(ring[3], ring[4]);
      for (const u of [7, 19, 31]) {
        w.box(body, u, 3.7, top, top + .95, -14, -11, '#9da29c');
        w.box(body, u + .6, 2.5, top + .95, top + 1.05, -13.6, -11.4, frame);
      }
      if (north) for (let i = 0; i < 7; i++) w.box(body, 4 + i * 2, 1.65, top + .08, top + .3, -25, -2, '#636d70');
    },
  };
}
const northWing = warehouse(true), southWing = warehouse(false);
export function factoryFinish(id: string) {
  if (id === factoryId) return factory;
  if (id === warehouseId) return northWing;
  if (id === southWarehouseId) return southWing;
}
