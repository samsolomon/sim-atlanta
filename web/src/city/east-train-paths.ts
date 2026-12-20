import { Plane, Vector3 } from 'three';
import type { MountedRowTrack } from '../square-board/row-rail';
import { TRACK_BALLAST_LIFT, TRACK_RAIL_LIFT } from '../terrain/track-bed';
import { Line, type P2 } from '../vignette/geom';
import { MARTA_TRACK_OFFSET, type Alignment } from '../vignette/world';
import yard from './fixtures/hulsey-rail.json';
import { fitHulseyApproach, hulseyGuidewayJoin } from './hulsey-guideway-join';
import { hulseyDeckHeight } from './hulsey-yard';

type Ground = (x: number, z: number) => number | null;
const south = yard['east-s10'], north = yard['east-s9'];
function way(row: readonly { id: string; pts: number[][] }[], id: number) {
  const pts = row.find(r => r.id === 'osm:way:' + id)!.pts as P2[];
  return pts[0][0] < pts.at(-1)![0] ? pts : pts.slice().reverse();
}

function joined(...runs: P2[][]) {
  return runs.flatMap((pts, i) => i ? pts.slice(1) : pts);
}

type Railhead = (id: `osm:way:${number}`, x: number, z: number) => number | null;

/** The fitted ballast may be well above the underlying cutting. Sample the same
 * line and fitted levels as the mounted mesh, including its skewed seams. */
export function fittedHead(tracks: readonly MountedRowTrack[] | undefined, x: number) {
  if (tracks) for (const { line, railheadAt } of tracks) {
    const { pts, cum } = line;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1][0], b = pts[i][0];
      if (x < Math.min(a, b) || x > Math.max(a, b) || a === b) continue;
      return railheadAt(cum[i - 1] + (x - a) / (b - a) * (cum[i] - cum[i - 1]));
    }
  }
  return null;
}

/** Both directions have their own mapped axis. GTFS chords across the yard can miss
 * the drawn rail by more than the downtown snap radius. Use eastings, monotone here,
 * for the centre only, then space the cars by distance along the actual way. */
export function eastPassengerTracks(ground: Ground, zero: number, fitted: Railhead,
  approach: (offset: number) => { x: number; y: number; z: number }[]) {
  function track(eastbound: boolean) {
    const offset = (eastbound ? 1 : -1) * MARTA_TRACK_OFFSET;
    const overlap = approach(offset);
    const runs = eastbound
      ? joined(fitHulseyApproach(way(south, 905879530), offset), way(north, 905879530), way(north, 46226105), way(north, 9267626), way(north, 78090752))
      : joined(fitHulseyApproach(way(south, 905879533), offset), way(north, 905879533), way(north, 78090754), way(north, 1499497059));
    const join = runs[0];
    const endX = eastbound ? 3017.42 : 3016.3;
    const deck = hulseyDeckHeight(eastbound, zero, ground);
    // Overlap the straight King approach and extend the exit tangent for the last car.
    const [x, z] = runs.at(-1)!, [px, pz] = runs.at(-2)!;
    const line = new Line([...overlap.map(({ x, z }): P2 => [x, z]),
      ...runs, [x + 250, z + 250 * (z - pz) / (x - px)]]);
    const al: Alignment & { heightTier: 'inferred' } = {
      line, heightTier: 'inferred', trackOffset: 0,
      openToSky: () => true, coverAt: () => 'open',
      formAt: s => line.at(s).x < endX ? 'viaduct' : 'grade',
      elev(s) {
        const p = line.at(s);
        if (p.x < join[0]) {
          const v = line.vertexAt(s), i = Math.floor(v);
          const a = overlap[i].y, b = overlap[i + 1]?.y ?? deck(join[0]) + TRACK_RAIL_LIFT;
          return a + (v - i) * (b - a) - .55;
        }
        if (p.x < endX) return deck(p.x) + TRACK_RAIL_LIFT - .55;
        const id = eastbound ? p.x < 3083.38 ? 9267626 : 78090752
          : p.x < 3389.06 ? 78090754 : 1499497059;
        const head = fitted(`osm:way:${id}`, Math.min(x, p.x), p.z);
        if (head != null) return head - .55;
        const y = ground(Math.min(x, p.x), Math.max(z, p.z)) ?? deck(endX);
        return y + TRACK_BALLAST_LIFT + TRACK_RAIL_LIFT - .55;
      },
    };
    return al;
  }
  const east = track(true), west = track(false);
  return (x: number, z: number, heading: number) => {
    if (x < 1690 || x > 3700) return;
    const dir: 1 | -1 = heading < 180 ? 1 : -1;
    const al = dir === 1 ? east : west;
    const { pts, cum } = al.line;
    let i = 1;
    while (i < pts.length - 1 && pts[i][0] < x) i++;
    const t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
    const s = cum[i - 1] + t * (cum[i] - cum[i - 1]);
    if (Math.abs(al.line.at(s).z - z) > 100) return;
    return { al, s, dir } as const;
  };
}

// Reuse the single local clipping plane used by portal cars. A missing row
// exposes one straight edge at a time, over 90 m apart along the way.
// S10 owns the first 15 metres west of its map boundary too. End cars
// at the skewed deck section when that row has no drawn replacement.
const { at: [joinX, joinZ], across, skew = 0 } = hulseyGuidewayJoin;
const kingEdge = new Plane().setFromNormalAndCoplanarPoint(
  new Vector3(-across, 0, skew).normalize(), new Vector3(joinX, 0, joinZ));
const northEdge = new Plane(new Vector3(0, 0, -1), 280);
const southEdge = new Plane(new Vector3(0, 0, 1), -280);
export function eastCarClip(southShown: boolean, northShown: boolean, x: number, z: number) {
  if (x < joinX - 15 || (southShown && northShown)) return undefined;
  if (!southShown && x < 1850) return x > joinX + 15 ? null : kingEdge;
  if (Math.abs(z - 280) <= 15 && southShown !== northShown) return southShown ? southEdge : northEdge;
  return (z > 280 ? southShown : northShown) ? undefined : null;
}
