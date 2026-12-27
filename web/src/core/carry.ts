/**
 * Selection across the Map ↔ City switch (docs/ui-controls-brief.md, "Follow in 3D", Sam 2026-11-24).
 *
 * A selected vehicle survives the switch both ways: Map → City opens City following it, and
 * City → Map keeps its card and centres the map on it. A card with nothing to follow on the other
 * side closes. Pure, so the rules are tested without a renderer.
 */
import { eastRowsOn } from '../city/stream/mode';

/** What is selected: a vehicle by id, or a card with nothing to follow (a crossing, a freight line). */
export type Selection = { kind: 'train' | 'bus' | 'freight'; id: string } | { kind: 'other' } | null;

export type Side = 'map' | 'city';

/**
 * Keep the selection on arrival at `to`, or close it.
 * - Trains and buses are drawn in both views from the same feeds and ids, so they carry both ways.
 * - Freight trains exist only in City (the Map draws freight lines, not trains): a City freight
 *   selection closes on the way to the Map. A Map freight-line card is not a vehicle and closes too.
 * - Buses carry only at the real present (both views draw live buses only then).
 */
export function carries(sel: Selection, to: Side, realTime: boolean): boolean {
  if (!sel || sel.kind === 'other') return false;
  if (sel.kind === 'bus') return realTime;
  if (sel.kind === 'freight') return to === 'city';
  return true;
}

/** City's area in scene metres from Five Points (the 3D button's "3D covers downtown and Midtown"). */
export const CITY_AREA = { minX: -1000, maxX: 1800, minZ: -6500, maxZ: 1100 };

/** The built east rows' footprints (square-board/sections.ts), City's only under ?east=1. */
export const CITY_EAST_AREAS = [
  { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -5700 },
  { minX: 1800, maxX: 3500, minZ: -5700, maxZ: -4900 },
  { minX: 1800, maxX: 3500, minZ: -4900, maxZ: -4100 },
  { minX: 1800, maxX: 3500, minZ: -4100, maxZ: -3300 },
  { minX: 1800, maxX: 3500, minZ: -3300, maxZ: -2500 },
  { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1930 },
  { minX: 1800, maxX: 3500, minZ: -1930, maxZ: -1300 },
  { minX: 1800, maxX: 3500, minZ: -1300, maxZ: -520 },
  { minX: 1800, maxX: 3500, minZ: -520, maxZ: 280 },
  { minX: 1800, maxX: 3500, minZ: 280, maxZ: 1100 },
  { minX: 1800, maxX: 3500, minZ: 1100, maxZ: 1500 },
];

declare const __CITY_STRIP__: boolean;
declare const __CITY_STRIP_MASK__: number[];
// Before the first City, Map can offer the pinned mask. Once City has
// tried it, the last completed scene says whether it can actually land.
let stripAvailable = true;
export function acceptsStrip(minZ: number) {
  return stripAvailable = typeof __CITY_STRIP_MASK__ !== 'undefined' && minZ <= __CITY_STRIP_MASK__[1];
}
export function stripDestination(x: number,z: number) {
  if (typeof __CITY_STRIP_MASK__ === 'undefined') return false;
  const [left,top,right,bottom] = __CITY_STRIP_MASK__;
  return x >= left && x <= right && z >= top && z < bottom;
}
const within = (r: typeof CITY_AREA, x: number, z: number) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

export function inCityArea(x: number, z: number, east = typeof location !== 'undefined' && eastRowsOn(new URLSearchParams(location.search))): boolean {
  if (__CITY_STRIP__ && east && stripAvailable && stripDestination(x,z)) return true;
  return within(CITY_AREA, x, z) || (east && CITY_EAST_AREAS.some(r => within(r, x, z)));
}

/**
 * The card's primary button. In the Map it offers to open City following the vehicle (only when
 * the vehicle is inside City's area, so the follow doesn't end the moment it starts); in City it
 * starts or stops the follow. null hides the button.
 */
export function followLabel(side: Side, following: boolean, inArea: boolean): string | null {
  if (side === 'map') return inArea ? 'Follow in 3D' : null;
  return following ? 'Stop following' : 'Follow';
}
