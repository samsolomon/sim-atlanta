/** The Inman Park Village blocks on row east-s8: their heights and finishes, in one place. */
import type { VBuilding } from '../vignette/world';
import type { Ground } from './inman-kit';
import { steelFinish, steelHeight, steelId } from './north-highland-steel';

const heights: Record<string, number> = { [steelId]: steelHeight };

/** OSM gives storeys, not metres; these blocks stand taller where their streets fall away. */
export function inmanBuildings(buildings: VBuilding[]): VBuilding[] {
  return buildings.map(b => heights[b.id] ? { ...b, h: heights[b.id], hTier: 'inferred' as const } : b);
}

export function inmanFinish(high: boolean, ground: Ground) {
  return (b: VBuilding) => b.id === steelId ? steelFinish(b, high, ground) : undefined;
}
