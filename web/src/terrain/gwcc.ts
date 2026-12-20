import fixture from '../city/fixtures/undercroft-rail.json';
import { Line, type P2 } from '../vignette/geom';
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

/** The production slab already supplies the lid. Keep the whole alignment
 * for pier and crossing clearance. Only draw textured track where visible. */
export function hallRailway(rail: TransportRun[], ground: (x: number, z: number) => number | null, zero: number) {
  if (!hasHallTracks(rail)) return rail;
  const switches: P2[] = [
    [-567.62, -226.62],
    [-562.93, -229.06],
  ];
  const exits: P2[] = [
    [-773.15, 700],
    [-767.22, 700],
    [-747.94, 700],
  ];
  const runs = rail.map((r): TransportRun => {
    if (r.kind !== 'ground' || r.cls !== 'standard_gauge' || r.freightS || r.bedAt) return r;
    const south = hallTracks.find((p) => touches(r.pts, p.at(-1)!));
    if (!south) return r;
    // Two short crossover legs converge entirely behind the oblique face
    // (z -218 to -230). Keep only the three through strips in its recess.
    if (switches.some((p) => touches(r.pts, p))) return { ...r, drawEnds: 0 };
    if (!exits.some((p) => touches(r.pts, p))) return r;
    // Leave 26–38 m behind the slab edge. Avoid duplicating the diverging
    // legs where they still occupy the same ballast at the tunnel tag.
    const visible = new Line(r.pts).length - 50;
    return { ...r, drawEnds: same(r.pts[0], south.at(-1)!) ? [0, visible] : [visible, 0] };
  });
  for (const pts of hallTracks) {
    const start = pts[0][1],
      end = pts.at(-1)![1];
    runs.push({
      kind: 'ground',
      cls: 'standard_gauge',
      pts,
      drawEnds: [40, 0],
      bedAt(x, z) {
        // Match the drawn ballast across the full width at the north seam.
        // The bare grid dips to 302 m under the plaza. Bridge that dip on
        // the grade between the two exposed approaches.
        const bed = 311.6 + ((z - start) / (end - start)) * 1.6 - zero;
        const share = Math.max(0, Math.min(1, (z - start) / 5));
        const entry = ground(x, start) ?? bed;
        return entry + share * (bed - entry);
      },
    });
  }
  return runs;
}
