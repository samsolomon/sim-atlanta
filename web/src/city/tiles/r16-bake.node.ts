import { addSection } from '../../square-board/sections';
import { mountRows, stubPage } from '../../terrain/ground-bake.node';
import { GroundSurface } from '../../terrain/surface';
import { brookwoodGrid } from '../brookwood';
import { isWhiteFar, setWhiteFar } from '../far-board';
import { measure } from './driver';
import { cost } from './selection';

// Visit both Driver.validate calls. After the second, abort before commitTrees
// and undo the private seam so the same Station can serve the next build.
export async function lowR16Peak() {
  const restore = stubPage(), far = GroundSurface.farLow, white = isWhiteFar();
  const stop = Error('R16 measured');
  const peak = cost(0);
  try {
    GroundSurface.farLow = true;
    const mounted = await mountRows('low','brookwood-station');
    try {
      for (const floor of [true,false]) for (const trees of ['generic','species','all-species']) {
        location.search = '?slice=0&trees='+trees;
        setWhiteFar(floor);
        let pass = 0;
        try {
          await addSection('r16',mounted,'low',new AbortController().signal,{
            eastRows:true, southRows:true, brookwood:async (m,b)=>brookwoodGrid(m,b),
            ready(built) {
              const area = built.get('r16')!;
              for (let day=0;day<=366;day++) {
                area.setSeason(day);
                const current = measure(area.group);
                for (const field of ['bytes','triangles','draws'] as const)
                  peak[field] = Math.max(peak[field],current[field]);
              }
              if (++pass===2) throw stop;
              return undefined;
            },
          });
          throw Error('R16 missed its second validation');
        } catch (error) { if (error!==stop) throw error; }
      }
    } finally { for (const area of mounted.values()) area.dispose(); }
    return peak;
  } finally {
    GroundSurface.farLow=far;
    setWhiteFar(white);
    restore();
  }
}
