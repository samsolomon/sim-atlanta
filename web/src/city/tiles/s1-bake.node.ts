import { addSection, type Area, type Board } from '../../square-board/sections';
import { stubPage } from '../../terrain/ground-bake.node';
import { GroundSurface } from '../../terrain/surface';
import { isWhiteFar, setWhiteFar } from '../far-board';
import { measure } from './driver';

// The sole neighbor of S1 is R16. Free S1 never joins S2. Stop at
// Driver.validate, before commitTrees transfers instances into City.
// Sliced builds call the same seeded seasonSteps for their initial day.
export async function freeS1Peak() {
  const restore = stubPage(), far = GroundSurface.farLow, white = isWhiteFar();
  const peak = { triangles: 0, draws: 0, bytes: 0 };
  try {
    GroundSurface.farLow = true;
    for (const floor of [true,false]) for (const trees of ['generic','species','all-species']) {
      location.search = '?slice=0&trees='+trees;
      setWhiteFar(floor);
      const mounted = new Map<Board, Area>([['downtown',{ bottomY: -140 } as Area]]);
      const stop = new Error('Measured S1');
      try {
        await addSection('east-s1',mounted,'low',new AbortController().signal,{
          eastRows: true, southRows: true,
          ready: built => {
            const area = built.get('east-s1')!;
            for (let day=0;day<=366;day++) {
              area.setSeason(day);
              const cost = measure(area.group);
              peak.triangles = Math.max(peak.triangles,cost.triangles);
              peak.draws = Math.max(peak.draws,cost.draws);
              peak.bytes = Math.max(peak.bytes,cost.bytes);
            }
            throw stop;
          },
        });
        throw Error('S1 never reached validation');
      } catch (e) { if (e !== stop) throw e; }
    }
    return peak;
  } finally {
    GroundSurface.farLow = far;
    setWhiteFar(white);
    restore();
  }
}
