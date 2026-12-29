import { Line, type Builder, type P2 } from '../../vignette/geom';
import { drawFarTrackDeck, drawRaisedTrackBed, groundTrack, TRACK_BALLAST_LIFT, TRACK_TREAD_WIDTH } from '../../terrain/track-bed';
import type { TrackJoin } from '../../terrain/track-join';
import { orientedBox } from '../midtown-marta-guideway';
import { datum } from './station-kit';

// OSM Greenville District bridge ways and the first adjoining chord on
// each bank. Keep source order in the fixture and use south to north in City.
type Approach = { id: string; outer: P2; navd88: number };
const spans: { id: string; pts: P2[]; approaches: [Approach, Approach] }[] = [
  {
    id: 'osm:way:38985794',
    pts: [[2797.95, -9770.156], [2803.728, -9792.395], [2809.506, -9811.576],
      [2816.237, -9831.613], [2824.567, -9853.352], [2834.81, -9876.18]],
    approaches: [{ id: 'osm:way:1391143821', outer: [2793.475, -9748.373], navd88: 278.9 },
      { id: 'osm:way:197137411', outer: [2846.339, -9899.887], navd88: 279.18 }],
  },
  {
    id: 'osm:way:197137408',
    pts: [[2794.15, -9771.134], [2799.947, -9793.462], [2805.762, -9812.766],
      [2812.539, -9832.936], [2820.943, -9854.853], [2831.362, -9877.848]],
    approaches: [{ id: 'osm:way:1391143822', outer: [2789.666, -9749.04], navd88: 278.9 },
      { id: 'osm:way:38985919', outer: [2842.955, -9901.677], navd88: 279.22 }],
  },
];

type Ground = (x: number, z: number) => number | null;
type PierClear = (x: number, z: number, dx: number, dz: number, halfAcross: number, halfAlong: number) => boolean;

export const nsGirderDepth = 1.15;
// Inferred tread plane from class 17 returns at the four GA 400 crossing
// points (278.88–278.94 m NAVD88). No measured railhead is available.
const bed = 278.92 - datum;
const halfTread = TRACK_TREAD_WIDTH / 2;

export function buckheadNsTracks() {
  return spans.map(({ id, pts, approaches }) => {
    const line = new Line(pts);
    const joins = ([0, line.length] as const).map((s): TrackJoin => {
      const { x, z, dz } = line.at(s);
      return { at: [x, z], axis: 1, across: 1 / Math.abs(dz), bed,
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
      drawRaisedTrackBed(body, line, () => bed, form === 'high', joins);
    }
    for (const [i, approach] of approaches.entries()) {
      const outer = approach.outer;
      const join = joins[i];
      // Approach controls were fitted to the available drawn ground
      // across the full tread. Rail grade is independent of detail loading.
      const length = Math.hypot(outer[0] - join.at[0], outer[1] - join.at[1]);
      const rise = approach.navd88 - datum - bed;
      const formation = (x: number, z: number) =>
        bed + rise * Math.hypot(x - join.at[0], z - join.at[1]) / length - TRACK_BALLAST_LIFT;
      if (form === 'far') {
        drawFarTrackDeck(body, new Line(i === 0 ? [outer, join.at] : [join.at, outer]),
          (x, z) => formation(x, z) + TRACK_BALLAST_LIFT, i === 0 ? [undefined, join] : [join, undefined]);
      } else {
        groundTrack(i === 0 ? [outer, join.at] : [join.at, outer], formation,
          form === 'high', undefined, i === 0 ? [undefined, join] : [join, undefined])?.draw(body);
        const p = line.at(i === 0 ? 0 : line.length);
        const footing = ground(p.x, p.z);
        if (footing !== null && footing < bed - .5 &&
            clearPier(p.x, p.z, p.dx, p.dz, halfTread, .45)) {
          orientedBox(body, p.x, p.z, p.dx, p.dz, footing - .4, bed - .17, .45, halfTread, '#a09a8e');
        }
      }
    }
    if (form === 'far') continue;
    // Shift each support within its bay to seat it clear of carriageways,
    // shoulders and the Red Line. The caller supplies drawn obstacles.
    for (const target of [22, 56, 105]) {
      for (const offset of [0, -3, 3, -6, 6, -9, 9]) {
        const p = line.at(target + offset);
        if (!clearPier(p.x, p.z, p.dx, p.dz, .72, .88)) continue;
        const bottom = ground(p.x, p.z);
        if (bottom === null || bed - nsGirderDepth - bottom < 1) continue;
        orientedBox(body, p.x, p.z, p.dx, p.dz, bottom - .4, bed - nsGirderDepth + .03, .88, .72, '#a09a8e');
        break;
      }
    }
  }
}
