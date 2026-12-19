/** Ted Turner Drive NW. Inferred reconstruction on the modeled roof datum.
 * The D177 spur remains below this slab, including at its shared plan node. */
import type { P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import type { TransportRun as Run } from './transport-data';
import type { GroundYield } from './surface';

type Point = number[];
type Row = [Point, Point, Point, Point];
type Kit = {
  start: Row;
  northTurn: { runs: Run[]; walks: Run[] };
  cross: Run;
  drives: Run[];
  corners: Run[];
  at: (p: P2, h: number) => Point;
  top: (owners: Run[], a: Point, b: Point, c: Point, color: string) => void;
  edge: (a: Point, c: Point, inside: Point, guard: boolean, land?: boolean, start?: number, end?: number) => void;
  ground: (x: number, z: number) => number | null;
  yields: GroundYield[];
};

export function drawGarage({ start, northTurn, cross, drives, corners, at, top, edge, ground, yields }: Kit) {
  const mix = (a: Point, b: Point, t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const paint = (p: Point) => [p[0], p[1] + 0.025, p[2]];
  function quad(owners: Run[], a: Point, b: Point, c: Point, d: Point, color: string) {
    top(owners, a, b, c, color);
    top(owners, a, c, d, color);
  }
  // Widths are setbacks from the road axis. Extra shoulder at the garage
  // accommodates the mapped west path through both vehicle entrances.
  function station(x: number, z: number, h: number, slope: number, west: number, east: number): Row {
    const v = (d: number) => {
      const dx = d / Math.hypot(1, slope);
      return at([x + dx, z + dx * slope], h);
    };
    return [v(-west), v(-4.5), v(4.5), v(east)];
  }
  const roof = 321.278;
  const mouth = (x: number, z: number) => station(x, z, roof + 0.032, 0.285, 12.6, 8.4);
  const front = mouth(-209.3, -104.8),
    back = mouth(-207.96, -109.4);
  const second = mouth(-205.94, -116.16),
    last = mouth(-204.62, -120.76);
  const crossing = station(-200.79, -134.18, 321.4, 0.315, 10.8, 8.4);
  // Keep both upper contacts within a centimetre of the original tread
  // (321.866 High / 321.880 Low). The skew row passes through both pins.
  const spur = station(-180.75, -206.71, 321.873, -2.14 / 9.18, 11.1, 8.6);
  spur[0][1] -= (0.019 * (11.1 - 4.5)) / (Math.hypot(9.18, 2.14) - 4.5);
  const bend = station(-158.25, -286.91, 321.56, 0.33, 10.2, 9.5);
  const toe = station(-108.23, -335.82, 0, 1.26, 9, 9);
  for (const p of toe) p[1] = ground(p[0], p[2])! + 0.025;
  const rows = [
    start,
    station(-231.61, -52.36, 321.72, 0.635, 12.4, 9.2),
    station(-220.32, -72.83, 321.51, 0.49, 12.4, 9.5),
    station(-213.37, -92.18, 321.37, 0.31, 12.7, 8.5),
    front,
    back,
    second,
    last,
    crossing,
    spur,
    bend,
    station(-150.93, -301.02, 321.48, 0.78, 10.5, 9.4),
    station(-138.3, -312.93, 321.42, 1.3, 10, 9.2),
    toe,
  ];
  const divider = rows.indexOf(crossing),
    approach = rows.indexOf(bend);
  const [southWest, southEast, northWest, northEast, westTail, eastTail, mlk] = northTurn.walks;
  const [axis, landing] = northTurn.runs;
  for (let j = 1; j < rows.length; j++) {
    const a = rows[j - 1],
      b = rows[j];
    const drive = a === front ? drives[0] : a === second ? drives[1] : undefined;
    const owners = [axis];
    if (j === 1) owners.push(mlk, ...corners);
    if (a === crossing || b === crossing) owners.push(cross);
    if (drive) owners.push(drive);
    if (j >= rows.length - 2) owners.push(landing);
    quad(owners, a[1], a[2], b[2], b[1], PAL.asphalt);
    const line = (r: Row, d: number) => paint(mix(r[1], r[2], d));
    quad([], line(a, 0.49), line(a, 0.51), line(b, 0.51), line(b, 0.49), PAL.lineYellow);
    for (const west of [true, false]) {
      const k = west ? 0 : 3,
        l = west ? 1 : 2;
      const lane = [...owners];
      if (j <= divider + 1) lane.push(west ? southWest : southEast);
      if (j >= divider) lane.push(west ? northWest : northEast);
      if (j >= approach) lane.push(west ? westTail : eastTail);
      if (west && drive) {
        // Flush crossing. Carry the drive across the walk to the existing
        // parking surface, stopping at the interior node without moving
        // the hidden aisle or extending the building.
        quad(lane, a[k], a[l], b[l], b[k], PAL.asphalt);
        for (let i = 0; i < 4; i++) {
          const p = (r: Row, t: number) => paint(mix(r[k], r[l], t));
          const t = 0.08 + i * 0.1;
          quad([], p(a, t), p(a, t + 0.045), p(b, t + 0.045), p(b, t), PAL.lineWhite);
        }
        const path = drive === drives[0] ? drive.pts.slice(0, -2).reverse() : drive.pts.slice(2);
        let u = a[0],
          v = b[0];
        for (const [i, [x, z]] of path.entries()) {
          const [px, pz] = path[i - 1] ?? drive.pts[drive === drives[0] ? drive.pts.length - 2 : 1];
          const [nx, nz] = path[i + 1] ?? [x, z];
          const scale = 2.3 / Math.hypot(nx - px, nz - pz);
          const corner = (d: number) => at([x + d * (nz - pz) * scale, z - d * (nx - px) * scale], roof + 0.02);
          const p = corner(1),
            q = corner(-1);
          if (i === 0) {
            // Turn both cheek walls onto the parking deck, then taper
            // them to a wheel stop, clear of the marked path.
            const end = (a: Point, b: Point) => mix(a, b, 2.5 / Math.hypot(a[0] - b[0], a[2] - b[2]));
            edge(u, end(u, p), v, true, false, 0.85, 0.18);
            edge(v, end(v, q), u, true, false, 0.85, 0.18);
          }
          quad([drive], u, v, q, p, '#b3aea3');
          u = p;
          v = q;
        }
      } else {
        quad(lane, a[k], a[l], b[l], b[k], PAL.sidewalk);
        edge(a[k], b[k], a[l], true, j >= rows.length - 2, 0.85, b === toe ? 0 : 0.85);
      }
    }
    if (j === 1 || b === toe) {
      const ring = [a[0], a[3], b[3], b[0]];
      // Limit the MLK cut to the high bank beside the junction.
      if (j === 1) {
        ring[2] = mix(a[3], b[3], 0.12);
        ring[3] = mix(a[0], b[0], 0.12);
      }
      const floor = Math.min(...ring.map((p) => p[1])) - 0.03;
      yields.push({ ring: ring.map(([x, , z]) => [x, z]), floor: () => floor });
    }
  }
  // White bars across the through lanes on the D176 row.
  const before = rows[divider - 1];
  for (let i = 0; i < 10; i++) {
    const p = (r: Row, t: number) => mix(r[1], r[2], t);
    const mark = (t: number, s: number) => paint(mix(p(crossing, t), p(before, t), s));
    const t = 0.025 + i * 0.1;
    quad([], mark(t, 0), mark(t + 0.05, 0), mark(t + 0.05, 0.18), mark(t, 0.18), PAL.lineWhite);
  }
}
