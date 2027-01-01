import { lenoxAcross, westWalk, eastWalk } from '../lenox-cover';
import type { MountedRowTrack } from '../../square-board/row-rail';
import { Line, type Builder, type P2 } from '../../vignette/geom';
import { orientedBox } from '../midtown-marta-guideway';
import { datum } from './station-kit';
import source from './buckhead-ns-route.json';

type Draw = Pick<Builder, 'quad'>;
type Ground = (x: number, z: number) => number | null;
type Clear = (x: number, z: number, dx: number, dz: number, halfAcross: number, halfAlong: number) => boolean;
type ProfilePoint = [x: number, z: number, navd88: number];

export const nsRailGauge = 1.435;
export const nsBallastWidth = 3.6;
export const nsTieLength = 2.5;
export const nsTiePitch = 2.4;
const railWidth = .085;
const railLift = .20;
const tieLift = .07;
const ballast = '#807a70';
const sleeper = '#665c50';
const steel = '#b0ae9f';
const deckEdge = '#89939a';
const soffit = '#747e85';
const depth = 1.15;
const highwayIds = /* @__PURE__ */ new Set([38985794, 197137408]);
const highwayDeckWidth = 11.8;
const highwayDeckShift = -1.15;
// Retain the unrounded R16 crest plus 0.12 m at the cut. The west crest
// uses the diagonal drawn by GroundSurface on the R16 side. The join
// test regenerates this ring from the archived High ground triangles.
const southBed = [257.16360247802737, 257.18344716924213] as const;
const southTangent = [[.4939578948, -.8694858240], [.4983735844, -.8669623812]] as const;

export const nsRoute = /* @__PURE__ */ source.map(({ points, ways, bridges }, side) => ({
  points: [[points[0][0], points[0][1], southBed[side]], ...points.slice(1)] as ProfilePoint[],
  ways,
  bridges: bridges as [id: number, south: number, north: number][],
}));

function simplify(points: ProfilePoint[], breaks: ReadonlySet<number>, horizontal: number, vertical: number) {
  const keep = new Set<number>([0, points.length - 1]);
  for (const [i, p] of points.entries()) if (breaks.has(p[1])) keep.add(i);
  const mandatory = [...keep].sort((a, b) => a - b);
  function pick(first: number, last: number) {
    const [x, z, y] = points[first], [u, v, h] = points[last];
    let worst = 1, split = first;
    for (let i = first + 1; i < last; i++) {
      const [a, b, c] = points[i], f = (b - z) / (v - z);
      const error = Math.max(Math.abs(a - (x + f * (u - x))) / horizontal, Math.abs(c - (y + f * (h - y))) / vertical);
      if (error > worst) { worst = error; split = i; }
    }
    if (split === first) return;
    keep.add(split);
    pick(first, split);
    pick(split, last);
  }
  for (let i = 1; i < mandatory.length; i++) pick(mandatory[i - 1], mandatory[i]);
  return [...keep].sort((a, b) => a - b).map(i => points[i]);
}

function sampleAt(points: ProfilePoint[], z: number): ProfilePoint {
  let lo = 0, hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (points[mid][1] >= z) lo = mid;
    else hi = mid;
  }
  const [x, a, y] = points[lo], [u, b, h] = points[hi];
  const f = (z - a) / (b - a);
  return [x + f * (u - x), z, y + f * (h - y)];
}

const [highwaySouth, highwayNorth] = /* @__PURE__ */ highwayBounds();
function highwayBounds() {
  const spans = nsRoute.flatMap(route => route.bridges).filter(([id]) => highwayIds.has(id));
  return [Math.max(...spans.map(([, south]) => south)), Math.min(...spans.map(([, , north]) => north))];
}
const highway = (z: number) => highwayNorth <= z && z <= highwaySouth;
// Avoid evaluating the survey in strip-off builds.
const spanEdges = /* @__PURE__ */ makeEdges();
function makeEdges() {
  return new Set(nsRoute.flatMap(route => route.bridges.flatMap(([, a, b]) => [a, b])));
}
const midpoints = /* @__PURE__ */ makeMidpoints();
function makeMidpoints() {
  return [...new Set(nsRoute.flatMap(route => route.points.map(([, z]) => z)))].sort((a,b) => b-a)
    .map((z): ProfilePoint => {
      const [a, b] = nsRoute.map(route => sampleAt(route.points, z));
      return [(a[0] + b[0]) / 2, z, (a[2] + b[2]) / 2];
    });
}

function frame(points: ProfilePoint[]) {
  const line = new Line(points.map(([x, z]): P2 => [x, z]));
  const sample = (s: number) => {
    const p = line.at(s);
    const v = line.vertexAt(s);
    const i = Math.min(Math.floor(v), points.length - 2);
    const y = points[i][2] + (points[i + 1][2] - points[i][2]) * (v - i) - datum;
    return { ...p, y };
  };
  return { line, sample };
}

function runningPoints(route: typeof nsRoute[number]) {
  return simplify(route.points, spanEdges, .16, .075);
}

/** The trucks use the chords actually submitted for running rails. Low
 * raises each end of a chord to at least the resident ballast ribbon. */
export function nsRunningTracks(low: boolean): MountedRowTrack[] {
  const far = low && nsFarSections();
  return nsRoute.map(route => {
    const points = runningPoints(route);
    const { line, sample } = frame(far ? points.map(([x,z,h]): ProfilePoint =>
      [x,z,Math.max(h, sampleAt(far,z)[2])]) : points);
    return { line, railheadAt: s => sample(s).y + railLift };
  });
}

type Ring = (offset: number, rise?: number) => number[];
function section(p: ReturnType<ReturnType<typeof frame>['sample']>, clipEast: boolean, tangent?: readonly [number, number]): Ring {
  const [dx, dz] = tangent ?? [p.dx, p.dz];
  return (offset, rise = 0) => clipEast
    ? [3500, p.y + rise, p.z + offset / dx]
    : [p.x - dz * offset, p.y + rise, p.z + dx * offset];
}

// The painted deck owns the space between Lenox Road's two mapped walks.
// Its local bearing follows the 22 m centre chord over both tracks. Cut
// every layer at the same two planes, including the streamed sleeper draw.
// Scenic cover over the clipped tracks, fitted to the two banks of the
// 6160d73b control. Neither the height nor the opening is surveyed clearance.
function lenoxFaces(draw: Draw, hood: boolean) {
  const point=(across:number,along:number,y:number) => {
    const normal=.933**2+.36**2, v=along-.105*across;
    return [3088+(.933*across+.36*v)/normal,y-datum,
      -10128+(-.36*across+.933*v)/normal];
  };
  const top=hood ? 284.05 : 281.35;
  for (const edge of [westWalk,eastWalk]) {
    const toe=edge+.48*Math.sign(edge);
    const a=point(edge,-5.4,top), b=point(edge,5.4,top);
    draw.quad(point(toe,-5.4,278.8),point(toe,5.4,278.8),b,a,hood ? '#363945' : '#575854');
    // Double-sided parapets stop at the ends of the central slab.
    if (hood) draw.quad(a,b,point(edge,5.4,top+.85),point(edge,-5.4,top+.85),'#aca99e');
  }
  if (!hood) return;
  // The mapped 9 m roadway bends slightly on the positive approach.
  // Bury the outer rings just inside the sloping banks. Keep the walks.
  const rings=[
    [-16,-.1,[282.73,282.77,282.8,282.85]],
    [-5.4,-.1,[top,top,top,top]],
    [5.4,-.1,[top,top,top,top]],
    [16,-1.45,[282.95,283.05,283.4,284.05]],
  ] as const;
  // Inlay the 40 cm centre stripe rather than drawing coplanar faces.
  // Each side spans the walk and verge in one quad. Tint it toward the ground.
  const palette=['#c4beaa','#5d5f66','#d8bd79','#5d5f66','#c4beaa'];
  const rows=rings.map(([along,centre,h])=>{
    const lane=(offset:number)=>point(centre+offset,along,h[1]+(h[2]-h[1])*(offset+4.5)/9);
    // Ease the outer corners into the banks without narrowing the walks.
    const inset=Math.abs(along)===16 ? .08 : 0;
    return [point(-13.5+inset,along,h[0]),lane(-4.5),lane(-.2),lane(.2),
      lane(4.5),point(12-inset,along,h[3])];
  });
  for (let i=1;i<rows.length;i++) {
    const a=rows[i-1], b=rows[i];
    for (const [k,colour] of palette.entries())
      draw.quad(a[k],b[k],b[k+1],a[k+1],colour);
    if (i===2) continue;
    for (const k of [0,5]) {
      const foot=([x,,z]:number[])=>[x,278.8-datum,z];
      draw.quad(a[k],b[k],foot(b[k]),foot(a[k]),'#87827b');
    }
  }
}

function belowLenox(draw: Draw): Draw {
  return {quad(a,b,c,d,colour) {
    if (a[2] > -10000 && c[2] > -10000 || a[2] < -10250 && c[2] < -10250)
      return draw.quad(a,b,c,d,colour);
    const points=[a,b,c,d];
    const across=points.map(p => lenoxAcross(p[0],p[2]));
    if (Math.min(...across)>=eastWalk || Math.max(...across)<=westWalk) return draw.quad(a,b,c,d,colour);
    for (const sign of [-1,1]) {
      // The western walk runs farther from the centre chord.
      const edge=sign<0 ? -westWalk : eastWalk;
      const outside: number[][]=[];
      for (let i=0;i<4;i++) {
        const j=(i+1)%4, p=points[i], q=points[j];
        const u=sign*across[i]-edge, v=sign*across[j]-edge;
        if (u>=0) outside.push(p);
        if (u*v<0) outside.push(p.map((x,k)=>x+(q[k]-x)*u/(u-v)));
      }
      const [p,q,r,s,t]=outside;
      if (r) draw.quad(p,q,r,s??r,colour);
      if (t) draw.quad(p,s,t,t,colour);
    }
  }};
}

function band(body: Draw, a: Ring, b: Ring, left: number, right: number, lift: number, colour: string) {
  body.quad(a(left, lift), a(right, lift), b(right, lift), b(left, lift), colour);
}

function slab(body: Draw, a: Ring, b: Ring, lo: number, hi: number, solid: boolean) {
  band(body, a, b, lo, hi, 0, ballast);
  body.quad(a(lo, -depth), a(lo), b(lo), b(lo, -depth), deckEdge);
  body.quad(b(hi, -depth), b(hi), a(hi), a(hi, -depth), deckEdge);
  if (solid) band(body, b, a, lo, hi, -depth, soffit);
}

// Move six chord breaks to packed-ground crests. The small height
// corrections fit the new chords without adding rings or moving a bridge bank.
const lowRemoved = [-8115.3505, -8050.8574, -9724.499, -10194.3427, -10374.2564, -7213.1581];
const lowAdded = [-7384.9427, -8227.5353, -8316.8262, -6639.6616, -6575.5767, -8269.6194];
const lowCrest: Readonly<Record<number, number>> = {
  [-6546.6993]: .06, [-6639.6616]: .022, [-6757.7031]: .039, [-7189.974]: .0242,
  [-7384.9427]: .0733, [-9046.7872]: .0174, [-9076.443]: .0733,
};

export function nsFarSections(): ProfilePoint[] {
  const retained = simplify(midpoints, spanEdges, .45, .45).filter(([, z]) => !lowRemoved.includes(z));
  const end = nsRoute.map(route => route.points.at(-1)!);
  retained[retained.length - 1] = [3500, (end[0][1] + end[1][1]) / 2, (end[0][2] + end[1][2]) / 2];
  return retained.concat(lowAdded.map(z => sampleAt(midpoints, z)))
    .sort((a, b) => b[1] - a[1])
    .map(([x, z, y]) => [x, z, y + (lowCrest[z] ?? 0)]);
}

/** The Low resident form consumes one corridor ribbon. When the bake-3 paint
 * recipient is ready, it can supply the optional surface callback to map the
 * ground atlas onto the approaches. Raised spans keep solid ballast because
 * their atlas pixels belong to the road or ground underneath. */
export function drawBuckheadNsFar(body: Draw, surface: Draw = body, hood = false) {
  lenoxFaces(body,hood);
  if (hood) drawLowRails(body);
  surface = belowLenox(surface);
  const points = nsFarSections();
  const { line, sample } = frame(points);
  for (let i = 1; i < points.length; i++) {
    const p = sample(line.cum[i - 1]), q = sample(line.cum[i]);
    const a = i === 1
      ? (offset: number, rise = 0) => [p.x - offset / p.dz, p.y + rise, p.z]
      : section(p, false);
    const b = section(q, i === points.length - 1);
    const taper = (ring: Ring, z: number): Ring => {
      const fraction = Math.max(0, Math.min(1, (highwaySouth + 12 - z) / 12, (z - highwayNorth + 12) / 12));
      return (offset, rise) => ring(offset * (1 + fraction * (highwayDeckWidth / 7.6 - 1)) + fraction * highwayDeckShift, rise);
    };
    const ar = taper(a, p.z), br = taper(b, q.z);
    const z = (p.z + q.z) / 2;
    const bridge = nsRoute.some(route => route.bridges.some(([, south, north]) => north <= z && z <= south));
    const w = 3.8;
    band(bridge ? body : surface, ar, br, -w, w, 0, ballast);
    if (bridge) {
      body.quad(ar(-w, -depth), ar(-w), br(-w), br(-w, -depth), deckEdge);
      body.quad(br(w, -depth), br(w), ar(w), ar(w, -depth), deckEdge);
    }
  }
}

/** High uses continuous running edges. The optional detail centre limits
 * sleeper faces while the full formation and all running rails stay mounted. */
export function drawBuckheadNsLine(body: Draw, ground: Ground, clear: Clear, detail: P2 | null = [2795, -9825], hood = false) {
  lenoxFaces(body,hood);
  body = belowLenox(body);
  const sleepers: ((sink: Draw, centre: P2) => void)[] = [];
  for (const [side, route] of nsRoute.entries()) {
    const points = runningPoints(route);
    const { line, sample } = frame(points);
    const at = (s: number) => section(sample(s), s === line.length, s === 0 ? southTangent[side] : undefined);
    const w = nsBallastWidth / 2;
    for (let i = 1; i < points.length; i++) {
      const a = at(line.cum[i - 1]), b = at(line.cum[i]);
      const z = (points[i - 1][1] + points[i][1]) / 2;
      const onHighway = route.bridges.some(([id,south,north]) =>
        highwayIds.has(id) && north <= z && z <= south);
      if (onHighway) band(body, a, b, -w, w, 0, ballast);
      else {
        const bridge = route.bridges.some(([, south, north]) => north <= z && z <= south);
        if (bridge) slab(body, a, b, -w, w, true);
        else {
          band(body, a, b, -w, w, 0, ballast);
          for (const edge of [-w, w]) {
            const foot = (p: number[]) => [p[0], Math.min(p[1] - .12, (ground(p[0], p[2]) ?? p[1] - .22) - .04), p[2]];
            const p = a(edge), q = b(edge);
            if (edge < 0) body.quad(foot(p), p, q, foot(q), ballast);
            else body.quad(foot(q), q, p, foot(p), ballast);
          }
        }
      }
      for (const o of [-nsRailGauge / 2, nsRailGauge / 2])
        band(body, a, b, o - railWidth / 2, o + railWidth / 2, railLift, steel);
    }
    for (const [id, south, north] of route.bridges) {
      const crossing = route.points.filter(([, z]) => north <= z && z <= south);
      const span = frame(crossing);
      const highwaySpan = highwayIds.has(id);
      if (!highwaySpan) for (const [s, back] of [[0, -1], [span.line.length, 1]] as const) {
        const p = span.sample(s);
        const x = p.x + p.dx * back * .8, z = p.z + p.dz * back * .8;
        const level = ground(x, z);
        if (level !== null && level < p.y - .25 && clear(x, z, p.dx, p.dz, w, .8))
          orientedBox(body as Builder, x, z, p.dx, p.dz, level - .30, p.y - .06, .8, w, deckEdge);
      }
      const stations = highwaySpan ? [22, 56, 105] :
        Array.from({length: Math.floor(span.line.length / 27)}, (_, i) => (i + 1) * 23);
      for (const station of stations) for (const shift of [0, -3, 3, -6, 6, -9, 9]) {
        const s = station + shift;
        if (s < 5 || s > span.line.length - 5) continue;
        const p = span.sample(s);
        const footing = [-.72, .72].flatMap(u => [-.88, .88].map(v =>
          ground(p.x + p.nx*u + p.dx*v, p.z + p.nz*u + p.dz*v)));
        if (footing.some(y => y === null) || !clear(p.x, p.z, p.dx, p.dz, .72, .88)) continue;
        const top = p.y - depth - (highwaySpan ? .12 : 0);
        if (Math.max(...footing as number[]) > top - 1) continue;
        orientedBox(body as Builder, p.x, p.z, p.dx, p.dz, Math.min(...footing as number[]) - .35,
          top + .03, .88, .72, deckEdge);
        break;
      }
    }
    const ties = frame(route.points);
    const tie = (s: number) => {
      const p = ties.sample(s);
      return section({ ...p, y: sampleAt(points, p.z)[2] - datum }, false);
    };
    sleepers.push((sink, centre) => {
      for (let s = .36; s + .11 < ties.line.length; s += s < 8 ? .72 : nsTiePitch) {
        const p = ties.sample(s);
        if ((detail === null || s > 8) && Math.hypot(p.x - centre[0], p.z - centre[1]) > 600) continue;
        band(sink, tie(s - .11), tie(s + .11), -nsTieLength / 2, nsTieLength / 2, tieLift, sleeper);
      }
    });
  }

  // The highway aerial and the class-17 returns show a single wide deck.
  const points = simplify(midpoints.filter(p => highway(p[1])), new Set(), .12, .12);
  const { line, sample } = frame(points);
  const lo = -highwayDeckWidth / 2 + highwayDeckShift, hi = highwayDeckWidth / 2 + highwayDeckShift;
  const deckSection = (s: number) => {
    const p = sample(s);
    return section({ ...p, y: 278.92 - datum - .12 }, false);
  };
  for (let i = 1; i < points.length; i++) slab(body, deckSection(line.cum[i - 1]),
    deckSection(line.cum[i]), lo, hi, true);
  for (const [s, back] of [[0, -1], [line.length, 1]] as const) {
    const p = sample(s);
    const x = p.x - p.dz * highwayDeckShift + p.dx * back * 1.1;
    const z = p.z + p.dx * highwayDeckShift + p.dz * back * 1.1;
    const y = ground(x, z);
    if (y !== null && y < p.y - .25 && clear(x, z, p.dx, p.dz, highwayDeckWidth / 2, 1.1))
      orientedBox(body as Builder, x, z, p.dx, p.dz, y - .3, p.y - .09, 1.1, highwayDeckWidth / 2, deckEdge);
  }
  const drawSleepers = (sink: Draw, centre: P2) => {
    const visible = belowLenox(sink);
    for (const draw of sleepers) draw(visible, centre);
  };
  if (detail) drawSleepers(body, detail);
  return drawSleepers;
}

/** Low's local overlay clears the resident ribbon and follows the fitted
 * ground grade through crests the coarse ribbon leaves to the atlas. */
export function drawBuckheadNsLowDetail(body: Draw, eye: P2, radius = 325, heights?: Float64Array) {
  drawLowRails(belowLenox(body), eye, radius, heights);
}

// Without an eye, emit just the resident join. Keep the same section
// vertices on both sides of the handoff, including the bridge exit ring.
function drawLowRails(body: Draw, eye?: P2, radius = 325, heights?: Float64Array) {
  const far = nsFarSections();
  // The route and fitted ribbon are immutable. Number both ends even
  // for spans outside this cell so adjacent cells share exact heights.
  let slot = 0;
  const datumAt = (p: ReturnType<ReturnType<typeof frame>['sample']>, i: number) => {
    const y = heights?.[i];
    if (y !== undefined && !Number.isNaN(y)) return { ...p,y };
    p.y = Math.max(p.y, sampleAt(far, p.z)[2] - datum);
    if (heights && i<heights.length) heights[i] = p.y;
    return p;
  };
  for (const route of nsRoute) {
    const points = runningPoints(route);
    const { line, sample } = frame(points);
    const exit = route.bridges[0][2];
    const at = (s: number, i: number) => section(datumAt(sample(s),i), s === line.length);
    const close = (p: {x: number; z: number}) => eye && Math.hypot(p.x - eye[0], p.z - eye[1]) < radius;
    for (let i = 1; i < line.cum.length; i++) {
      const s = line.cum[i - 1], t = line.cum[i];
      slot += 2;
      const resident = points[i][1] >= exit;
      if (resident === !!eye) continue;
      if (eye && !close(sample((s + t) / 2))) continue;
      // Without ties, subpixel rails read as dashed lane lines on Low.
      // Broaden the paint around each rail centre, preserving the gauge.
      const width = resident ? .20 : railWidth;
      const a = at(s,slot-2), b = at(t,slot-1);
      for (const o of [-nsRailGauge / 2, nsRailGauge / 2])
        band(body, a, b, o - width / 2, o + width / 2, railLift, steel);
    }
    if (!eye) continue;
    const ties = frame(route.points);
    const tie = (s: number, i: number) => section(datumAt(ties.sample(s),i), false);
    for (let s = .36; s + .11 < ties.line.length; s += s < 8 ? .72 : nsTiePitch) {
      slot += 2;
      if (close(ties.sample(s)))
        band(body, tie(s - .11,slot-2), tie(s + .11,slot-1), -nsTieLength / 2, nsTieLength / 2, tieLift, sleeper);
    }
  }
}
