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
        if (id.endsWith('/terrain/connector-corridor.ts') || id.endsWith('/terrain/connector-paint.ts'))
          return roadInputs(code,id,fixture.ways);
      },
    }],
  };
});
