import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { addSection } from '../../square-board/sections';
import { dataRoot, mountRows, stubPage } from '../../terrain/ground-bake.node';
import { GroundSurface } from '../../terrain/surface';
import { brookwoodGrid } from '../brookwood';
import { isWhiteFar, setWhiteFar } from '../far-board';
import { measure } from './driver';

// Same two Driver.validate calls as City, including the second one after
// the North Line and the Station seam have been built but before commitTrees.
it.skipIf(!existsSync(new URL('scene/square-board/r16/context.json',dataRoot)) && process.env.PIPELINE_TESTS !== 'strict')(
  'checks the Low R16 reservation across both mount passes and all seasons', async () => {
    const restore = stubPage(), far = GroundSurface.farLow, white = isWhiteFar();
    const stop = Error('R16 measured');
    try {
      GroundSurface.farLow = true;
      const mounted = await mountRows('low','brookwood-station');
      try {
        for (const floor of [true,false]) for (const trees of ['generic','species','all-species']) {
          location.search = '?slice=0&trees='+trees;
          setWhiteFar(floor);
          let pass = 0;
          await expect(addSection('r16',mounted,'low',new AbortController().signal,{
            eastRows:true,southRows:true,brookwood:async (m,b)=>brookwoodGrid(m,b),
            ready(built) {
              const area = built.get('r16')!;
              const peak = { bytes:0,triangles:0,draws:0 };
              for (let day=0;day<=366;day++) {
                area.setSeason(day);
                const cost = measure(area.group);
                for (const field of ['bytes','triangles','draws'] as const) peak[field] = Math.max(peak[field],cost[field]);
              }
              // The ordinary white floor fits 53 MiB. The coloured
              // fallback needs an enlarged ticket on the second validation.
              const bound = floor ? [41683844,54994516] : [42959088,56269760];
              expect(peak.bytes).toBeLessThanOrEqual(bound[pass]);
              expect(peak.triangles).toBeLessThanOrEqual(pass ? 823525 : 753085);
              expect(peak.draws).toBeLessThanOrEqual(pass ? 102 : 72);
              if (++pass===2) throw stop;
              return undefined;
            },
          })).rejects.toBe(stop);
        }
      } finally { for (const area of mounted.values()) area.dispose(); }
    } finally {
      GroundSurface.farLow=far;
      setWhiteFar(white);
      restore();
    }
  },120000);
