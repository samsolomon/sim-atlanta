import { surfaces } from '../materials';
import type { BuildingFinish, VBuilding } from '../vignette/world';

const blush = surfaces.stucco({ colour: 'blush' }).colour;
const trim = '#dfd6bf',
  frame = '#739391',
  pane = '#426367';

/** Local u runs toward the Great Lawn, v along the entrance. Measured off
 * way 185621177. See docs/landmarks/atlanta-botanical-garden.md. */
export function gardenFinish(high: boolean) {
  const finish: BuildingFinish = {
    wall: blush,
    roof: '#928e82',
    fallbackHeight: 7,
    snowFrom: roof => roof, // The gables and lantern share the wall pass.
    parapet: 0,
    dressRoof() {},
    drawRing(body, ring, hole, foot, top, lights) {
      if (hole) return;
      const p = (u: number, v: number, h: number) => [
        1534 + 0.835 * u + 0.55 * v,
        top + h,
        -3894 - 0.55 * u + 0.835 * v,
      ];
      // Keep the mapped plinth and the generic triangulated lid under the ranges.
      ring.forEach(([x, z], i) => {
        const [a, b] = ring[(i + 1) % ring.length];
        const pt = (t: number, y: number) => [x + t * (a - x), y, z + t * (b - z)];
        const n = Math.max(1, Math.round(Math.hypot(a - x, b - z) / (high ? 3 : 5.5)));
        body.quad(pt(0, foot - 2), pt(1, foot - 2), pt(1, top - 4), pt(0, top - 4), blush);
        for (let j = 0; j < n; j++) {
          const l = j / n,
            r = (j + 0.89) / n,
            end = (j + 1) / n;
          // The short curved bays on the lawn side frame the two entrance doors.
          const doorway = x > 1555 && x < 1559 && z > -3906 && z < -3900;
          const bay = doorway || (j % 5 === 2 && n > 3) ? lights : body;
          bay.quad(pt(l, top - 4), pt(r, top - 4), pt(r, top - 0.45), pt(l, top - 0.45), pane);
          body.quad(pt(r, top - 4), pt(end, top - 4), pt(end, top - 0.45), pt(r, top - 0.45), blush);
        }
        body.quad(pt(0, top - 0.45), pt(1, top - 0.45), pt(1, top), pt(0, top), trim);
      });

      // Parallel gables. The framing is part of the glass plane so it casts no ink silhouette.
      function range(u: number, v: number, length: number, width: number, count: number, base = 0) {
        const span = width / count;
        for (let i = 0; i < count; i++) {
          const vertex = (x: number, t: number) =>
            p(u + x, v + (i + t) * span, base + Math.min(t, 1 - t) * span * 0.66);
          for (const x of [0, length]) body.tri(vertex(x, 0), vertex(x, 0.5), vertex(x, 1), pane);
          for (const side of [0, 0.5]) {
            const bays = high ? Math.ceil(length / 3) : 1;
            for (let j = 0; j < bays; j++) {
              const a = (j * length) / bays,
                b = ((j + 1) * length) / bays,
                c = b - 0.26;
              const strip = (x: number, y: number, s: number, t: number, col: string) =>
                body.quad(vertex(x, s), vertex(y, s), vertex(y, t), vertex(x, t), col);
              strip(a, c, side, side + 0.46, side ? '#719896' : '#94b7ba');
              strip(c, b, side, side + 0.46, trim);
              strip(a, b, side + 0.46, side + 0.5, frame);
            }
          }
        }
      }
      range(-4, 16, 23, 4, 1);
      range(5, 20, 14, 5, 1);
      range(6, -45, 59, 19, 3);
      range(-70, -30, 41, 16, 2);
      range(-65, -8, 25, 16, 2);
      range(-38, -59, 27, 12, 2);
      range(-42, -51, 31, 16, 2);

      // Tropical rotunda. Segmented clerestory and radial roof with a raised lantern.
      const n = high ? 40 : 24;
      const polar = (i: number, r: number, h: number) =>
        p(1 + r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n), h);
      for (let i = 0; i < n; i++) {
        const band = (r: number, h: number, s: number, k: number, col: string, a = i, b = i + 1) =>
          body.quad(polar(a, r, h), polar(b, r, h), polar(b, s, k), polar(a, s, k), col);
        band(18, 0, 18, 5, blush);
        band(18, 5, 18, 6, trim);
        band(18, 6, 18, 10, pane, i, i + 0.9);
        band(18, 6, 18, 10, trim, i + 0.9, i + 1);
        band(18, 10, 18, 10.65, blush);
        band(18, 10.65, 7, 12.3, i % 2 ? '#82a8ae' : '#759ba0');
        band(7, 12.3, 7, 13.7, pane);
        body.tri(polar(i, 7, 13.7), polar(i + 1, 7, 13.7), p(1, 0, 15), frame);
      }

      // Lawn-facing pavilion, fanlight over a bank of glazed doors.
      for (const sign of [-1, 1]) {
        const v = sign * 9;
        body.quad(p(15, v, 0), p(24, v, 0), p(24, v, 6), p(15, v, 6), blush);
        body.quad(p(24, v, 0), p(24, sign * 4, 0), p(24, sign * 4, 6), p(24, v, 6), blush);
        body.quad(p(24.04, sign * 5, 1), p(24.04, sign * 8, 1), p(24.04, sign * 8, 4), p(24.04, sign * 5, 4), pane);
      }
      body.quad(p(15, -9, 6), p(24, -9, 6), p(24, 9, 6), p(15, 9, 6), frame);
      for (let i = 0; i < 16; i++) {
        const v = i * 0.5 - 4;
        const arch = (x: number) => p(24, x, 1.5 + Math.sqrt(16 - x * x));
        body.quad(p(24, v, 0), p(24, v + 0.5, 0), arch(v + 0.5), arch(v), pane);
        body.quad(arch(v), arch(v + 0.5), p(24, v + 0.5, 6), p(24, v, 6), blush);
        if (i % 2 === 0) {
          const h = 1.5 + Math.sqrt(16 - v * v);
          body.quad(p(24.05, v, 0), p(24.05, v + 0.13, 0), p(24.05, v + 0.13, h), p(24.05, v, h), trim);
        }
      }
      // A narrow transom catches the interior light above the doors.
      lights.quad(p(24.1, -3.9, 0.15), p(24.1, 3.9, 0.15), p(24.1, 3.9, 0.55), p(24.1, -3.9, 0.55), pane);
      body.quad(p(24.08, -4, 1.45), p(24.08, 4, 1.45), p(24.08, 4, 1.62), p(24.08, -4, 1.62), trim);
    },
  };
  return (b: VBuilding) => (b.id === 'osm:way:185621177' ? finish : undefined);
}
