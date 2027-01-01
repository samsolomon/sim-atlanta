import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// CI has no WebGL. Guard the call site as well as the Bridge behaviour:
// a held train has no frame callback, so this must run before the hold.
it('feeds active train and Norcross fixes and R16 bounds to the strip before testing the hold', () => {
  const city = readFileSync(new URL('../city.ts',import.meta.url),'utf8');
  const start = city.indexOf('const stripTrain =');
  const end = city.indexOf('const waitForStrip =',start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const wiring = city.slice(start,end).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|\s+/g,'');
  expect(wiring).toContain("norcross||fix?.routeId==='amtrak:route:Crescent'");
  expect(wiring).toContain("if(__CITY_STRIP__&&bridge&&square)bridge.followTrain(options.follow?.active&&(followed?.kind==='train'||norcross)?fix:null,square.boardBounds.r16)");
});
