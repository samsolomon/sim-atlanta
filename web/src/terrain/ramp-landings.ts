import profiles from './ramp-landings.json';
import type { P2 } from '../vignette/geom';
import type { TerrainCity, TransportRun } from './transport-data';

export interface RampLandingPiece {
  /** All heights share City's scene datum. Coordinates follow directed travel. */
  rows: [x: number, z: number, elevationNavd88M: number][];
  link: boolean;
  toe?: 0 | 1;
}

export type RampLandingPlan = Record<string, RampLandingPiece[]>;

/** Promote the landing intervals before the board paints its pavement. The same
 * TransportRun owns the tread, fascia, piers and the heights sampled by cars. */
export function applyRampLandings(city: TerrainCity, plan: RampLandingPlan = profiles as unknown as RampLandingPlan) {
  const data = city.terrainTransport;
  const pieces = plan[String((city as { name?: string }).name)];
  if (!data || !pieces?.length || data.roads.some(run => run.rampApproach)) return;
  for (const { rows, link, toe } of pieces) {
    const pts = rows.map(([x, z]): P2 => [x, z]);
    const run: TransportRun = {
      kind: 'bridge', cls: 'motorway', sub: link ? 'link' : undefined,
      pts, sourceAxis: pts, deckNavd88M: rows.map(row => row[2]),
      rampApproach: true,
    };
    if (toe !== undefined) {
      const end = toe === 0 ? 0 : pts.length - 1;
      run.rampToe = toe === 0 ? 'start' : 'end';
      run.deckWeight = pts.map((_, index) => index === end ? 0 : 1);
    }
    data.roads.push(run);
  }
}
