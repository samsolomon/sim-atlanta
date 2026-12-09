import type { TerrainCity } from '../terrain/transport-data';
import { Line, type Builder, type P2 } from '../vignette/geom';

/** Complete ordered OSM way 182396488 in City metres, including its closing vertex. */
export const smallDogParkRing: P2[] = [
  [1891.12, -3869.30], [1876.91, -3855.60], [1837.57, -3850.52], [1814.59, -3816.98],
  [1818.90, -3813.30], [1826.14, -3810.13], [1833.63, -3809.75], [1841.63, -3811.14],
  [1847.46, -3814.07], [1852.42, -3820.79], [1855.21, -3827.26], [1859.14, -3833.23],
  [1867.77, -3839.82], [1876.66, -3844.77], [1885.54, -3848.06], [1893.67, -3849.46],
  [1901.41, -3851.74], [1906.48, -3855.93], [1908.39, -3862.66], [1891.12, -3869.30],
];

const height = 1.25;
const postWidth = .13;
const railWidth = .11;
const fenceColour = '#454742';

/** This whole polygon clears the reserved strip on both the OSM and published Beltline axes. */
export function paintSmallDogPark(ctx: CanvasRenderingContext2D, { bounds }: Pick<TerrainCity, 'bounds'>) {
  if (bounds.minX !== 1800 || bounds.minZ !== -4100) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...smallDogParkRing[0]);
  for (let i = 1; i < smallDogParkRing.length; i++) ctx.lineTo(...smallDogParkRing[i]);
  ctx.closePath();
  ctx.fillStyle = '#ad9066';
  ctx.fill();
  ctx.restore();
}

/** High fence relief in S4's existing structural mesh. The break leaves the path approach clear. */
export function drawSmallDogParkFence(mesh: Builder, ground: (x: number, z: number) => number | null) {
  // Way 182302110 crosses two successive edges at (1904.05, -3853.92) and (1907.09, -3858.07).
  // Keep that corner clear. The overview and ground photo do not resolve the individual gate leaves.
  const start: P2 = [1907.30, -3858.82];
  const end: P2 = [1903.47, -3853.44];
  const run = [start, ...smallDogParkRing.slice(18, -1), ...smallDogParkRing.slice(0, 17), end];
  for (let edge = 1; edge < run.length; edge++) {
    const line = new Line([run[edge - 1], run[edge]]);
    const sections = Math.ceil(line.length / 3.2);
    const axis = line.at(0);
    const nx = axis.nx * railWidth / 2, nz = axis.nz * railWidth / 2;
    let previous: number[][] | undefined;
    for (let station = 0; station <= sections; station++) {
      const { x, z } = line.at(line.length * station / sections);
      const base = ground(x, z);
      if (base === null) { previous = undefined; continue; }
      const top = base + height;
      if (station < sections || edge === run.length - 1) {
        mesh.box(postWidth, height, postWidth, x, base + height / 2, z, fenceColour);
      }
      const section = [
        [x + nx, top, z + nz], [x - nx, top, z - nz],
        [x - nx, top - railWidth, z - nz], [x + nx, top - railWidth, z + nz],
      ];
      if (previous) {
        mesh.quad(previous[0], previous[1], section[1], section[0], fenceColour);
        mesh.quad(previous[1], previous[2], section[2], section[1], fenceColour);
        mesh.quad(previous[3], previous[0], section[0], section[3], fenceColour);
      }
      previous = section;
    }
  }
}
