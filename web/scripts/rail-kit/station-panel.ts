import { platformSection } from '../../src/city/platform-section';
import type { StationTrack } from '../../src/city/station-track';
import type { PhysicalPlatform } from '../../src/model/platforms';
import { CAR_FLOOR, CAR_GAP, CAR_LENGTH, CAR_WIDTH, CQ400_DOORS } from '../../src/vignette/cq400';

export interface Platform extends PhysicalPlatform {
  bounds: [number, number];
  start: number;
  end: number;
}
export interface StationPanel {
  track: Pick<StationTrack, 'point' | 'length'>;
  offsets: Record<string, number>;
  platforms: Platform[];
  halfWidth: number;
  cutDepth: number;
  soffit: number;
  cover?: [number, number];
  accessPlatform?: string;
  canopy?: { underside: number; bay: number };
}

export const gap = .13, rail = .07, floor = rail + CAR_FLOOR;
const lip = CAR_WIDTH / 2 + gap;
export function sections(panel: StationPanel) {
  const { track, offsets, platforms, halfWidth, cutDepth, soffit, cover } = panel;
  function span(lo: number, hi: number) {
    if (!(lo >= 0 && hi > lo && hi <= track.length)) throw Error('Invalid station span');
  }
  if (![track.length, halfWidth, cutDepth, soffit].every(Number.isFinite) ||
      !(cutDepth >= 0 && soffit >= 4.9 && halfWidth > 0)) throw Error('Invalid station clearance');
  if (panel.canopy && (!(panel.canopy.underside >= 4.3 && panel.canopy.underside <= 8) ||
      !(panel.canopy.bay >= 3 && panel.canopy.bay <= 20))) throw Error('Invalid canopy');
  if (cover) {
    span(...cover);
    if (cover[1] - cover[0] < 18 || Math.abs(cutDepth - soffit - .65) > 1e-6)
      throw Error('Deck requires supported portals at street level');
  }
  const centres = Object.values(offsets).sort((a, b) => a - b);
  if (!centres.length || !platforms.length || centres.some((v, i) =>
    !Number.isFinite(v) || Math.abs(v) + lip + (cover ? .56 : 0) > halfWidth || (i > 0 && v - centres[i - 1] < 2 * lip)))
    throw Error('Track clearance');
  const slabs = platforms.map(p => {
    span(p.start, p.end);
    const { min, max, lips } = platformSection(p, p.bounds, offsets, lip);
    if (min < -halfWidth + (cover ? .56 : 0) || max > halfWidth - (cover ? .56 : 0) ||
        max - min < (p.id === panel.accessPlatform ? 4 : 2) ||
        centres.some(v => v + lip > min + 1e-6 && v - lip < max - 1e-6))
      throw Error('Platform clearance');
    return { ...p, min, max, lips };
  });
  for (const [i, s] of slabs.entries()) for (const other of slabs.slice(i + 1)) {
    if (s.id === other.id || (s.start < other.end && other.start < s.end &&
        s.min < other.max && other.min < s.max)) throw Error('Overlapping platforms');
  }
  const landing = slabs.find(s => s.id === panel.accessPlatform);
  if (cover && (!landing || landing.start > cover[0] || landing.end < cover[1]))
    throw Error('Access must land within the platform');
  return slabs;
}

// Follow the station's positive axis. Reversing train travel leaves
// physical lips in place and swaps each car's leading and trailing ends.
export function dwell(panel: StationPanel, platform: string, trackId: string,
  stop: number, direction: 1 | -1, count: number) {
  const slab = sections(panel).find(p => p.id === platform);
  if (!slab || !slab.edges.some(e => e.trackId === trackId)) throw Error('No boarding face');
  if (!Number.isInteger(count) || count < 2 || count > 8 || !Number.isFinite(stop)) throw Error('Invalid consist');
  const half = (count * CAR_LENGTH + (count - 1) * CAR_GAP) / 2;
  if (stop - half < slab.start || stop + half > slab.end) throw Error('Short berth');
  return Array.from({ length: count }, (_, i) => {
    const cab = i === 0 || i === count - 1;
    const sign = i === count - 1 ? -direction : direction;
    const s = stop + direction * ((count - 1) / 2 - i) * (CAR_LENGTH + CAR_GAP);
    const p = panel.track.point(s), v = panel.offsets[trackId];
    const doors = (cab ? CQ400_DOORS.cab : CQ400_DOORS.middle).map(d => s + sign * d);
    return { cab, doors, s, x: p.x - p.dz * v, y: p.bedY + rail, z: p.z + p.dx * v,
      angle: Math.atan2(sign * p.dx, sign * p.dz) };
  });
}
