import inventory from './fixtures/row-seam-buildings.json';
import type { P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';

type SeamBuilding = { owner: string; rows: string[]; rings: P2[][] };
const buildings: Readonly<Record<string, SeamBuilding | undefined>> = inventory as unknown as Record<string, SeamBuilding>;
const seamRows = new Set(Object.values(inventory).flatMap(building => building.rows));
const footing = Symbol('building footprint within its owner');

/** The mapped roof can span the join. Its footing samples only its owner's ground. */
export function buildingFootprintForFoundation(building: VBuilding & { [footing]?: P2[][] }) {
  return building[footing] ?? building.rings;
}

export function rowSeamBuildings(row: string, pieces: VBuilding[]) {
  if (!seamRows.has(row)) return pieces;
  return pieces.flatMap(piece => {
    const whole = buildings[piece.id];
    if (!whole?.rows.includes(row)) return [piece];
    if (whole.owner !== row) return [];
    return [{ ...piece, rings: whole.rings, [footing]: piece.rings }];
  });
}

/** A published fragment that belongs to a different row's whole building. */
export function buildingTransferred(row: string, id: string) {
  const whole = buildings[id];
  return !!whole?.rows.includes(row) && whole.owner !== row;
}
