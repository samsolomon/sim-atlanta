import { Line, type Builder, type P2 } from '../../vignette/geom';
import { drawFarTrackDeck, drawRaisedTrackBed, groundTrack, RAISED_TRACK_FINISH, TRACK_BALLAST_LIFT, TRACK_BED_WIDTH, TRACK_TIE_HALF, TRACK_TIE_LIFT, TRACK_TIE_PERIOD, TRACK_TREAD_WIDTH } from '../../terrain/track-bed';
import { trackJoinPoint, type TrackJoin } from '../../terrain/track-join';
import { orientedBox } from '../midtown-marta-guideway';
import { datum } from './station-kit';

// OSM Greenville District bridge ways and two adjoining chords on
// each bank, stored south to north.
type Approach = { id: string; bank: P2; bankNavd88: number; outer: P2; navd88: number };
const spans: { id: string; pts: P2[]; approaches: [Approach, Approach] }[] = [
  {
    id: 'osm:way:38985794',
    pts: [[2797.95, -9770.156], [2803.728, -9792.395], [2809.506, -9811.576],
      [2816.237, -9831.613], [2824.567, -9853.352], [2834.81, -9876.18]],
    approaches: [{ id: 'osm:way:1391143821', bank: [2793.475, -9748.373], bankNavd88: 278.9, outer: [2789.944, -9724.499], navd88: 278.95 },
      { id: 'osm:way:197137411', bank: [2846.339, -9899.887], bankNavd88: 279.18, outer: [2859.939, -9923.338], navd88: 279.22 }],
  },
  {
    id: 'osm:way:197137408',
    pts: [[2794.15, -9771.134], [2799.947, -9793.462], [2805.762, -9812.766],
      [2812.539, -9832.936], [2820.943, -9854.853], [2831.362, -9877.848]],
    approaches: [{ id: 'osm:way:1391143822', bank: [2789.666, -9749.04], bankNavd88: 278.9, outer: [2786.107, -9725.011], navd88: 278.95 },
      { id: 'osm:way:38985919', bank: [2842.955, -9901.677], bankNavd88: 279.22, outer: [2856.666, -9925.328], navd88: 279.26 }],
  },
];

type Ground = (x: number, z: number) => number | null;
type PierClear = (x: number, z: number, dx: number, dz: number, halfAcross: number, halfAlong: number) => boolean;

export const nsGirderDepth = 1.15;
// Inferred tread plane from class 17 returns at the four GA 400 crossing
// points (278.88–278.94 m NAVD88). No measured railhead is available.
const bed = 278.92 - datum;
const halfTread = TRACK_TREAD_WIDTH / 2;
const abutmentHalfWidth = 1.78;
const abutmentDepth = 2.2;

export function buckheadNsTracks() {
  return spans.map(({ id, pts, approaches }) => {
    const line = new Line(pts);
    const joins = ([0, line.length] as const).map((s): TrackJoin => {
      const { x, z, dz } = line.at(s);
      // The track bed's positive offset is east on these northbound
      // axes. trackJoinPoint includes the (negative) direction sign.
      return { at: [x, z], axis: 1, across: -1 / Math.abs(dz), bed,
        slab: { left: halfTread, right: halfTread, depth: nsGirderDepth, taperM: 6 } };
    }) as [TrackJoin, TrackJoin];
    return { id, line, joins, approaches };
  });
}

/** Append both bridge tracks and their four surveyed approach connections. */
export function drawBuckheadNs(body: Builder, form: 'far' | 'low' | 'high', ground: Ground, clearPier: PierClear) {
  for (const { line, joins, approaches } of buckheadNsTracks()) {
    if (form === 'far') {
      drawFarTrackDeck(body, line, () => bed, joins);
    } else {
      drawRaisedTrackBed(body, line, () => bed, false, joins);
      if (form === 'high') {
        // One tie in three on the elevated detail, matching the tie
        // spacing already used by the lower-cost ground track.
        for (let s = TRACK_TIE_PERIOD / 2; s < line.length - .2; s += 3 * TRACK_TIE_PERIOD) {
          const point = (along: number, across: number) => {
            const p = line.at(along);
            return [p.x + p.nx * across, bed + TRACK_TIE_LIFT, p.z + p.nz * across];
          };
          body.quad(point(s - .1, -TRACK_TIE_HALF), point(s - .1, TRACK_TIE_HALF),
            point(s + .1, TRACK_TIE_HALF), point(s + .1, -TRACK_TIE_HALF), RAISED_TRACK_FINISH.sleeper);
        }
      }
    }
    for (const [i, approach] of approaches.entries()) {
      const join = joins[i];
      const { outer, bank } = approach;
      const pts = i === 0 ? [outer, bank, join.at] : [join.at, bank, outer];
      const approachJoins = i === 0 ? [undefined, join] as const : [join, undefined] as const;

      // The fitted bank grades are independent of which terrain form is
      // mounted. Interpolate by z on each of the two real approach chords.
      const height = (_x: number, z: number) => {
        const bankBed = approach.bankNavd88 - datum;
        const t = (z - join.at[1]) / (bank[1] - join.at[1]);
        if (t <= 1) return bed + t * (bankBed - bed);
        const u = (z - bank[1]) / (outer[1] - bank[1]);
        return bankBed + u * (approach.navd88 - approach.bankNavd88);
      };
      if (form === 'far') {
        drawFarTrackDeck(body, new Line(pts), height, approachJoins);
        continue;
      }
      const track = groundTrack(pts, (x, z) => height(x, z) - TRACK_BALLAST_LIFT, false, undefined, approachJoins)!;
      for (const [a, b, c, d] of track.draw(body)) {
        const toe = (edge: readonly number[], opposite: readonly number[]) => {
          const spread = (TRACK_BED_WIDTH / TRACK_TREAD_WIDTH - 1) / 2;
          const x = edge[0] + spread * (edge[0] - opposite[0]);
          const z = edge[2] + spread * (edge[2] - opposite[2]);
          const y = Math.min(edge[1] - .05, (ground(x, z) ?? edge[1] - .18) - .04);
          return [x, y, z];
        };
        body.quad(a.slice(), d.slice(), toe(d, c), toe(a, b), '#898478');
        body.quad(c.slice(), b.slice(), toe(b, a), toe(c, d), '#898478');
      }
      const p = line.at(i === 0 ? 0 : line.length);
      const back = i === 0 ? -1 : 1;
      const centre = back * abutmentDepth / 2;
      // The fixed-z join shifts the corners along the track as well as across it.
      const halfAlong = abutmentDepth / 2 + abutmentHalfWidth * Math.abs(p.dx / p.dz);
      if (clearPier(p.x + centre * p.dx, p.z + centre * p.dz, p.dx, p.dz, abutmentHalfWidth, halfAlong)) {
        drawAbutment(body, join, ground, p, back);
      }
    }
    if (form === 'far') continue;
    // Shift each support within its bay to seat it clear of carriageways,
    // shoulders and the Red Line. The caller supplies drawn obstacles.
    for (const target of [22, 56, 105]) {
      for (const offset of [0, -3, 3, -6, 6, -9, 9]) {
        const s = target + offset;
        if (line.length - s < 6) continue;
        const p = line.at(s);
        if (!clearPier(p.x, p.z, p.dx, p.dz, .72, .88)) continue;
        const footing = [-.72, .72].flatMap(u => [-.88, .88].map(v =>
          ground(p.x + p.nx * u + p.dx * v, p.z + p.nz * u + p.dz * v)));
        if (footing.some(y => y === null)) continue;
        const bottom = Math.min(...footing as number[]);
        if (bed - nsGirderDepth - Math.max(...footing as number[]) < 1) continue;
        orientedBox(body, p.x, p.z, p.dx, p.dz, bottom - .4, bed - nsGirderDepth + .03, .88, .72, '#a09a8e');
        break;
      }
    }
  }
}

/** The bearing wall uses the same skew section as the bridge and track.
 * Its wing returns bury into the bank behind the ballast shoulders. */
function drawAbutment(body: Builder, join: TrackJoin, ground: Ground,
  tangent: { dx: number; dz: number }, back: -1 | 1) {
  const material = '#a09a8e';
  const { dx, dz } = tangent;
  const ring = (side: -1 | 1, depth: number) => {
    const [u, v] = trackJoinPoint(join, side * abutmentHalfWidth, dz);
    const x = u + back * dx * depth, z = v + back * dz * depth;
    const top = join.bed - .12;
    return { top: [x, top, z], foot: [x, Math.min(top - .25, (ground(x, z) ?? top - 1.2) - .21), z] };
  };
  const a = ring(-1, 0), b = ring(1, 0), c = ring(1, abutmentDepth), d = ring(-1, abutmentDepth);
  const face = (p: number[], q: number[], r: number[], s: number[]) => {
    if (back === 1) body.quad(p, q, r, s, material);
    else body.quad(p, s, r, q, material);
  };
  face(a.top, b.top, c.top, d.top);
  for (const [p, q] of [[a, b], [b, c], [d, a]]) face(p.foot, q.foot, q.top, p.top);
}
