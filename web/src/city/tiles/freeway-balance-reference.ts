// Tests only: the re-deal as release 98 had it, weighing every car against every other (#1638). freeway-balance.test.ts
// holds the grouped one to the same cars in the same order.
import { offstage, type Slot, type TrafficCourse } from '../road-traffic';
import type { Deal } from './freeway-traffic';

const WEST = 1800, PAST_Z = -6340, CELL = 1000, CELLS = 256;
const roadCell = (x: number, z: number) => x > 300 && z < -4400 ? 0 : x < 120 && z < -4250 ? 1 : z > 880 && (x > 420 || x < -180) ? 2 : 3;
const HOURS = [1, .8, .62, .48, .37, .29, .24, .2, .16, .12, .08];

export function balanceByCar({ dealt, lanes, through, ours, owns, room }: Deal) {
  interface Share { at: number[]; part: number[]; gain: number[] }
  const shares = new Map<TrafficCourse, Share>(), cells = new Float64Array(CELLS);
  const share = (lane: TrafficCourse) => {
    let got = shares.get(lane);
    if (!got) {
      const { pts, cum, length } = lane.line, period = length + offstage(lane), places = ours(lane);
      cells.fill(0);
      const put = (x: number, z: number, metres: number) => {
        if (x > WEST && z < PAST_Z) return;
        cells[(Math.floor(x / CELL) + 8) * 16 + Math.floor(z / CELL) + 12] += metres / period;
        cells[roadCell(x, z)] += metres / period;
      };
      if (places) places.x.forEach((x, i) => { if (places.in(i)) put(x, places.z[i], 20); });
      else for (let i = 1; i < pts.length; i++) if (!lane.roads[i - 1].tunnel) put((pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2, cum[i] - cum[i - 1]);
      const at = [...cells.keys()].filter(k => cells[k] > 0);
      shares.set(lane, got = { at, part: at.map(k => cells[k]), gain: HOURS.map(() => 0) });
    }
    return got;
  };
  // Cars over (or under) each square's own count, for each share of the busiest hour.
  const over = HOURS.map(() => new Float64Array(CELLS));
  const add = ({ lane, threshold }: Slot, sign: number) => {
    const { at, part } = share(lane);
    HOURS.forEach((hour, h) => { if (threshold < hour) at.forEach((k, i) => { over[h][k] += sign * part[i]; }); });
  };
  // What taking a car off each lane (1), or putting one on (-1), brings the squares closer, for each share.
  const weigh = (sign: number) => {
    for (const { at, part, gain } of shares.values()) for (let h = 0; h < HOURS.length; h++) {
      let sum = 0;
      for (let i = 0; i < at.length; i++) sum += part[i] * (sign * 2 * over[h][at[i]] - part[i]);
      gain[h] = sum;
    }
  };
  const worth = (threshold: number, { gain }: Share) => {
    let sum = 0;
    for (let h = 0; h < HOURS.length; h++) if (threshold < HOURS[h]) sum += gain[h];
    return sum;
  };
  for (const slot of through) add(slot, 1);
  const kept = new Set(dealt), gone: Slot[] = [];
  for (const slot of dealt) if (owns(slot.lane)) { kept.delete(slot); gone.push(slot); add(slot, -1); }
  for (;;) {
    let best: Slot | undefined, most = kept.size > room ? -Infinity : 1e-9;
    weigh(1);
    for (const slot of kept) { const n = worth(slot.threshold, share(slot.lane)); if (n > most) { most = n; best = slot; } }
    if (!best) break;
    kept.delete(best);
    add(best, -1);
  }
  const others = lanes.filter(lane => !owns(lane));
  for (const lane of others) share(lane);
  while (kept.size < room) {
    let best: Slot | undefined, onto: TrafficCourse | undefined, most = 1e-9;
    weigh(-1);
    for (const slot of gone) for (const lane of others) { const n = worth(slot.threshold, share(lane)); if (n > most) { most = n; best = slot; onto = lane; } }
    if (!best || !onto) break;
    gone.splice(gone.indexOf(best), 1);
    const slot = { ...best, lane: onto, phase: best.phase / (best.lane.line.length + offstage(best.lane)) * (onto.line.length + offstage(onto)) };
    kept.add(slot);
    add(slot, 1);
  }
  return [...kept];
}
