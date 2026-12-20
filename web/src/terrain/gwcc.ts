import fixture from '../city/fixtures/undercroft-rail.json';
import type { P2 } from '../vignette/geom';
import type { TransportRun } from './transport-data';

// Three mapped tunnel ways between the Congress Center halls and the Red Deck.
// The middle way runs the other way in the extract. All distances and elevations
// below are illustrative. None of these tracks carries the Atlanta Terminal train.
const sources = ['cb111ee0-', '82d909d1-', '93cbb978-'];
export const hallTracks = sources.map((id) => {
  const points = fixture.find((s) => s.source.startsWith(id))!.pts as P2[];
  return points[0][1] < points.at(-1)![1] ? points : [...points].reverse();
});
const same = (a: P2 | undefined, b: P2) => a?.[0] === b[0] && a[1] === b[1];
const touches = (pts: P2[], p: P2) => same(pts[0], p) || same(pts.at(-1), p);

export function hasHallTracks(rail: readonly Pick<TransportRun, 'pts' | 'cls'>[]) {
  return hallTracks.every((pts) =>
    [pts[0], pts.at(-1)!].every((p) => rail.some((r) => r.cls === 'standard_gauge' && touches(r.pts, p))),
  );
}

// D97 is painted across the continuous plaza. A second inferred bridge
// above the newly indexed railway would put two parapets on this path.
export function plazaCrossing(r: TransportRun) {
  return (
    r.kind === 'bridge' &&
    r.cls === 'pedestrian' &&
    same(r.pts[0], [-593.5, -314.34]) &&
    same(r.pts.at(-1), [-548.95, -318.73])
  );
}

/** The open garage is visible right through from track level. Keep the whole
 * length textured, including the existing switches beyond the south tags. */
export function hallRailway(rail: TransportRun[], ground: (x: number, z: number) => number | null, zero: number) {
  if (!hasHallTracks(rail)) return rail;
  const runs = rail.map((r): TransportRun => {
    if (r.kind !== 'ground' || r.cls !== 'standard_gauge' || r.freightS || r.bedAt) return r;
    // The two short crossover legs share ballast
    // with their through lines. Stack the strips as at other rail switches.
    if (
      (touches(r.pts, hallTracks[0].at(-1)!) && touches(r.pts, [-567.62, -226.62])) ||
      (touches(r.pts, hallTracks[1].at(-1)!) && touches(r.pts, [-562.93, -229.06]))
    )
      return { ...r, treadLift: 0.015 };
    return r;
  });
  for (const pts of hallTracks) {
    const start = pts[0][1],
      end = pts.at(-1)![1];
    runs.push({
      kind: 'ground',
      cls: 'standard_gauge',
      pts,
      bedAt(x, z) {
        // Match the open ballast across its full width at each end.
        // The bare grid dips to 302 m under the plaza. Bridge that dip
        // on the grade between the two exposed approaches.
        const bed = 311.6 + ((z - start) / (end - start)) * 1.6 - zero;
        const distance = Math.min(z - start, end - z);
        if (distance >= 10) return bed;
        const entry = ground(x, z) ?? bed;
        return entry + Math.max(0, distance / 10) * (bed - entry);
      },
    });
  }
  return runs;
}
