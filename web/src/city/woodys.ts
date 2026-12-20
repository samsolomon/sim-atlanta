import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish } from '../vignette/world';
import { lettering, type Ground } from './inman-kit';

/** 981 Monroe Drive. Local x runs uphill toward Virginia, z along Monroe
 * toward the parking apron. The two wings follow OSM way 231289742. */
export const woodysId = 'osm:way:231289742';
const angle = Math.atan2(1.59, 5.8), c = Math.cos(angle), s = Math.sin(angle);
const at = (x: number, z: number): P2 => [2115 + c * x - s * z, -3009 + s * x + c * z];
const cream = surfaces.stucco().colour, roof = surfaces.asphaltRoof({ colour: 'weathered' }).colour;
const concrete = surfaces.concrete().colour, red = '#a03a31', timber = '#83563a', dark = '#4b372e';

export function woodysFinish(high: boolean, ground: Ground): BuildingFinish {
  return {
    wall: cream, roof, replacesRoof: true, parapet: 0,
    dressRoof() {}, // The kitchen exhaust is part of the model.
    drawRing(body, _ring, hole, foot, _top, lamps) {
      if (hole) return;
      // The kitchen backs into a rise of roughly two metres. Level the porch
      // at the entrance and run the walls down past the lower Monroe side.
      const floor = (ground(...at(1, 6)) ?? foot) + .18;
      const p = (x: number, y: number, z: number) => {
        const [east, south] = at(x, z);
        return [east, floor + y, south];
      };
      function face(x: number, z: number, x1: number, z1: number, lo: number, hi: number, color: string, b: Builder = body) {
        b.quad(p(x, lo, z), p(x1, lo, z1), p(x1, hi, z1), p(x, hi, z), color);
      }
      function block(x: number, z: number, x1: number, z1: number, lo: number, hi: number, color: string, top = color) {
        face(x, z, x1, z, lo, hi, color);
        face(x1, z, x1, z1, lo, hi, color);
        face(x1, z1, x, z1, lo, hi, color);
        face(x, z1, x, z, lo, hi, color);
        body.quad(p(x, hi, z), p(x, hi, z1), p(x1, hi, z1), p(x1, hi, z), top);
      }

      // Offset kitchen, red dining room, cream coping and a deep timber veranda.
      block(.95, -3.3, 6.9, 3.8, -1, 3.3, cream);
      block(.95, -3.55, 7.15, 4.05, 3.3, 3.52, dark, roof);
      block(-5, -5.4, 1, 6.25, -1.1, 0, concrete);
      block(-3, -5.4, 1, 4.1, 0, 3.82, red);
      block(-3.28, -5.7, 1.28, 4.4, 3.82, 4.08, cream, roof);
      face(-3, 4.12, 1, 4.12, 3.25, 3.41, cream);
      face(-3.02, -5.4, -3.02, 4.1, 3.25, 3.41, cream);

      // Two sloping sheets share a mitred corner. Keep the front entry open.
      body.quad(p(-5.3, 2.53, -5.5), p(-5.3, 2.53, 6.55), p(-2.98, 3, 4.08), p(-2.98, 3, -5.5), dark);
      body.quad(p(-5.3, 2.53, 6.55), p(1.2, 2.53, 6.55), p(1.2, 3, 4.08), p(-2.98, 3, 4.08), dark);
      face(-5.3, -5.5, -5.3, 6.55, 2.36, 2.53, timber);
      face(-5.3, 6.55, 1.2, 6.55, 2.36, 2.53, timber);
      for (const [x, z] of [[-4.87, -5.2], [-4.87, .4], [-4.87, 6.1], [-.75, 6.1], [.9, 6.1]]) {
        block(x - .1, z - .1, x + .1, z + .1, 0, 2.61, timber);
      }
      face(-4.88, -5.2, -4.88, 6.1, .88, 1.04, timber);
      face(-4.88, 6.1, -.75, 6.1, .88, 1.04, timber);
      face(-2.78, 4.13, -.78, 4.13, .86, 2.21, '#ab805b', lamps);
      face(-.55, 4.13, .68, 4.13, 0, 2.25, dark);
      face(-.43, 4.16, .56, 4.16, .67, 2.13, '#98745b', lamps);
      for (const z of [-4.9, -2, .9]) face(-3.04, z, -3.04, z + 2.55, .85, 2.22, '#997455', lamps);

      // Freestanding painted board above the retaining edge, plain name only.
      for (const x of [1.85, 5.05]) face(x, 5, x + .16, 5, -.5, 3.37, dark);
      block(1.6, 4.96, 5.45, 5.14, 1.48, 3.52, dark);
      face(1.71, 5.16, 5.34, 5.16, 1.59, 3.41, '#efb478');
      if (!high) return;
      // The three-column block alphabet closes the W into an H at this scale.
      const ink = '#852c29';
      const w = [[1.79, 3.08], [1.9, 2.465], [2.02, 2.84], [2.14, 2.465], [2.25, 3.08]];
      for (let i = 1; i < w.length; i++) {
        const [x, y] = w[i - 1], [u, v] = w[i];
        body.quad(p(x, y, 5.185), p(x + .09, y, 5.185), p(u + .09, v, 5.185), p(u, v, 5.185), ink);
      }
      lettering("OODY'S", .12, false, (a, b, lo, hi) =>
        face(2.43 + a, 5.185, 2.43 + b, 5.185, 3.08 + lo, 3.08 + hi, ink));
      face(2.18, 5.185, 4.87, 5.185, 2.13, 2.22, cream);
      face(2.61, 5.185, 4.44, 5.185, 1.92, 2, red);

      // Raised seams follow the slope of the porch roof.
      for (let x = -2.75; x < 1.1; x += .58) {
        body.quad(p(x, 2.55, 6.55), p(x + .06, 2.55, 6.55), p(x + .06, 3.02, 4.08), p(x, 3.02, 4.08), timber);
      }
      for (let z = -5.3; z < 4; z += .58) {
        body.quad(p(-5.3, 2.55, z), p(-5.3, 2.55, z + .06), p(-2.98, 3.02, z + .06), p(-2.98, 3.02, z), timber);
      }

      // Railing pickets, mullions and booth backs under the lean-to.
      for (let z = -5; z < 6; z += .31) face(-4.88, z, -4.88, z + .105, .08, .88, timber);
      for (let x = -4.7; x < -.9; x += .31) face(x, 6.1, x + .105, 6.1, .08, .88, timber);
      for (const z of [-3.65, -.75, 2.15]) {
        face(-3.07, z, -3.07, z + .08, .83, 2.23, cream);
        block(-4.47, z - .68, -3.2, z - .52, 0, 1.08, red);
        block(-4.45, z, -3.22, z + .65, .73, .82, timber);
        face(-3.9, z + .3, -3.78, z + .3, 0, .73, dark);
      }
      // Picnic table between the porch and Monroe.
      const patio = (ground(...at(-7, 2)) ?? foot) - floor;
      block(-7.43, 1, -6.57, 3.1, patio + .71, patio + .82, timber);
      for (const x of [-7.87, -6.13]) block(x - .16, 1, x + .16, 3.1, patio + .36, patio + .45, timber);
      for (const z of [1.3, 2.8]) {
        face(-7.92, z, -6.08, z, patio + .25, patio + .36, dark);
        for (const side of [-1, 1]) {
          const x = -7 + side * .62;
          body.quad(p(x, patio - .25, z), p(x + .1, patio - .25, z), p(-6.95 + side * .18, patio + .71, z), p(-7.05 + side * .18, patio + .71, z), dark);
        }
      }
      block(4.1, -1.7, 5.35, -.45, 3.52, 4.2, '#8e9091');
      block(3.94, -1.86, 5.51, -.29, 4.2, 4.39, '#44484c');
      face(6.93, .9, 6.93, 2.08, .45, 2.69, '#867967');
      block(1.38, 5.38, 6.8, 5.8, -.65, 1.2, surfaces.graniteAshlar().colour, concrete);
    },
  };
}

/** Pave just the forecourt and the strip alongside the porch on the existing ground map. */
export function paintWoodys(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(2115, -3009);
  ctx.rotate(angle);
  ctx.fillStyle = '#898482';
  ctx.beginPath();
  ctx.moveTo(-8.8, -6);
  for (const [x, z] of [[6.9, -4], [7, 7], [2, 13], [-8.8, 15], [-16, 15], [-16, 9], [-8.8, 9]]) ctx.lineTo(x, z);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d4cebb';
  for (const x of [-6, -3, 0]) ctx.fillRect(x, 7.4, .28, 4.9);
  ctx.restore();
}
