import {readFileSync} from 'node:fs';
import {defineConfig} from 'vitest/config';
import {groundBakeCodePlugin} from '../../../ground-bake-code';

// Separate process only. The corridor resolves owners and builds spatial indexes
// during module initialization, so late mutation would leave stale paint and piers.
export function roadInputs(code: string, id: string, ways: Record<string, unknown>) {
  function patch(anchor: string, replacement: string) {
    if (code.split(anchor).length !== 2) throw Error('Road kit hook changed: ' + anchor);
    code = code.replace(anchor, () => replacement);
  }
  if (id.endsWith('/terrain/connector-corridor.ts')) {
    const legacy = '{ ...downtownWays, ...midtownWays, ...eastWays }';
    patch('const rawWays = ' + legacy + ';', `
      const legacy = ${legacy};
      const strip = ${JSON.stringify(ways)};
      for (const key of Object.keys(strip)) if (key in legacy) throw Error('Duplicate motorway ' + key);
      const rawWays = {...legacy, ...strip};`);
  }
  if (id.endsWith('/terrain/sidewalk-decks.ts')) {
    // A measured deck with two inferred sidewalk bands can use the
    // existing bank-to-bank matcher. The shipped gate only tries inferred decks.
    patch('&& !r.deckNavd88M && !r.deckWeight).flatMap(run => {',
          '&& (!r.deckNavd88M || r.way === 96433091) && !r.deckWeight).flatMap(run => {');
  }
  if (id.endsWith('/terrain/transport.ts')) {
    patch("data.rail.filter(r => r.kind === 'ground'));",
          "city.studyRail ?? data.rail.filter(r => r.kind === 'ground'));");
    // Share the narrowing shoulder before either slab has room for a wall.
    patch('const f = uncovered(row, .5 - off/travelWidth);',
          'const f = uncovered(row, .5 - (run.goreOffset?.(row,off) ?? off)/travelWidth);');
    patch('const run_ = wallRuns[side];',`
      if (run.sharedShoulder?.(a,b,side)) {
        sharedOpen[side]=true;
        flushWall(side);
        return;
      }
      const run_ = wallRuns[side];`);
    // Retain the outer roadside guard across I-85's transition to fill.
    patch('if (above(a) < 1 && above(b) < 1)',
          'if (!(run.way===369529909 && side===1) && above(a) < 1 && above(b) < 1)');
    // Outside the fused median the two I-85 slabs are separate. A lane on
    // the opposite slab cannot open a wall just because it lies within reach.
    patch('if (besideLanes) for (const distance of run.deckSurface',
          'if (besideLanes && !run.separateEdge?.(a,b,side)) for (const distance of run.deckSurface');
  }
  if (id.endsWith('/terrain/connector-paint.ts')) {
    patch("      'downtown',", "      'downtown', 'strip-study',");
  }
  return code;
}

export default defineConfig(() => {
  const file = process.env.ROAD_STUDY;
  const parity = !!process.env.ROAD_PARITY;
  if (!parity && !file) throw Error('Set ROAD_STUDY to the test fixture');
  const fixture = parity ? {ways:{}} : JSON.parse(readFileSync(file!,'utf8'));
  return {
    test: {include: [parity?'scripts/tiles/roads/legacy.study.ts':'scripts/tiles/roads/roads.study.ts'], testTimeout: 60000},
    server: {host:'127.0.0.1', port:5487, strictPort:true},
    plugins: [groundBakeCodePlugin(), {
      name:'strip-road-study', enforce:'pre' as const,
      // Keep this page out of the default Vite dependency scan.
      configureServer(server) {
        server.middlewares.use((req,res,next)=>{
          if (req.url?.split('?')[0] !== '/scripts/tiles/roads/') return next();
          res.setHeader('Content-Type','text/html');
          res.end(readFileSync(new URL('./index.html.in',import.meta.url)));
        });
      },
      resolveId(id:string) { if(id==='virtual:roads') return '\0'+id; },
      load(id:string) { if(id==='\0virtual:roads') return 'export default '+JSON.stringify(fixture); },
      transform(code:string,id:string) {
        if (process.env.ROAD_CONTROL==='1') return;
        if (id.includes('/terrain/'))
          return roadInputs(code,id,fixture.ways);
      },
    }],
  };
});
