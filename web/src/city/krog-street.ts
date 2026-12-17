import { frame } from './krog-frame';
import { edgeBeltlineFinishes } from './edge-beltline';
import { districtFinishes } from './krog-district';
import { surfaces } from '../materials';
import type { OpenSlot } from '../terrain/openings';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';

const marketId = 'osm:relation:5413435';
const tunnelId = 'krog-street-tunnel';
const brick = surfaces.brick({ colour: 'brown' }).colour;
const concrete = surfaces.precast().colour;
const iron = '#414044';
const roofMetal = '#adb2b1';

// The long straight roadway segment between the short flares in the OSM tunnel.
const length = Math.hypot(38.19, 110.69);
const tunnel = frame(2565.76, 51.79, Math.atan2(38.19, 110.69));
const width = 14.8;
const floor = -15.65;
const rectangle = (side: number, start: number, end: number) =>
  [tunnel.plan(-side, start), tunnel.plan(side, start), tunnel.plan(side, end), tunnel.plan(-side, end)];
function slot(start: number, end: number, cutHeightM?: number): OpenSlot {
  const [ax, az] = tunnel.plan(0, start), [bx, bz] = tunnel.plan(0, end);
  return { start: [ax, floor - .2, az], end: [bx, floor - .2, bz], halfWidthM: width / 2, cutHeightM };
}
// Daylight at the mouths. Under the yard, subtract only triangles within the bore.
export const krogSlots = [slot(-13, 0), slot(0, length, 4.9), slot(length, length + 17)];
export function krogRoadFloor(x: number, z: number) {
  const dx = x - 2565.76, dz = z - 51.79;
  const v = (dx * 38.19 + dz * 110.69) / length;
  if (v < -13 || v > length + 17 || Math.abs(dx * 110.69 - dz * 38.19) > width * length / 2) return null;
  if (v < 0) return floor + (-15.33 - floor) * (-v / 13);
  return floor + (-15.35 - floor) * Math.max(0, v - length) / 17;
}
export const krogTunnel: VBuilding = {
  // The building batch samples this foundation on the intact lid between the two openings.
  id: tunnelId, h: 5.45, floorY: floor, hTier: 'inferred', floors: null, rings: [rectangle(width / 2, 18, length - 18)],
};

function tunnelFinish(high: boolean): BuildingFinish {
  const box = tunnel.box;
  return {
    wall: concrete, roof: '#756e62', parapet: 0, replacesRoof: true,
    snowFrom: top => top, // The portal caps are exposed, the road below is covered.
    dressRoof() {},
    drawRing(b, _ring, _hole, _base, top, lamps, wash = b) {
      box(b, 0, length / 2, width, length - 13, top - .8, top - .59, '#756e62');
      for (const end of [0, length]) box(b, 0, end === 0 ? 3.25 : length - 3.25, width, 6.5, top - .8, top, concrete);
      box(b, 0, length / 2, width, length, floor - .15, floor, '#555253');
      for (const [v0, v1, y0, y1] of [[-13, 0, -15.33, floor], [length, length + 17, floor, -15.35]]) {
        const [a,c,d,e] = rectangle(width / 2, v0, v1);
        b.quad([a[0], y0, a[1]], [e[0], y1, e[1]], [d[0], y1, d[1]], [c[0], y0, c[1]], '#57545a');
      }
      for (const side of [-1, 1]) {
        box(b, side * 7.2, length / 2, .4, length, floor, top - .8, concrete);
        box(b, side * 6.1, length / 2, 2.2, length, floor, floor + .23, concrete);
      }
      // Low draws the painted walls and portals; the lamps, spill and columns stay High only.
      const fields = ['#9a584d', '#63969b', '#be9752', '#8482a0', '#67926b', '#b97386'];
      for (let bay = 0; bay < 18; bay++) {
        const step = length / 18, v = (bay + .5) * step;
        for (const side of [-1, 1]) {
          box(b, side * 6.99, v, .05, step - .18, floor + .35, top - 1.05, fields[(bay + side + 1) % fields.length]);
          if (!high) continue;
          box(lamps, side * 5.85, v, .42, 1.05, top - .95, top - .79, '#ffe4b0');
          // Local spill on the sidewalk immediately under each ceiling fixture.
          box(wash, side * 5.97, v, 1.48, 3.18, floor + .229, floor + .242, '#958771');
        }
        // Flared capitals cast the scalloped silhouette seen from the road.
        for (const u of high ? [-4.85, 0, 4.85] : []) {
          const at = bay * (length - .9) / 17 + .45;
          const colour = fields[(bay + Math.round(u) + 6) % fields.length];
          box(b, u, at, .86, 1.04, floor, floor + .45, concrete);
          box(b, u, at, .56, .69, floor + .45, top - 1.68, colour);
          for (const side of [-1, 1]) {
            const a = tunnel.plan(u + .28 * side, at - .35);
            const c = tunnel.plan(u + .28 * side, at + .35);
            const d = tunnel.plan(u + .82 * side, at + 1.15);
            const e = tunnel.plan(u + .82 * side, at - 1.15);
            const face = [[a[0], top - 1.68, a[1]], [c[0], top - 1.68, c[1]],
              [d[0], top - .8, d[1]], [e[0], top - .8, e[1]]];
            if (side > 0) face.reverse();
            b.quad(face[0], face[1], face[2], face[3], colour);
            const lower = [-.28, .28].map(x => tunnel.plan(u + x, at + side * .35));
            const upper = [-.82, .82].map(x => tunnel.plan(u + x, at + side * 1.15));
            const end = [[lower[0][0], top - 1.68, lower[0][1]], [lower[1][0], top - 1.68, lower[1][1]],
              [upper[1][0], top - .8, upper[1][1]], [upper[0][0], top - .8, upper[0][1]]];
            if (side < 0) end.reverse();
            b.quad(end[0], end[1], end[2], end[3], colour);
          }
        }
      }
      for (const v of [0, length]) {
        box(b, 0, v, width + .8, .7, top - 1.05, top + .2, '#67615d');
        for (let panel = 0; panel < 9; panel++) {
          const nearLamp = panel < 2 || panel > 6;
          box(nearLamp ? wash : b, (panel - 4) * 1.63, v, 1.6, .73, top - .92, top - .13, fields[panel % fields.length]);
        }
        // Painted wing walls return into the banks on either side of the headbeam.
        for (const side of [-1, 1]) {
          const face = v === 0 ? -.43 : length + .43;
          if (high) {
            box(b, side * 5.9, face, 1.05, .38, top - 1.36, top - .95, iron);
            box(wash, side * 5.9, face, .85, .48, top - 1.34, top - 1.12, '#ffedc5');
            const pier = side * 4.85;
            box(wash, pier, v === 0 ? .09 : length - .09, .5, .14, floor + .5, top - 1.72, '#ae815f');
          }
          for (let n = 0; n < 5; n++) {
            const u = side * (width / 2 + n + .46);
            const outer = v === 0 ? -.42 : length + .42;
            box(n < 2 ? wash : b, u, outer, 1.02, 1.02, floor - .1, top - .22 - n * .58, fields[(n + 2) % fields.length]);
          }
        }
      }
    },
  };
}

const glyphs: Record<string, string> = {
  K:'101101110101101', R:'110101110101101', O:'111101101101111', G:'111100101101111',
  S:'111100111001111', T:'111010010010010', E:'111100110100111', M:'1000111011101011000110001', A:'010101111101101',
};
const porch = frame(2557.5, -376.8, -.09);
const porchGrade = -24.05;
export const krogPorchCut = {
  ring: [porch.plan(.8, -4.65), porch.plan(17.2, -4.65), porch.plan(17.2, 3.5), porch.plan(.8, 3.5)],
  floor: () => porchGrade - .18,
};
function sign(b: Builder, label: string, start: number, y: number, size: number) {
  let u = start;
  for (const ch of label) {
    if (ch === ' ') { u += size * 2; continue; }
    const bits = glyphs[ch], cols = bits.length / 5;
    for (let row = 0; row < 5; row++) for (let col = 0; col < cols; col++) {
      if (bits[row * cols + col] !== '1') continue;
      const x = 18 - u - col * size;
      const a = porch.plan(x, -4.54), c = porch.plan(x - size, -4.54);
      const lo = y + (4 - row) * size, hi = lo + size;
      b.quad([a[0], lo, a[1]], [c[0], lo, c[1]], [c[0], hi, c[1]], [a[0], hi, a[1]], '#eee1bd');
    }
    u += (cols + 1) * size;
  }
}

// A sash is one dark-backed opening with subdivided panes. Keep the framing
// against the brick so the distant ink pass does not consume the mullions.
function hallBays(b: Builder, lamps: Builder, ring: P2[], roof: number) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const dx = c[0]-a[0], dz = c[1]-a[1], length = Math.hypot(dx,dz);
    if (length < 15 || Math.max(a[1],c[1]) < -361) continue;
    const face = frame(a[0], a[1], Math.atan2(-dz, dx));
    const count = Math.max(1, Math.round(length / 8.2));
    const span = length / count, width = Math.min(5.5, span - 1.6);
    for (let bay = 0; bay < count; bay++) {
      const u = (bay + .5) * span;
      face.box(b, bay * span + .45, .24, .92, .62, roof-7.1, roof+.04, '#72503f');
      face.box(b, u, .12, width, .25, roof-5.45, roof-2.15, '#353b3b');
      face.box(b, u, .2, width+.36, .42, roof-5.63, roof-5.41, '#a59784');
      face.box(b, u, .26, width+.35, .65, roof-2.23, roof-2.02, '#68716e');
      for (let col = 0; col < 3; col++) {
        const pane = u + (col-1) * (width-.28)/3;
        const w = (width-.28)/3 - .13;
        const lit = bay % 6 !== 4 && (col !== 2 || bay % 3 !== 2);
        face.pane(lit ? lamps : b, pane, .28, w, roof-5.25, roof-3.25, lit ? '#a88a68' : '#545e60');
        face.pane(b, pane, .28, w, roof-3.1, roof-2.4, '#788382');
      }
    }
  }
}

function marketFinish(high: boolean): BuildingFinish {
  return {
    // The Low storefront preset lights more ground-floor panes than upper offices.
    wall: brick, roof: '#d5d3c9', parapet: .22, windowStyle: high ? 8 : 0,
    snowFrom: () => porchGrade + 4.4, // The porch slab and tables sit under the canopy.
    dressRoof(b, ring, roof, lamps, wash = b) {
      const box = porch.box, grade = porchGrade;
      box(b, 9, -.575, 16.4, 8.15, grade - 1.7, grade, concrete);
      box(b, 9, -.5, 16, 8, grade + 4.4, grade + 4.75, iron);
      for (const u of [1.35, 16.65]) box(b, u, -4.1, .28, .28, grade, grade + 4.4, iron);
      // Hipped northern pavilion. Its two long eaves follow the narrow mapped wing.
      const pavilion = frame(2540.2, -396.7, -.014);
      const cap = (u: number, v: number, rise: number) => {
        const [x,z] = pavilion.plan(u,v);
        return [x, roof + rise, z];
      };
      const nw = cap(-5.45, 0, .12), ne = cap(5.45, 0, .12);
      const sw = cap(-6.65, 28, .12), se = cap(7.5, 28, .12);
      const northRidge = cap(0, 5.5, 2.65), southRidge = cap(.2, 21.5, 2.65);
      b.tri(nw, northRidge, ne, '#b6bcb9');
      b.quad(ne, northRidge, southRidge, se, '#a9b2b2');
      b.tri(se, southRidge, sw, '#bfc2bb');
      b.quad(sw, southRidge, northRidge, nw, '#9fa9a8');
      // Two parallel monitors run down the market hall in the aerial.
      const hall = frame(2530.7, -361.1, -.083);
      for (const u of [10.3, 24.1]) {
        hall.box(b, u, 41.7, 7.6, 83.4, roof, roof + 1.15, '#46595c');
        for (const side of [-1, 1]) {
          const a = hall.plan(u + side * 4.1, 0), c = hall.plan(u + side * 4.1, 83.4);
          const ridgeA = hall.plan(u, 0), ridgeC = hall.plan(u, 83.4);
          const slope = [[a[0], roof + 1.13, a[1]], [c[0], roof + 1.13, c[1]],
            [ridgeC[0], roof + 2.4, ridgeC[1]], [ridgeA[0], roof + 2.4, ridgeA[1]]];
          if (side > 0) slope.reverse();
          b.quad(slope[0], slope[1], slope[2], slope[3], side < 0 ? '#b8c0bd' : '#d6d8d2');
          if (high) {
            const [x,z] = hall.plan(u + side*3.87, side < 0 ? 0 : 83.4);
            const glazing = frame(x, z, -.083 + side*Math.PI/2);
            for (let bay = 0; bay < 15; bay++) {
              glazing.pane(b, (bay+.5)*83.4/15, 0, 5.15, roof+.22, roof+1.04, '#8c9c99');
            }
          }
        }
        for (const v of [0, 83.4]) {
          const a = hall.plan(u - 4.1, v), c = hall.plan(u + 4.1, v), ridge = hall.plan(u, v);
          const face = [[a[0], roof + 1.13, a[1]], [c[0], roof + 1.13, c[1]], [ridge[0], roof + 2.4, ridge[1]]];
          if (v === 0) face.reverse();
          b.tri(face[0], face[1], face[2], roofMetal);
        }
      }
      // The sign stands on the porch canopy, which both tiers draw.
      const signboard = () => {
        box(b, 9, -4.39, 15.8, .16, grade + 4.52, grade + 6.49, iron);
        box(b, 4.85, -4.39, 5.1, .18, grade + 3.97, grade + 4.94, iron);
        sign(wash, 'KROG STREET', 2.2, grade + 4.92, .32);
        sign(wash, 'MARKET', 10.9, grade + 4.01, .19);
      };
      if (!high) { signboard(); return; }
      for (let step = 0; step < 6; step++) {
        box(b, 17.36 + step * .32, -.6, .32, 2.6, grade - 1.7, grade - (step + 1) * .18, concrete);
      }
      for (let i = 0; i < 9; i++) {
        const u = 1.24 + i * 1.94;
        box(b, u, -4.31, .13, .13, grade, grade + 1.13, iron);
      }
      for (const h of [.49, 1.05]) box(b, 9, -4.31, 15.65, .13, grade + h, grade + h + .09, iron);
      for (const u of [2, 5.5, 9, 12.5, 16]) {
        box(b, u, -.5, .16, 7.9, grade + 4.18, grade + 4.4, iron);
      }
      signboard();
      for (const u of [3, 7, 11, 15]) {
        box(b, u, 3.2, 3.56, .22, grade + .05, grade + 3.82, iron);
        for (const dx of [-.86, .86]) box(lamps, u + dx, 3.04, 1.52, .12, grade + .29, grade + 3.45, '#a47d56');
        box(b, u, -3.52, .09, .09, grade + 3.26, grade + 4.4, iron);
        box(wash, u, -3.52, .65, .65, grade + 3.04, grade + 3.28, '#ffe5b0');
        box(wash, u, -2.4, 3.65, 2.8, grade, grade + .025, '#aa9072');
        box(b, u, -.2, 1.9, .82, grade + .67, grade + .82, '#95694e');
        box(b, u, -.2, .22, .36, grade, grade + .67, iron);
      }
      for (const v of [11, 24, 55, 70]) {
        hall.box(b, 17.2, v, 3.3, 5.2, roof, roof + 1.15, '#727579');
        hall.box(b, 17.2, v, 2.6, 4.4, roof + 1.15, roof + 1.29, '#515559');
      }
      // Front pavilion and the shopfronts to either side of the dining terrace.
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        if (Math.max(a[1], c[1]) > -361.5) continue;
        const dx = c[0] - a[0], dz = c[1] - a[1], run = Math.hypot(dx, dz);
        if (run < 4.8) continue;
        const face = frame(a[0], a[1], Math.atan2(-dz, dx));
        const bays = Math.max(1, Math.floor(run / 4.8));
        for (let j = 0; j < bays; j++) {
          const u = run * (j + .5) / bays;
          face.box(b, u, .08, 2.85, .22, grade + .62, grade + 3.65, iron);
          for (const k of [-.88, 0, .88]) {
            face.box(lamps, u + k, .21, .75, .07, grade + .84, grade + 3.39, '#ad8c65');
          }
          face.box(b, u, .24, 3.04, .32, grade + .48, grade + .7, concrete);
        }
      }
      // Enclosed iron link from the Gravel Building to the original factory.
      const bridge = frame(2508.7, -364.5, -.044);
      bridge.box(b, 11.5, 0, 23, 3.25, roof - .43, roof + .1, iron);
      bridge.box(b, 11.5, 0, 23.3, 3.55, roof + 2.9, roof + 3.16, roofMetal);
      for (const side of [-1,1]) {
        for (let bay = 0; bay < 9; bay++) {
          bridge.box(b, (bay + .5) * 23 / 9, side * 1.52, 2.49, .16, roof + .1, roof + 2.91,
            ['#805b48','#876c56','#746858'][bay % 3]);
          bridge.box(b, bay * 23 / 9, side * 1.62, .13, .16, roof, roof + 3.1, iron);
        }
      }
      // The weathered connector has small high lights in its sheet-metal skin.
      for (const side of [-1, 1]) for (const bay of [1, 4, 7]) {
        bridge.box(b, (bay+.5)*23/9, side*1.64, 1.55, .09, roof+1.56, roof+2.42, '#536264');
      }
      // West dining terrace beside the elevated link, viewed from Krog Street.
      const patio = frame(2530.42, -361.62, Math.atan2(-35.90, -2.83));
      patio.box(b, 7.6, 1.1, 13.8, 2.35, roof-1.9, roof-1.63, '#9caaa6');
      patio.box(b, 7.6, 2.15, 13.75, .17, roof-2.75, roof-1.91, '#a75e39');
      for (const u of [1, 7.6, 14.2]) {
        patio.box(b, u, 2.1, .18, .18, roof-7.7, roof-1.89, iron);
      }
      // Exposed steel members follow the front of the existing patio canopy.
      box(b, 9, -3.9, 15.4, .2, grade+3.9, grade+4.16, iron);
      for (const u of [1.5, 5.25, 9, 12.75, 16.5]) {
        box(b, u, -3.9, .17, .21, grade+4.12, grade+4.4, iron);
      }
      hallBays(b, lamps, ring, roof);
    },
  };
}

export function krogFinishes(high: boolean, ground: (x: number, z: number) => number | null) {
  const market = marketFinish(high), underpass = tunnelFinish(high);
  const district = districtFinishes(high, ground), edge = edgeBeltlineFinishes(high, ground);
  return (building: VBuilding) => building.id === marketId ? market : building.id === tunnelId ? underpass : edge(building) ?? district(building.id);
}
