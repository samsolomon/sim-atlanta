import { defineConfig, mergeConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import base from '../../vite.config';

// This file is never loaded by the default build. Keep experimental code outside
// the transport fingerprint and assert every instrumentation point against main.
export default defineConfig(env=>{
  const output=process.env.I285_TILES;
  if(!output)throw Error('Provide I285_TILES outside the site');
  return mergeConfig(base(env), {
    test:{include:['scripts/tiles/pack.bake.ts','scripts/tiles/look.test.mjs'],testTimeout:600000},
    plugins:[{
      name:'tile-comparison', enforce:'pre',
      resolveId(id:string){ if(id==='virtual:tile-look')return '\0'+id; },
      load(id:string){if(id==='\0virtual:tile-look')return 'export default '+readFileSync(join(output,'look.json'),'utf8');},
      transform(code:string,id:string) {
        function replace(match:string, text:string) {
          if(code.split(match).length!==2)throw Error('Comparison hook changed: '+match);
          code=code.replace(match,text);
        }
        if(env.mode==='test')return;
        if(id.endsWith('/city/city.ts')){
          replace('if (import.meta.env.DEV) {\n    // Dev-only: frame a camera','if (true) {\n    // Dev-only: frame a camera');
          return code;
        }
        if(!id.endsWith('/city/east-far.ts'))return;
        replace('    strip ??= makeStrip();',`
    const detail = await prepare(row);
    if(disposed || o.signal?.aborted || !wanted.includes(row)){bridge?.dispose();return;}
    strip ??= makeStrip();`);
        replace('    const lamps = form.glows',`    form.masses = combine(form.masses,detail);
    const lamps = form.glows`);
        replace('const trees = (city.trees ?? []).slice(0, city.treeLowCount);',
          "const trees = enabled && row !== 'r16' ? [] : (city.trees ?? []).slice(0, city.treeLowCount);");
        replace("row: string, rail: readonly RowRailRun[]) {","row: string, rail: readonly RowRailRun[], scale?:number) {");
        replace("undefined, FAR.pxPerM[quality]","undefined, scale ?? FAR.pxPerM[quality]");
        replace("    const lamps = form.glows",`
    if(detail.length && (row==='east-s10'||row==='east-s11')){
      const sharp=farMap(city,o.quality,row,rail,1.5);
      sharp.colorSpace=THREE.SRGBColorSpace;
      sharp.anisotropy=4;
      const ground=new THREE.Mesh(farGround(far.area,o.sceneZeroM),groundMaterial(sharp,{value:0},o.sceneZeroM));
      ground.receiveShadow=true;
      ground.visible=false;
      ground.raycast=()=>{};
      group.add(ground);
      form.focus=ground;
    }
    const lamps = form.glows`);
        replace("shown.map(r => r.land)","shown.filter(r=>!r.focus).map(r=>r.land)");
        replace("entry.shown = on;", "entry.shown = on; if(entry.focus) entry.focus.visible=on;");
        replace("function dropLamps(entry: Held) {",`function dropLamps(entry: Held) {
    if(entry.focus){
      const m=entry.focus;
      m.removeFromParent(); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose();
    }`);
        replace('night.value = value;', 'night.value = value; if(strip) shade(strip.masses.geometry,value);');
        replace('farWindows(mesh.geometry, parts);', `{
        farWindows(mesh.geometry, parts);
        if(enabled) bindCrowns(mesh.geometry,parts,night.value);
      }`);
        return "import {bindCrowns,shade} from '../../scripts/tiles/crowns.mjs';\nimport {prepare,combine,enabled} from '../../scripts/tiles/prepare';\n"+code;
      }
    }]
  });
});
