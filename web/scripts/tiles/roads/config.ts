import { buildFlags } from '../../../build-flags';
import {readFileSync} from 'node:fs';
import {defineConfig} from 'vitest/config';
import {groundBakeCodePlugin} from '../../../ground-bake-code';

export default defineConfig(() => {
  const file = process.env.ROAD_STUDY ?? new URL('../../../../pipeline/prototypes/ga400/study.json',import.meta.url);
  const parity = !!process.env.ROAD_PARITY;
  const fixture = parity ? {ways:{}} : JSON.parse(readFileSync(file,'utf8'));
  return {
    define: buildFlags,
    test: {include: [process.env.GA400_MAINLINE?'scripts/tiles/roads/mainline.study.ts':process.env.GA400_PROOF?'scripts/tiles/roads/proof.study.ts':parity?'scripts/tiles/roads/legacy.study.ts':process.env.GA400_PACKET?'scripts/tiles/roads/overlap.study.ts':'scripts/tiles/roads/roads.study.ts'], testTimeout: 60000},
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
      load(id:string) {
        if(!parity && id.endsWith('/ga400/study.json')) return JSON.stringify(fixture);
        // Replace only the study's input data before the corridor indexes it.
        if(!parity && id.endsWith('/highway-four/east-ways.json')) {
          const east=JSON.parse(readFileSync(id,'utf8'));
          for(const key of Object.keys(fixture.ways)) if(key in east) throw Error('Duplicate motorway '+key);
          return JSON.stringify({...east,...fixture.ways});
        }
      },
    }],
  };
});
