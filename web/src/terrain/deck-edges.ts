import { Line, type P2 } from '../vignette/geom';
import { BRANCH_ALONG_M, alongOn, type Ribbon, type Section } from './connector-corridor';
import type { TransportRun } from './transport-data';

export const deckShoulder = (r: Ribbon) => r.link ? .7 : 1.8;
const edges = ['inner', 'outer'] as const;
const stripe = (r: Ribbon, edge: 'inner' | 'outer') => {
  const pts = r.rows.map(row => row[edge]);
  return { pts, line: new Line(pts) };
};

interface Fork {
  offset(row: Section, off: number): number;
  shared(a: number[], b: number[], side: number): boolean;
  surface?: TransportRun['deckSurface'];
}

/** Only complete profiled sections can supply both the nose and the branch grade.
 * A fitted viaduct already owns its surface and shared edges. Pair siblings at
 * the same directed end of a widened joint, never at a crossing in plan. */
export function deckForks(decks: Map<Ribbon, TransportRun[]>, tapered: Set<string>) {
  const forks = new Map<TransportRun, Fork>();
  for (const merge of [true, false]) {
    const index = merge ? -1 : 0;
    const ends = new Map<string, Ribbon[]>();
    for (const [r, runs] of decks) {
      const key = r.pts.at(index)!.join(',');
      if (!tapered.has(key) || runs.length !== 1) continue;
      const [run] = runs;
      if (run.deckNavd88M?.length !== r.pts.length || run.deckSurface || run.deckWeight || run.sharedEdges || run.fused ||
          run.pts.length !== r.pts.length || !run.pts.every(([x,z],i) => x === r.pts[i][0] && z === r.pts[i][1])) continue;
      ends.set(key, [...(ends.get(key) ?? []), r]);
    }
    for (const pair of ends.values()) {
      if (pair.length !== 2 || pair[0].link === pair[1].link) continue;
      const [main, branch] = pair[0].link ? [pair[1], pair[0]] : pair;
      const a = main.rows.at(index)!, b = branch.rows.at(index)!;
      // taperBranch places the facing lane edges together at the joint.
      const needed = deckShoulder(main) + deckShoulder(branch);
      const distance = (p: P2, q: P2) => Math.hypot(p[0]-q[0], p[1]-q[1]);
      const [side, other] = edges.flatMap(k => edges.map(j => [k, j] as const))
        .sort(([i,j],[k,l]) => distance(a[i],b[j]) - distance(a[k],b[l]))[0];
      if (distance(a[side],b[other]) >= needed) continue;
      const through = stripe(main, side), link = stripe(branch, other);
      const nose = (merge ? [...branch.rows].reverse() : branch.rows)
        .find(q => alongOn(through,q[other]).distance >= needed);
      if (!nose) continue;
      const level = (r: Ribbon, s: number) => {
        const h = decks.get(r)![0].deckNavd88M!;
        const v = r.line.vertexAt(s), i = Math.min(Math.floor(v), h.length-2);
        return h[i] + (h[i+1]-h[i])*(v-i);
      };
      for (const r of pair) {
        const ramp = r === branch, edge = ramp ? other : side;
        const own = ramp ? link : through, facing = ramp ? through : link;
        const width = r.lanes*3.55/2;
        // A ribbon can carry a fork at either end. Only the contiguous
        // overlap from this joint to its first full-width section is shared.
        const ordered = merge ? [...r.rows].reverse() : r.rows;
        const limit = ordered.find(row => alongOn(facing,row[edge]).distance >= needed);
        const past = (s: number) => limit && (merge ? s < limit.s : s > limit.s);
        const gap = (p: number[]) => {
          if (past(alongOn(r, [p[0],p[2]]).s)) return needed;
          const q = own.line.at(alongOn(own,[p[0],p[2]]).s);
          return alongOn(facing,[q.x,q.z]).distance;
        };
        const run = decks.get(r)![0], previous = forks.get(run);
        forks.set(run, {
          offset(row, off) {
            if (previous) off = previous.offset(row, off);
            if ((edge === 'inner' ? off : -off) <= width || past(row.s)) return off;
            const share = Math.min(1, alongOn(facing,row[edge]).distance / needed);
            return Math.sign(off)*Math.min(Math.abs(off),width+deckShoulder(r)*share);
          },
          shared(a,b,k) {
            return !!previous?.shared(a,b,k) ||
              (k === (edge === 'inner' ? 0 : 1) && Math.min(gap(a),gap(b)) < needed);
          },
          // Hold the common grade through the nose, then ease back to the
          // link's own profile over the same 40 m as the horizontal taper.
          surface: ramp ? (x,z) => {
            const s = alongOn(branch,[x,z]).s, y = level(main,alongOn(main,[x,z]).s);
            const t = Math.min(1, Math.max(0, (merge ? nose.s-s : s-nose.s)/BRANCH_ALONG_M));
            const nominal = previous?.surface?.(x,z) ?? level(branch,s);
            return y + (nominal-y)*t*t*(3-2*t);
          } : previous?.surface,
        });
      }
    }
  }
  return forks;
}

// A lane probe may reach across a gap between the slabs. Open a guard
// only if both ends of this segment have contact. Require the same 2 cm
// overlap used by uncovered() to keep a visible joint out of the tread.
export function slabContact() {
  const stripes = new Map<Ribbon, Map<string, ReturnType<typeof stripe>>>();
  function line(r: Ribbon, edge: typeof edges[number]) {
    let pair = stripes.get(r);
    if (!pair) stripes.set(r, pair = new Map());
    let path = pair.get(edge);
    if (!path) pair.set(edge, path = stripe(r, edge));
    return path;
  }
  return (own: Ribbon, other: Ribbon, side: 0 | 1, a: number[], b: number[]) => {
    const ours = line(own, edges[side]);
    const gap = (p: number[]) => {
      const q = ours.line.at(alongOn(ours, [p[0],p[2]]).s);
      const at: P2 = [q.x,q.z];
      return Math.min(alongOn(line(other,'inner'), at).distance, alongOn(line(other,'outer'), at).distance);
    };
    return Math.max(gap(a),gap(b)) <= deckShoulder(own) + deckShoulder(other) - .02;
  };
}

/** An unweighted mainline continuation carries the outer guard onto fill.
 * Weighted toes terminate on their bank and retain the normal height test. */
export function guardOnFill(run: TransportRun, side: number) {
  return side === 1 && run.cls === 'motorway' && run.sub !== 'link' &&
    !!run.rampApproach && !!run.deckNavd88M && !run.deckWeight && !run.rampToe;
}
