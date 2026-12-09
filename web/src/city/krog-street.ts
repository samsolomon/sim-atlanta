import { Matrix4 } from 'three';
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';

const marketId = 'osm:relation:5413435';
const tunnelId = 'krog-street-tunnel';
const brick = surfaces.brick({ colour: 'deepRed' }).colour;
const concrete = surfaces.precast().colour;
const iron = '#414044';
const roofMetal = '#899091';

/** Local width across the front and depth into the building, both in metres. */
function frame(x: number, z: number, angle: number) {
  const matrix = new Matrix4().makeRotationY(angle).setPosition(x, 0, z);
  const plan = (u: number, v: number): P2 =>
    [x + u * Math.cos(angle) + v * Math.sin(angle), z - u * Math.sin(angle) + v * Math.cos(angle)];
  function box(b: Builder, u: number, v: number, w: number, d: number, lo: number, hi: number, colour: string) {
    b.box(w, hi - lo, d, u, (hi + lo) / 2, v, colour, matrix);
  }
  return { box, plan };
}

// The long straight roadway segment between the short flares in the OSM tunnel.
const length = Math.hypot(38.19, 110.69);
const tunnel = frame(2565.76, 51.79, Math.atan2(38.19, 110.69));
const width = 14.8;
const floor = -15.65;
const rectangle = (side: number, start: number, end: number) =>
  [tunnel.plan(-side, start), tunnel.plan(side, start), tunnel.plan(side, end), tunnel.plan(-side, end)];
export const krogCut = {
  ring: rectangle(width / 2, -13, length + 17),
  floor(x: number, z: number, original = floor) {
    const station = ((x - 2565.76) * 38.19 + (z - 51.79) * 110.69) / length;
    const blend = Math.min(1, Math.max(0, (-station - 5) / 8, (station - length - 9) / 8));
    return floor - .15 + blend * (original - floor + .15);
  },
};
export const krogTunnel: VBuilding = {
  id: tunnelId, h: 5.45, floorY: floor, hTier: 'inferred', floors: null, rings: [rectangle(width / 2, 0, length)],
};

function tunnelFinish(high: boolean): BuildingFinish {
  const box = tunnel.box;
  return {
    wall: concrete, roof: '#756e62', parapet: 0, replacesRoof: true,
    dressRoof() {},
    drawRing(b, _ring, _hole, _base, top, lamps, wash = b) {
      box(b, 0, length / 2, width, length, top - .8, top, '#756e62');
      box(b, 0, length / 2, width, length + 1, floor - .15, floor, '#555253');
      for (const side of [-1, 1]) {
        box(b, side * 7.2, length / 2, .4, length, floor, top - .8, concrete);
        box(b, side * 6.1, length / 2, 2.2, length, floor, floor + .23, concrete);
      }
      if (!high) return;
      const fields = ['#9a584d', '#63969b', '#be9752', '#8482a0', '#67926b', '#b97386'];
      for (let bay = 0; bay < 18; bay++) {
        const step = length / 18, v = (bay + .5) * step;
        for (const side of [-1, 1]) {
          box(b, side * 6.99, v, .05, step - .18, floor + .35, top - 1.05, fields[(bay + side + 1) % fields.length]);
          box(lamps, side * 5.85, v, .42, 1.05, top - .95, top - .79, '#ffe4b0');
          // Local spill on the sidewalk immediately under each ceiling fixture.
          box(wash, side * 5.97, v, 1.48, 3.18, floor + .229, floor + .242, '#958771');
        }
        // Flared capitals cast the scalloped silhouette seen from the road.
        for (const u of [-4.85, 0, 4.85]) {
          const at = bay * (length - .9) / 17 + .45;
          const colour = fields[(bay + Math.round(u) + 6) % fields.length];
          box(b, u, at, .86, 1.04, floor, floor + .45, concrete);
          box(b, u, at, .56, .69, floor + .45, top - 1.68, colour);
          for (const side of [-1, 1]) {
            const a = tunnel.plan(u + .28 * side, at - .35);
            const c = tunnel.plan(u + .28 * side, at + .35);
            const d = tunnel.plan(u + .28 * side, at + 1.15);
            const e = tunnel.plan(u + .28 * side, at - 1.15);
            const face = [[a[0], top - 1.68, a[1]], [c[0], top - 1.68, c[1]],
              [d[0], top - .8, d[1]], [e[0], top - .8, e[1]]];
            if (side > 0) face.reverse();
            b.quad(face[0], face[1], face[2], face[3], colour);
            const lower = [-.28, .28].map(x => tunnel.plan(u + x, at + side * .35));
            const upper = [-.28, .28].map(x => tunnel.plan(u + x, at + side * 1.15));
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
          box(b, (panel - 4) * 1.63, v, 1.6, .73, top - .92, top - .13, fields[panel % fields.length]);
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
      b.quad([a[0], lo, a[1]], [c[0], lo, c[1]], [c[0], hi, c[1]], [a[0], hi, a[1]], '#fff2cb');
    }
    u += (cols + 1) * size;
  }
}

function marketFinish(high: boolean): BuildingFinish {
  return {
    wall: brick, roof: roofMetal, parapet: .22, windowStyle: 8,
    dressRoof(b, _ring, roof, lamps) {
      const box = porch.box, grade = porchGrade;
      box(b, 9, -.575, 16.4, 8.15, grade - 1.7, grade, concrete);
      box(b, 9, -.5, 16, 8, grade + 4.4, grade + 4.75, iron);
      for (const u of [1.35, 16.65]) box(b, u, -4.1, .28, .28, grade, grade + 4.4, iron);
      // Two parallel monitors run down the market hall in the aerial.
      const hall = frame(2530.7, -361.1, -.083);
      for (const u of [10.3, 24.1]) {
        hall.box(b, u, 41.7, 7.6, 83.4, roof, roof + 1.15, '#657777');
        for (const side of [-1, 1]) {
          const a = hall.plan(u + side * 4.1, 0), c = hall.plan(u + side * 4.1, 83.4);
          const ridgeA = hall.plan(u, 0), ridgeC = hall.plan(u, 83.4);
          const slope = [[a[0], roof + 1.13, a[1]], [c[0], roof + 1.13, c[1]],
            [ridgeC[0], roof + 2.4, ridgeC[1]], [ridgeA[0], roof + 2.4, ridgeA[1]]];
          if (side > 0) slope.reverse();
          b.quad(slope[0], slope[1], slope[2], slope[3], side < 0 ? '#c3c3be' : '#b9b9b2');
        }
        for (const v of [0, 83.4]) {
          const a = hall.plan(u - 4.1, v), c = hall.plan(u + 4.1, v), ridge = hall.plan(u, v);
          const face = [[a[0], roof + 1.13, a[1]], [c[0], roof + 1.13, c[1]], [ridge[0], roof + 2.4, ridge[1]]];
          if (v === 0) face.reverse();
          b.tri(face[0], face[1], face[2], roofMetal);
        }
      }
      if (!high) return;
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
      box(b, 9, -4.39, 15.8, .16, grade + 4.52, grade + 6.49, iron);
      box(b, 4.85, -4.39, 5.1, .18, grade + 3.97, grade + 4.94, iron);
      sign(lamps, 'KROG STREET', 2.2, grade + 4.92, .32);
      sign(lamps, 'MARKET', 10.9, grade + 4.01, .19);
      for (const u of [3, 7, 11, 15]) {
        box(b, u, 3.2, 3.56, .22, grade + .05, grade + 3.82, iron);
        for (const dx of [-.86, .86]) box(lamps, u + dx, 3.04, 1.52, .12, grade + .29, grade + 3.45, '#a47d56');
        box(b, u, -2.8, .09, .09, grade + 3.76, grade + 4.4, iron);
        box(lamps, u, -2.8, .58, .58, grade + 3.62, grade + 3.8, '#ffda98');
        box(b, u, -.2, 1.9, .82, grade + .67, grade + .82, '#95694e');
        box(b, u, -.2, .22, .36, grade, grade + .67, iron);
      }
      for (const v of [11, 24, 55, 70]) {
        hall.box(b, 17.2, v, 3.3, 5.2, roof, roof + 1.15, '#727579');
        hall.box(b, 17.2, v, 2.6, 4.4, roof + 1.15, roof + 1.29, '#515559');
      }
      // Recessed industrial sashes along the long Krog Street elevation.
      const east = frame(2573.35, -362.31, Math.atan2(-8.45, 86.68));
      for (let bay = 0; bay < 10; bay++) {
        const v = 4.6 + bay * 8.45;
        east.box(b, .03, v, .16, 4.8, roof - 5.75, roof - 2.65, iron);
        for (const pane of [-1.52, 0, 1.52]) {
          east.box(lamps, .13, v + pane, .06, 1.38, roof - 5.54, roof - 2.89, '#917d68');
        }
        east.box(b, .14, v, .3, 5.0, roof - 5.9, roof - 5.68, concrete);
      }
    },
  };
}

export function krogFinishes(high: boolean) {
  const market = marketFinish(high), underpass = tunnelFinish(high);
  return (building: VBuilding) => building.id === marketId ? market : building.id === tunnelId ? underpass : undefined;
}
