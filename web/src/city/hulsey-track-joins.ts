import king from './fixtures/king-rail.json';
import hulsey from './fixtures/hulsey-rail.json';
import { trackJoinPoint, type TrackJoin, type TrackJoins } from '../terrain/track-join';
import { TRACK_BED_WIDTH, TRACK_BALLAST_LIFT } from '../terrain/track-bed';

type Run = { id: string; kind: string; pts: number[][] };
type Edge = Omit<TrackJoin, 'bed'>;
const samePoint = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];
const ends = ({ pts }: Run) => [[pts[0], pts[1]], [pts.at(-1)!, pts.at(-2)!]] as const;

function sharedSections(a: Run[], b: Run[], axis: 0 | 1, boundary: number, kind: string, flatRails = false) {
  const sections = new Map<string, Edge>();
  for (const left of a) {
    if (left.kind !== kind) continue;
    for (const [at, inside] of ends(left)) {
      if (at[axis] !== boundary) continue;
      const neighbour = b.find(right => right.id === left.id && right.kind === left.kind && ends(right).some(([p]) => samePoint(p, at)));
      const other = neighbour && ends(neighbour).find(([p]) => samePoint(p, at))?.[1];
      if (!other) continue;
      const delta = Math.abs(other[axis] - inside[axis]);
      if (!delta) continue;
      const span = Math.hypot(other[0] - inside[0], other[1] - inside[1]);
      sections.set(left.id, { at: [at[0], at[1]], axis, across: (axis === 0 ? 1 : -1) * span / delta, flatRails });
    }
  }
  return sections;
}

const west = sharedSections(king, hulsey['east-s10'], 0, 1800, 'ground', true);
const middle = sharedSections(hulsey['east-s10'], hulsey['east-s9'], 1, 280, 'ground');
const viaduct = sharedSections(hulsey['east-s10'], hulsey['east-s9'], 1, 280, 'bridge');

export function hulseyMiddleDeckJoin(id: string, bed: number): TrackJoin | undefined {
  const edge = viaduct.get(id);
  return edge && { ...edge, bed };
}

export function hulseyGroundSection(row: string, id: string, point: number[]) {
  const edge = row !== 'east-s9' && point[0] === 1800 ? west.get(id) : row !== 'king' ? middle.get(id) : undefined;
  return edge && samePoint(point, edge.at) ? edge : undefined;
}

/** The source grids share their boundary samples. Fit one level above the shared DEM across the
 * entire track section, independent of the drawn terrain or a row's rail fitting pass. */
export function hulseyTrackJoins(row: string, run: Pick<Run, 'id' | 'pts'>,
  sample: (x: number, z: number) => number | null): TrackJoins | undefined {
  if (run.pts.length < 2) return;
  const join = (point: number[]) => {
    const edge = hulseyGroundSection(row, run.id, point);
    if (!edge) return;
    // Sample at sub-grid steps so the crown at an intervening DEM node is covered as well.
    const section = { ...edge, bed: -Infinity };
    const half = TRACK_BED_WIDTH / 2;
    const radius = half * Math.abs(edge.across);
    const steps = Math.ceil(2 * radius);
    for (let i = 0; i <= steps; i++) {
      const p = trackJoinPoint(section, half * (2 * i / steps - 1), 1);
      const y = sample(...p);
      if (y !== null) section.bed = Math.max(section.bed, y + TRACK_BALLAST_LIFT);
    }
    return Number.isFinite(section.bed) ? section : undefined;
  };
  const start = join(run.pts[0]), end = join(run.pts.at(-1)!);
  if (start || end) return [start, end];
}
