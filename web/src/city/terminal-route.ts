import { Plane, Vector3 } from 'three';
import { Line, type P2 } from '../vignette/geom';
import type { RouteInterval } from './route-interval';
import king from './fixtures/king-rail.json';
import yard from './fixtures/hulsey-rail.json';
import rows from './fixtures/midtown-rail.json';

type Row = 'king' | 'east-s10' | 'east-s9' | 'north-band' | 'midtown-south';
type Run = { pts: number[][] };
function fromWest(runs: (Run & { id: string })[], id: number) {
  return runs
    .find((r) => r.id === 'osm:way:' + id)!
    .pts.slice()
    .reverse() as P2[];
}
function fromSouth(runs: Run[]) {
  return runs
    .find((r) => r.pts.some(([x, z]) => x === -680.44 && z === -1700))!
    .pts.slice()
    .reverse() as P2[];
}

// Ease the sparse survey corners between boards. Use a quadratic tangent
// to both legs. Keep each join fixed so exchanging rows never moves it.
function ease(points: P2[]) {
  const line = new Line(points);
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const s = line.cum[i];
    const span = Math.min(10, 0.49 * (s - line.cum[i - 1]), 0.49 * (line.cum[i + 1] - s));
    const a = line.at(s - span),
      b = line.at(s + span);
    if (Math.hypot(a.dx - b.dx, a.dz - b.dz) < 0.04) {
      out.push(points[i]);
      continue;
    }
    for (let j = 0; j <= 8; j++) {
      const t = j / 8,
        u = 1 - t;
      out.push([u * u * a.x + 2 * u * t * points[i][0] + t * t * b.x, u * u * a.z + 2 * u * t * points[i][1] + t * t * b.z]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

// Follow one main all the way to each rim, even while a row is white.
// Both lines start at the old downtown edge and run outwards.
const kingLine = ease([...fromWest(king, 973262183), ...fromWest(king, 144595771).slice(1)]);
const s10 = ease(fromWest(yard['east-s10'], 144595771));
const band = ease(fromSouth(rows['north-band']));
export const eastMain = new Line([...kingLine, ...s10.slice(1), ...ease(fromWest(yard['east-s9'], 144595771)).slice(1)]);
export const northMain = new Line([...band, ...ease(fromSouth(rows['midtown-south'])).slice(1)]);
const kingEnd = eastMain.cum[kingLine.length - 1];
const s10End = eastMain.cum[kingLine.length + s10.length - 2];
const bandEnd = northMain.cum[band.length - 1];

const westOf = (x: number) => new Plane(new Vector3(-1, 0, 0), x);
const southOf = (z: number) => new Plane(new Vector3(0, 0, 1), -z);
const kingWest = westOf(1000),
  kingEast = westOf(1800),
  rim = westOf(3500);
const yardSouth = southOf(280),
  yardNorth = yardSouth.clone().negate();
const eastOfKing = kingEast.clone().negate(),
  eastOfDowntown = kingWest.clone().negate();
const downtownNorth = southOf(-1300),
  bandNorth = southOf(-1700),
  westRim = new Plane(new Vector3(1, 0, 0), 1000);
const northOfDowntown = downtownNorth.clone().negate(),
  northOfBand = bandNorth.clone().negate();

/** Downtown chainage is unchanged. East is negative, northwest continues past
 * the last downtown tread. Never take the bounding box of disconnected rows. */
export class TerminalRoute {
  readonly first = -eastMain.length;
  readonly last: number;
  private ranges: RouteInterval[] = [];
  private mask = -1;
  constructor(
    readonly downtownEnd: number,
    private shown: (id: Row) => boolean,
    private height: (id: Row, x: number, z: number) => number | null
  ) {
    this.last = downtownEnd + northMain.length;
  }

  intervals() {
    const king = this.shown('king'),
      ten = this.shown('east-s10'),
      nine = this.shown('east-s9');
    const band = this.shown('north-band'),
      south = this.shown('midtown-south');
    const mask = +king + 2 * +ten + 4 * +nine + 8 * +band + 16 * +south;
    if (this.mask === mask) return this.ranges;
    this.mask = mask;
    const spans: RouteInterval[] = [];
    const add = (start: number, end: number, startEdge: Plane, endEdge: Plane) => {
      const prev = spans.at(-1);
      if (prev?.end === start) {
        prev.end = end;
        prev.endEdge = endEdge;
      } else spans.push({ start, end, startEdge, endEdge });
    };
    if (nine) add(this.first, -s10End, rim, yardNorth);
    if (ten) add(-s10End, -kingEnd, yardSouth, eastOfKing);
    if (king) add(-kingEnd, 0, kingEast, eastOfDowntown);
    add(0, this.downtownEnd, kingWest, downtownNorth);
    if (band) add(this.downtownEnd, this.downtownEnd + bandEnd, northOfDowntown, bandNorth);
    if (south) add(this.downtownEnd + bandEnd, this.last, northOfBand, westRim);
    return (this.ranges = spans);
  }

  sample(s: number, target: Vector3) {
    const east = s < 0,
      line = east ? eastMain : northMain;
    const d = east ? -s : s - this.downtownEnd;
    const row = east
      ? d < kingEnd
        ? 'king'
        : d < s10End
          ? 'east-s10'
          : 'east-s9'
      : d < bandEnd
        ? 'north-band'
        : 'midtown-south';
    const p = line.at(d),
      over = Math.max(0, d - line.length);
    const y = this.height(row, p.x, p.z);
    target.set(p.x + over * p.dx, y ?? 0, p.z + over * p.dz);
    return y;
  }
}
