/** Maximum design grade for a schematic freeway landing (6%). */
export const RAMP_GRADE = .058;
const MIN_APPROACH_M = 8;

/** Heights and grade are in scene metres, along the road away from the deck. */
export interface LandingSample {
  s: number;
  ground: number;
  /** Receiver grade averaged over the adjoining pavement. */
  grade: number;
}
interface Anchor {
  s: number;
  y: number;
  grade: number;
}

export function landingCurve(a: Anchor, b: Anchor) {
  const length = b.s - a.s;
  const delta = (b.y - a.y) / length;
  const q = 3 * delta - 2 * a.grade - b.grade;
  const c = a.grade + b.grade - 2 * delta;
  return {
    at(s: number) {
      const t = (s - a.s) / length;
      return a.y + length * t * (a.grade + t * (q + t * c));
    },
    steepest: Math.max(Math.abs(a.grade), Math.abs(b.grade), ...(
      c !== 0 && -q / (3 * c) > 0 && -q / (3 * c) < 1
        ? [Math.abs(a.grade - q * q / (3 * c))] : [])),
  };
}

/** Entry and exit grade transitions with a linear grade between them. This uses
 * more of the available run when a single cubic needs too steep a middle grade. */
function constantGradeCurve(a: Anchor, b: Anchor, ease: number) {
  const length = b.s - a.s;
  const middle = (b.y - a.y - (a.grade + b.grade) * ease / 2) / (length - ease);
  return {
    at(s: number) {
      const d = s - a.s, remaining = length - d;
      if (d <= ease) return a.y + d * (a.grade + (middle - a.grade) * d / (2 * ease));
      if (remaining <= ease) return b.y - remaining * (b.grade + (middle - b.grade) * remaining / (2 * ease));
      return a.y + (a.grade - middle) * ease / 2 + d * middle;
    },
    steepest: Math.max(Math.abs(middle), Math.abs(a.grade), Math.abs(b.grade)),
  };
}

/** The first terrain station a smooth vertical curve can reach from the deck.
 * Sample the whole landing, not just the drop divided by the run. */
export function findRampToe(y: number, grade: number, stations: readonly LandingSample[]) {
  // Leave the terrain triangles a little room at the join. If the receiver
  // keeps falling, use the full allowable grade before giving up that route.
  for (const limit of [RAMP_GRADE - .004, RAMP_GRADE]) for (const [index, toe] of stations.entries()) {
    if (toe.s < MIN_APPROACH_M || toe.ground > y + .1) continue;
    if (Math.abs(toe.ground - y) / toe.s > limit) continue;
    const a = { s: 0, y, grade }, b = { s: toe.s, y: toe.ground, grade: toe.grade };
    const curves = [landingCurve(a, b), ...[8, 4, 2].filter(ease => ease * 3 <= toe.s)
      .map(ease => constantGradeCurve(a, b, ease))];
    const curve = curves.find(candidate => candidate.steepest <= limit + .001 &&
      !stations.slice(1, index).some(p => candidate.at(p.s) < p.ground - .02));
    if (curve) return { index, curve };
  }
  return null;
}
