import axes from '../../../../pipeline/prototypes/ga400/axes.json';
import { datum, type RailPoint, type RailSection } from './station-kit';

// The mapped tracks, joined north to south, with the track owner's
// provisional grades. Tests may move or tilt them.
const way = (ids: string[]) => ids.flatMap(id => (axes as unknown as Record<string, { pts: [number, number][] }>)[id].pts).sort((a, b) => a[1] - b[1]);
const lines = {
  RED: { left: way(['197122539', '905910150', '905910149', '905910148', '905910147']), right: way(['39005967', '905910143', '905910144', '905910145', '905910146']) },
  GOLD: { left: way(['83179428', '83179427', '83179426']), right: way(['38985917', '38985801', '38985797']) },
};
const grade = { RED: (z: number) => 291.07 + (z + 10586.7) * .00863 / .9026, GOLD: () => 277.2 };
export const rails = (lift = 0): RailSection => (route, z) => {
  const read = (pts: [number, number][]): RailPoint => {
    const i = pts.findIndex(p => p[1] >= z);
    if (i < 1) throw Error('Outside track');
    const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const head = grade[route](z) - datum + lift;
    return { x: a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1] || 1), z, head, bed: head - .07, dx: (a[0] - b[0]) / l, dz: (a[1] - b[1]) / l };
  };
  return { left: read(lines[route].left), right: read(lines[route].right) };
};
