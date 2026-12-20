import { Line, type P2 } from '../vignette/geom';

interface Axis {
  kind: 'road' | 'rail';
  name?: string | null;
  pts: P2[];
}

/** An S-jog made up of two opposite plan deviations. Dimensions are scene metres. */
export interface AlignmentKink {
  kind: Axis['kind'];
  name: string | null;
  x: number;
  z: number;
  offsetM: number;
}

const halfChord = 12;
const reversalReach = 26;
const limits = { rail: 0.36, road: 1.35 };

/** Continue a named way across exact endpoints, including board clips. At a fork
 * there is no unique axis to measure, so leave those runs independent. */
function* continuousAxes(axes: readonly Axis[]): Generator<Axis> {
  const byEnd = new Map<string, Set<Axis>>();
  const byGeometry = new Set<string>();
  const kept: Axis[] = [];
  const key = (axis: Axis, p: P2) => JSON.stringify([axis.kind, axis.name, p]);
  for (const axis of axes) {
    if (axis.pts.length < 2) continue;
    const forward = JSON.stringify([axis.kind, axis.pts]);
    const reverse = JSON.stringify([axis.kind, axis.pts.slice().reverse()]);
    if (byGeometry.has(forward) || byGeometry.has(reverse)) continue;
    byGeometry.add(forward);
    kept.push(axis);
    if (!axis.name) continue;
    for (const p of [axis.pts[0], axis.pts.at(-1)!]) {
      const end = key(axis, p);
      let touching = byEnd.get(end);
      if (!touching) byEnd.set(end, touching = new Set());
      touching.add(axis);
    }
  }
  const seen = new Set<Axis>();
  for (const axis of kept) {
    if (seen.has(axis)) continue;
    seen.add(axis);
    const grow = (pts: P2[]) => {
      for (;;) {
        const last = pts.at(-1)!;
        const touching = byEnd.get(key(axis, last));
        if (touching?.size !== 2) break;
        const next = [...touching].find(run => !seen.has(run));
        if (!next) break;
        seen.add(next);
        const a = next.pts[0];
        const along = a[0] === last[0] && a[1] === last[1] ? next.pts : next.pts.slice().reverse();
        pts.push(...along.slice(1));
      }
      return pts;
    };
    yield { ...axis, pts: grow(grow(axis.pts.slice()).reverse()) };
  }
}

/** Require both lobes to exceed their own chord allowance. A steady curve or a
 * single corner cannot fire. Combine detections from overlapping windows. */
export function alignmentKinks(axes: readonly Axis[]): AlignmentKink[] {
  const hits: AlignmentKink[] = [];
  for (const axis of continuousAxes(axes)) {
    const line = new Line(axis.pts);
    const lobes: { s: number; lateral: number }[] = [];
    let hit: AlignmentKink | undefined;
    let last = -Infinity;
    for (let s = halfChord; s <= line.length - halfChord; s += 2) {
      const a = line.at(s - halfChord), p = line.at(s), b = line.at(s + halfChord);
      const dx = b.x - a.x, dz = b.z - a.z;
      const chord = Math.hypot(dx, dz);
      if (chord < halfChord) continue;
      const lateral = (dx * (p.z - a.z) - dz * (p.x - a.x)) / chord;
      if (Math.abs(lateral) < limits[axis.kind]) continue;
      while (lobes.length && lobes[0].s < s - reversalReach) lobes.shift();
      for (const previous of lobes) {
        if (previous.lateral * lateral >= 0) continue;
        const offset = Math.abs(previous.lateral - lateral);
        const at = line.at((s + previous.s) / 2);
        if (hit && s - last > reversalReach) {
          hits.push(hit);
          hit = undefined;
        }
        if (!hit || offset > hit.offsetM) {
          hit = { kind: axis.kind, name: axis.name ?? null, x: at.x, z: at.z, offsetM: offset };
        }
        last = s;
      }
      lobes.push({ s, lateral });
    }
    if (hit) hits.push(hit);
  }
  return hits.sort((a, b) => a.x - b.x || a.z - b.z || a.kind.localeCompare(b.kind));
}
