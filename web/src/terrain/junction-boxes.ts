import type { P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { alongOn, ribbons, sectionAt } from './connector-corridor';
import { roadWidth, type TerrainCity } from './transport-data';

/**
 * Junction boxes (road kit; Sam's F2): where two at-grade carriageways cross, the overlap is one
 * surface. No lane line, centreline or dash of either road runs through it: the box is painted
 * as plain pavement after every line, and only tagged crossings are drawn on top.
 *
 * The rule is general; it is switched on at the listed junctions only. The City-wide pass is sized
 * in docs/intersections-sizing.md and turns it on for every street junction.
 */
export const JUNCTIONS: P2[] = [
  // F2: Andrew Young International Boulevard crosses the at-grade Connector ramp to Freedom Parkway.
  [1171.5, -714.2],
  // Row 1 (south of I-20): at-grade ramps ending on a street, whose Connector paint ran across it.
  [1134.5, 1126.4], // Hill Street Southeast, north of its bridge
  [1135.2, 1233.5], // Hill Street Southeast at Glenwood Avenue
  [353.6, 1199], // Capitol Avenue at Pollard Boulevard
  // South band, today's board: the ramp (949953909) ending on Hill Street Southeast, north of the seam.
  [1134.98, 1088.49],
];

type Carriageway = { dir: P2; half: number };

/** The crossing carriageways at a junction point: streets by their drawn width, Connector
 * ribbons by their section there. */
function carriagewaysAt(city: TerrainCity, at: P2): Carriageway[] {
  const out: Carriageway[] = [];
  const unit = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (const r of city.roads) {
    if (r.bridge || r.tunnel || r.pts.length < 2 || r.cls === 'motorway') continue;
    for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1], r.pts[i]];
      const t = Math.max(0, Math.min(1, ((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1)));
      if (Math.hypot(a[0] + (b[0] - a[0]) * t - at[0], a[1] + (b[1] - a[1]) * t - at[1]) < 1) { out.push({ dir: unit(a, b), half: roadWidth(r) / 2 }); break; }
    }
  }
  for (const r of ribbons) {
    if (r.kind !== 'ground') continue;
    const near = alongOn(r, at);
    if (near.distance > 6) continue;
    const row = sectionAt(r, near.s), p = r.line.at(near.s);
    out.push({ dir: [p.dx, p.dz], half: Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]) / 2 + 0.8 });
  }
  return out;
}

/** The overlap of two crossing carriageways: a parallelogram on their centrelines' crossing. */
export function junctionBox(at: P2, a: Carriageway, b: Carriageway): P2[] | null {
  const sin = Math.abs(a.dir[0] * b.dir[1] - a.dir[1] * b.dir[0]);
  if (sin < 0.2) return null;
  const ea = b.half / sin + 0.5, eb = a.half / sin + 0.5;
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, t]) =>
    [at[0] + a.dir[0] * ea * s + b.dir[0] * eb * t, at[1] + a.dir[1] * ea * s + b.dir[1] * eb * t] as P2);
}

/** Paint every junction box on this board as plain pavement (after all lines, before crossings). */
export function paintJunctionBoxes(ctx: CanvasRenderingContext2D, city: TerrainCity, junctions: P2[] = JUNCTIONS) {
  const b = city.bounds;
  for (const at of junctions) {
    if (at[0] < b.minX - 30 || at[0] > b.maxX + 30 || at[1] < b.minZ - 30 || at[1] > b.maxZ + 30) continue;
    const ways = carriagewaysAt(city, at);
    for (let i = 0; i < ways.length; i++) for (let j = i + 1; j < ways.length; j++) {
      const box = junctionBox(at, ways[i], ways[j]);
      if (!box) continue;
      ctx.beginPath();
      ctx.moveTo(...box[0]);
      for (const p of box.slice(1)) ctx.lineTo(...p);
      ctx.closePath();
      ctx.fillStyle = PAL.asphalt;
      ctx.fill();
    }
  }
}
