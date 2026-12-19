import { keepGreen } from '../landscape/dormancy';
import { surfaces } from '../materials';
import type { Builder } from '../vignette/geom';
import type { BuildingFinish } from '../vignette/world';

// OSM maps the west stand as the stadium. The opposite bank and equipment are
// estimated from the aerial (see the build log). Keep them out of the building's
// far box, or the 25 m floodlights become a solid 25 m wall.
export const hendersonId = 'osm:relation:17610695';
const x0 = 1996, z0 = -2987;
const concrete = surfaces.concrete().colour, riser = surfaces.concrete({ colour: 'board' }).colour;
const rail = '#535761', cream = '#eee2c6', maroon = '#873d3e', pane = '#394656';
type Ground = (x: number, z: number) => number | null;

function stand(b: Builder, high: boolean, west: boolean, y: number) {
  const sign = west ? -1 : 1, front = west ? 1957 : 2035;
  const depth = west ? 27 : 17, height = west ? 10 : 7.5, rows = high ? 12 : 6;
  const x = (d: number) => front + sign * d;
  const back = x(depth);
  // One continuous folded tread and riser per row. Close both ends down to
  // the hillside without putting hidden boxes under the seats.
  for (let i = 0; i < rows; i++) {
    const a = x(i * depth / rows), c = x((i + 1) * depth / rows);
    const lo = i ? y + i * height / rows : y - 1.5, hi = y + (i + 1) * height / rows;
    const n = z0 - 39, s = z0 + 39;
    b.quad([a, lo, n], [a, hi, n], [a, hi, s], [a, lo, s], riser);
    b.quad([a, hi, n], [c, hi, n], [c, hi, s], [a, hi, s], concrete);
    for (const z of [n, s]) b.quad([a, y - 1.5, z], [c, y - 1.5, z], [c, hi, z], [a, hi, z], riser);
    if (high) {
      for (const offset of [-30, -10, 10, 30]) {
        const z = z0 + offset;
        b.quad([a, hi + .025, z - .8], [c, hi + .025, z - .8],
          [c, hi + .025, z + .8], [a, hi + .025, z + .8], '#e1d5b7');
        if (i === 5) b.box(2, 1.9, 2.6, a, hi + .25, z, '#49474a');
      }
    }
  }
  const top = y + height;
  b.quad([back, y - 1.5, z0 - 39], [back, top, z0 - 39],
    [back, top, z0 + 39], [back, y - 1.5, z0 + 39], riser);
  b.box(.24, .9, 78, back, top + .45, z0, concrete);
  if (high) {
    for (let z = -36; z <= 36; z += 9) b.box(.7, height, .6, back, top - height / 2, z0 + z, concrete);
    b.box(.2, .18, 78, front, y + 1.55, z0, rail);
    for (let z = -39; z <= 39; z += 6) b.box(.15, 1.65, .15, front, y + .75, z0 + z, rail);
  }
  if (!west) return;
  // Press box, ribbon windows and projecting cap.
  const cx = back + 2.3;
  b.box(4.6, 3.2, 16, cx, top + 1.6, z0, maroon);
  b.box(5.6, .38, 17, cx, top + 3.3, z0, cream);
  b.box(.12, 1.6, 15, cx + 2.31, top + 1.85, z0, pane);
  if (high) for (let z = -7; z <= 7; z += 2) b.box(.2, 1.8, .15, cx + 2.36, top + 1.85, z0 + z, cream);
}

export function hendersonFinish(high: boolean, ground: Ground): BuildingFinish {
  return {
    wall: concrete, roof: concrete, replacesRoof: true, parapet: 0,
    dressRoof() {}, // No generic vents on the bleachers.
    drawRing(b, _ring, hole, foot) {
      if (!hole) stand(b, high, true, ground(1957, z0) ?? foot);
    },
  };
}

/** Share the board's opaque structure batch. No scheduled game or emissive lamps. */
export function drawHendersonEquipment(b: Builder, ground: Ground, high: boolean) {
  const y = ground(x0, z0);
  if (y === null) return;
  stand(b, high, false, ground(2035, z0) ?? y);
  for (const side of [-1, 1]) {
    const x = side < 0 ? 1928 : 2054;
    for (const z of [z0 - 36, z0, z0 + 36]) {
      const floor = ground(x, z) ?? y, top = floor + 25;
      b.box(.72, 26, .72, x, floor + 12, z, '#97989a');
      b.box(1, 2.4, 5.6, x, top, z, rail);
      const face = x - side * .52;
      for (const dz of high ? [-2, -1, 0, 1, 2] : [0]) {
        for (const dy of high ? [-.52, .52] : [0]) {
          const w = high ? .4 : 2.5, h = high ? .4 : .85;
          b.quad([face, top + dy - h, z + dz - w], [face, top + dy + h, z + dz - w],
            [face, top + dy + h, z + dz + w], [face, top + dy - h, z + dz + w], cream);
        }
      }
    }
    // End-zone goalposts and perimeter fence.
    const z = z0 + side * 55;
    b.box(.28, 3.3, .28, x0, y + 1.45, z, '#eac557');
    b.box(7.2, .24, .24, x0, y + 3, z, '#eac557');
    for (const dx of [-3.5, 3.5]) b.box(.22, 5, .22, x0 + dx, y + 5.5, z, '#eac557');
    const fence = z0 + side * 82;
    b.box(42, .18, .18, x0, y + 1.35, fence, rail);
    for (let dx = -21; dx <= 21; dx += high ? 6 : 14) {
      const base = ground(x0 + dx, fence) ?? y;
      b.box(.18, y + 1.6 - base, .18, x0 + dx, (base + y + 1.2) / 2, fence, rail);
    }
  }
}

/** Paint directly into the existing board map, including the winter turf mask. */
export function paintHenderson(ctx: CanvasRenderingContext2D, high: boolean) {
  ctx.save();
  ctx.translate(x0, z0);
  ctx.beginPath();
  ctx.roundRect(-38, -80, 76, 160, 38);
  ctx.fillStyle = '#b85d49';
  ctx.fill();
  ctx.strokeStyle = '#e9b49a';
  ctx.lineWidth = high ? .24 : .48;
  for (let i = 1; i <= 6; i += high ? 1 : 3) {
    const r = 38 - i * 1.2;
    ctx.beginPath();
    ctx.roundRect(-r, -42 - r, r * 2, 84 + r * 2, r);
    ctx.stroke();
  }
  ctx.fillStyle = '#508152';
  ctx.beginPath();
  ctx.roundRect(-30, -58, 60, 116, 6);
  ctx.fill();
  for (let i = -5; i < 5; i += 2) {
    ctx.fillStyle = '#588959';
    ctx.fillRect(-24.4, i * 9.144, 48.8, 9.144);
  }
  ctx.strokeStyle = '#f2efda';
  ctx.lineWidth = high ? .45 : .8;
  ctx.strokeRect(-24.4, -54.864, 48.8, 109.728);
  ctx.beginPath();
  for (let i = -10; i <= 10; i += high ? 1 : 2) {
    ctx.moveTo(-24.4, i * 4.572);
    ctx.lineTo(24.4, i * 4.572);
  }
  ctx.stroke();
  if (high) {
    // Short hash marks inside the two sidelines. At Low these would blend
    // into a continuous streak on the 0.724 texel/m ground map.
    ctx.fillStyle = '#edead7';
    for (let yard = -49; yard < 50; yard++) {
      if (yard % 5 === 0) continue;
      for (const x of [-8.1, 8.1]) ctx.fillRect(x - .5, yard * .9144 - .16, 1, .32);
    }
  }
  ctx.beginPath();
  ctx.roundRect(-30, -58, 60, 116, 6);
  keepGreen(ctx);
  ctx.restore();
}
