import type { BusRun } from '../buses';
import { drawLindbergh, type Face } from './lindbergh';
import { drawCrossings } from './north-crossings';
import { PAL } from '../../vignette/world';

// Existing at-grade strip paint, Overture 2026-11-18.0.
// The five GTFS berths A, C, D, E and F sit on the two sides of the north loop.
export const lindberghBusRoads: BusRun[] = [
  // Bus-only north loop, 219fd6ed-7b5b-41fd-9886-344a526817f5.
  { kind: 'ground', cls: 'service', name: 'Lindbergh Center bus loop', transitOnly: true, berths: true, direction: 1, singleLane: true, pts: [
    [1995.1, -7770.97], [1994.81, -7759.66], [1994.41, -7739.66], [1992.11, -7714.08],
    [1990.44, -7690.1], [1993.17, -7683.16], [1998.38, -7678.45], [2014.75, -7676.96],
    [2021.19, -7678.45], [2026.4, -7684.15], [2032.79, -7715.64], [2036.74, -7735.16],
    [2040.34, -7752.91], [2042.27, -7762.45],
  ] },
  // Morosgo Drive at the loop's two street connections.
  { kind: 'ground', cls: 'residential', name: 'Morosgo Drive Northeast', pts: [
    [1891.04, -7779.15], [1896.99, -7778.69], [1900.85, -7778.38], [1973.3, -7772.69],
    [1985.67, -7771.71], [1995.1, -7770.97], [2008.01, -7769.68], [2028.47, -7763.86], [2037.5, -7762.94],
    [2042.27, -7762.45], [2048, -7761.88], [2067.54, -7759.95],
    [2074.56, -7758.67], [2084, -7757.5], [2090, -7756.4],
    // Continue along the centre of the baked Morosgo paint to Piedmont.
    [2117, -7753.5], [2147, -7750.5], [2184, -7748], [2210, -7747.5],
    [2230, -7749.5], [2241, -7748.5],
  ] },
  // Internal service connector. Published bus trips take the outside loop.
  { kind: 'ground', cls: 'service', name: 'Lindbergh internal connector', transitOnly: true, singleLane: true, liveOnly: true, direction: 1, pts: [
    [2036.74, -7735.16], [2029.63, -7744.11], [2024.67, -7747.58], [2009.3, -7749.81],
    [2001.85, -7746.09], [1994.41, -7739.66],
  ] },
  // The painted eastbound carriageway is absent from the HPMS traffic archive.
  // One continuous run and lane offset keep interpolation across the source ways.
  { kind: 'ground', cls: 'secondary', name: 'Sidney Marcus Boulevard Northeast', direction: 1, pts: [
    // 23a7dbc4-aa0d-46f3-9015-88a41a4eedc7, from Piedmont Road.
    [2264.68, -7996.62], [2277.46, -7994.59], [2300.94, -7990.88],
    [2390.45, -7989.76], [2399.71, -7989.77], [2534.29, -7989.96],
    [2628.17, -7987.95], [2665.56, -7984.94], [2668.12, -7984.8],
    [2680.13, -7984.14], [2695.73, -7983], [2727.88, -7980.92],
    [2746.16, -7977.89], [2753.87, -7976.16], [2764.5, -7973.78],
    [2782.88, -7968.36], [2849.31, -7945.91], [2867.36, -7939.81], [2874.99, -7937.23],
    // bfaf5f85-7fcf-4c22-9909-b4c821841823.
    [2960.87, -7908.97],
    // 7c14fa37-19e9-484d-9592-6922e6d06c3f.
    [2992.95, -7899.01], [3053.24, -7878.14], [3196.95, -7829.48], [3226.55, -7818.67],
    // 67ef5ba9-0c6d-4a54-9018-ebf6c35b9031, to the east-end link.
    [3245.43, -7811.78], [3253.27, -7809.04], [3268.32, -7803.47],
  ] },
];

type Point = [number, number, number];
type Tread = [Point, Point, Point, Point];

// Heights in City metres. The east loop follows the station apron and the
// north portal roof. Approaches grade back to the surrounding road surface.
const [loop, street] = lindberghBusRoads;
// Carry the paved north turn up from the painted west leg before it
// reaches the raised apron. The earlier edge began about 1.4 m above
// the road, leaving the rear axle below the apron as the bus turned.
const eastLoop = [loop.pts[6], loop.pts[8], loop.pts[9], loop.pts[12], loop.pts[13]];
const loopGrades: Grade[] = [[-59.41, -59.28], -57.80, -57.65, -57.52, -57.53];
// Follow both mapped bends. The approach edges follow the local crossfall
// so the terrain meets the full end of the strip instead of slicing into it.
const morosgo: BusRun['pts'] = [street.pts[6], street.pts[7], street.pts[8], street.pts[10], [2092, -7756.03]];
const morosgoGrades: Grade[] = [[-58.43, -58.28], [-57.83, -57.83], -57.55, -57.52, [-57.52, -57.51]];

type Grade = number | [number, number];

function roadTread(points: BusRun['pts'], grades: Grade[], widths: number[]): Tread[] {
  const edges = points.map(([x, z], i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = widths[i] * (b[1] - a[1]) / length, dz = widths[i] * (a[0] - b[0]) / length;
    const grade = grades[i];
    const [left, right] = typeof grade === 'number' ? [grade, grade] : grade;
    return [[x + dx, left, z + dz], [x - dx, right, z - dz]] as [Point, Point];
  });
  return edges.slice(1).map(([c, d], i) => [edges[i][0], c, d, edges[i][1]]);
}

const treads = [
  ...roadTread(eastLoop, loopGrades, [3, 4, 3.5, 3.5, 3.5]),
  ...roadTread(morosgo, morosgoGrades, [3.2, 3.8, 5, 5, 3.2]),
];

const stationPavement: Tread[] = [];
const rememberPaving: Face = (a, b, c, d) => stationPavement.push([a as Point, b as Point, c as Point, d as Point]);
drawLindbergh(() => {}, rememberPaving);
drawCrossings(() => {}, rememberPaving);
const surfaces = [...treads, ...stationPavement];

function heightInTriangle(x: number, z: number, a: Point, b: Point, c: Point) {
  const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2];
  const area = bx * cz - bz * cx;
  const px = x - a[0], pz = z - a[2];
  const u = (px * cz - pz * cx) / area, v = (bx * pz - bz * px) / area;
  return u >= 0 && v >= 0 && u + v <= 1 ? a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v : null;
}

/** Wheels and headlight pools sample the same triangles the station draws. */
export function lindberghRoadHeight(x: number, z: number) {
  if (x < 1965 || x > 2093 || z < -7785 || z > -7670) return null;
  let highest: number | null = null;
  for (const [a, b, c, d] of surfaces) {
    const y = heightInTriangle(x, z, a, b, c) ?? heightInTriangle(x, z, a, c, d);
    if (y !== null && (highest === null || y > highest)) highest = y;
  }
  return highest;
}

export function drawLindberghBusTread(quad: Face) {
  for (const [a, b, c, d] of treads) quad(a, b, c, d, PAL.asphalt);
}
