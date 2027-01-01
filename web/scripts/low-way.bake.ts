import { terminalTriangles } from '../src/city/tiles/atlanta-terminal';
import { stationFarAllowance } from '../src/city/tiles/station-mount';
import { farApproachTriangles } from '../src/city/tiles/north-detail';
import { expect, it } from 'vitest';
import { armourCost } from '../src/city/tiles/armour-draw';
import { packedLowWayCost } from '../src/city/tiles/bridge';
import { wayTriangles } from '../src/city/tiles/north-batches';
import { northWay } from '../src/city/tiles/north-way';
import { cost, Selection } from '../src/city/tiles/selection';

it('keeps the entire joined Low rail index inside the shared ticket in either R16 order', () => {
  const options = {tier:'low'} as const;
  const allowance = cost(0,terminalTriangles.low + wayTriangles + farApproachTriangles + stationFarAllowance.low + armourCost(options).triangles);
  const ledger = new Selection('low');
  const way = northWay(options,'low',undefined,ledger);
  try {
    for (const first of [false,true]) {
      way.setR16(first);
      const ticket = packedLowWayCost(allowance,way);
      expect(allowance.triangles-ticket.triangles).toBeGreaterThanOrEqual(466 + stationFarAllowance.low - 210);
      for (const present of [first,!first,first]) {
        way.setR16(present);
        const g = way.mesh.geometry;
        expect(g.index!.count).toBe(ticket.triangles*3);
        expect(g.drawRange.count).toBeLessThanOrEqual(ticket.triangles*3);
      }
    }
  } finally { way.dispose(); ledger.dispose(); }
});
