import { defineConfig, mergeConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {replacement} from './replacement';
import base from '../../vite.config';

// This file is never loaded by the default build. Keep experimental code outside
// the transport fingerprint and assert every instrumentation point against main.
export default defineConfig(env=>{
  const output=process.env.I285_TILES;
  if(!output)throw Error('Provide I285_TILES outside the site');
  return mergeConfig(base(env), {
    test:{include:['scripts/tiles/pack.bake.ts','scripts/tiles/*.test.mjs'],testTimeout:600000},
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
        const imports=replacement(id,replace);
        if(imports){
          code="import {enabled as tilesEnabled} from '../../scripts/tiles/session';"+imports+"\n"+code;
          if(!id.endsWith('/city/city.ts'))return code;
        }
        if(id.endsWith('/city/city.ts')){
          replace('if (import.meta.env.DEV) {\n    // Dev-only: frame a camera','if (true) {\n    // Dev-only: frame a camera');
          replace('if (!holdEast) eastFar?.tick(ts);', `
      sampleView(camera,controls.target,renderer,!!traffic || !trafficOptions,quality);
      if (!holdEast) eastFar?.tick(ts);`);
          replace("perf.phase('city:first-frame');", "perf.phase('city:first-frame'); void (whiteModel?.revealed ?? Promise.resolve()).then(colour);");
          replace('  installGlassFloor(glassFloorStrength(', '  selectTier(quality);\n  installGlassFloor(glassFloorStrength(');
          return "import {selectTier,colour,sampleView} from '../../scripts/tiles/session';\n"+code;
        }
        if(!id.endsWith('/city/east-far.ts'))return;
        replace('  async function load(row: string) {',`
  function load(row:string){return loadReserved(row,token=>loadRow(row,token));}
  async function loadRow(row:string,token:any) {`);
        replace('    strip ??= makeStrip();',`
    const prepared = await prepare(row,token);
    if(disposed || o.signal?.aborted || !wanted.includes(row)){bridge?.dispose();return;}
    if(held.has(row)&&!prepared.parts){bridge?.dispose();return;}
    strip ??= makeStrip();`);
        replace('    const lamps = form.glows',`    const detail=publish(row,token,prepared,form.land);\n    const coarseMasses = form.masses;\n    form.masses = combine(form.masses,detail);
    const lamps = form.glows`);
        replace('const trees = city.trees ?? [], count =',
          "const trees = scale && hasDetail(row) ? [] : city.trees ?? [], count =");
        replace("pixels = farPixels(city.bounds, city.bounds, FAR.pxPerM[quality]), deck?: typeof onFarDeck) {",
          "pixels = farPixels(city.bounds, city.bounds, FAR.pxPerM[quality]), deck?: typeof onFarDeck, scale?:number) {");
        replace("undefined, pixels);","undefined, scale ?? pixels);");
        replace("    const lamps = form.glows",`
    if(detail.length && (row==='east-s10'||row==='east-s11')){
      const sharp=farMap(city,o.quality,row,rail,day,undefined,viaduct?.onFarDeck,1.5).texture;
      sharp.colorSpace=THREE.SRGBColorSpace;
      sharp.anisotropy=4;
      const ground=new THREE.Mesh(farGround(far.area,o.sceneZeroM),groundMaterial(sharp,{value:0},o.sceneZeroM));
      ground.receiveShadow=true;
      ground.visible=false;
      ground.raycast=()=>{};
      observePrograms(ground); group.add(ground);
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
        replace('wanted = farRows(view, new Set(held.keys()));',
          'wanted = rankRows(farRows(view,new Set(held.keys())),view.visible,view.built);');
        replace('    held.set(row, { ...form, paint, lamps, railGround, shown: false });',`
    const entry={ ...form, paint, lamps, railGround, shown: false };
    const previous=held.get(row);
    if(previous)dropLamps(previous);
    held.set(row,entry);
    if(previous?.shown){ show(row,entry,true); rebuild(); }
    if(detail.length)backing(row,()=>{
      entry.masses.dispose();
      entry.masses=coarseMasses;
      if(entry.focus){
        const m=entry.focus;
        m.removeFromParent(); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose();
        entry.focus=undefined;
      }
      if(entry.shown)rebuild();
    });`);
        replace("const row = wanted.find(id => !held.has(id) && !failed.has(id) && !(id === 'r16' && preparing));",
          "const row = wanted.find(id => !held.has(id) && !failed.has(id) && !(id === 'r16' && preparing)) ?? wanted.find(id=>!failed.has(id)&&refine(id,view,FAR.orbitM));");
        replace('    group.add(land, masses);','    observePrograms(land); observePrograms(masses); group.add(land, masses);');
        replace('held.clear();','for(const row of held.keys())forgetDetail(row); held.clear();');
        replace('held.delete(row);','held.delete(row); forgetDetail(row);');
        replace('if (dirty) rebuild();\n      if (now', 'if (dirty) rebuild();\n      if(strip){updateCells(strip.masses.geometry);if(enabled)shade(strip.masses.geometry,night.value);}\n      if (now');
        replace('night.value = value;', 'night.value = value; if(strip) shade(strip.masses.geometry,value);');
        replace('farWindows(mesh.geometry, parts);', `{
        farWindows(mesh.geometry, parts);
        if(enabled){cells(mesh.geometry,parts); bindCrowns(mesh.geometry,parts,night.value);}
      }`);
        return "import {cells} from '../../scripts/tiles/cells.mjs';\nimport {observePrograms,refine,rankRows,backing,hasDetail,forget as forgetDetail,updateCells} from '../../scripts/tiles/session';\nimport {bindCrowns,shade} from '../../scripts/tiles/crowns.mjs';\nimport {loadReserved,prepare,publish,combine,enabled} from '../../scripts/tiles/prepare';\n"+code;
      }
    }]
  });
});
