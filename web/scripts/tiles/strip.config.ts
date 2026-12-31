import { stripTiming } from './timing';
// The optional study supplies the strip adapter.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import cfg from './config';

export default (env:any)=>{
  const base:any=cfg(env);
  base.define = {...base.define, __CITY_STRIP__: true};
  const dir=process.env.I285_STRIP!;
  const release=JSON.parse(readFileSync(join(dir,'strip.json'),'utf8'));
  const {coverage}=JSON.parse(readFileSync(join(process.env.I285_TILES!,'look.json'),'utf8'));
  if(!coverage.separateBytes||!coverage.separateDraws)throw Error('Rebake placeholder costs');
  base.plugins.push({name:'strip-study',enforce:'pre',transform(code:string,id:string){
    function replace(a:string,b:string){
      if(code.split(a).length!==2)throw Error('Strip comparison anchor changed: '+a);
      code=code.replace(a,b);
    }
    if(env.mode==='camera-test'&&id.endsWith('/tiles/strip.mjs')){
      // Reproject from the displayed camera without consulting the selection cache.
      replace('get scene(){return scene;}',`get scene(){return scene;},
        groundCheck(){
          return visibleGround(camera,index,parents,true).map(({row:{key},share})=>({
            key,share,parent:parents.get(key).visible,child:live.has(key),far:!!standby.get(key)?.published
          }));
        }`);
      return code;
    }
    if(id.endsWith('/tiles/session.ts')){
      replace('bytes:manifest.coverage.bytes,triangles:manifest.coverage.triangles,draws:16',
        'bytes:manifest.coverage.separateBytes,triangles:manifest.coverage.triangles,draws:manifest.coverage.separateDraws');
      return code+'\nimport {study} from "./strip.mjs"; study(ledger,'+JSON.stringify(release)+');';
    }
    if(id.endsWith('/city/placeholder.ts')){
      replace('get ids() { return [...meshes.keys()]; }','entries: meshes, get ids() { return [...meshes.keys()]; }');
      return code;
    }
    if(id.endsWith('/city/square-mosaic.ts')){
      // A look south still sees the old footprint. Suppress that prefetch,
      // but lookAt asks for its destination before the observer sees the
      // new camera. Skipping this request leaves no ticket to retry at rest.
      replace('    for (const direction of requested) {',`    for (const direction of requested) {
      if(direction==='r16'&&(window as any).strip?.yieldR16&&
        !(this.wanted&&inside(bounds.r16,this.wanted.x,this.wanted.z)))continue;`);
      return code;
    }
    if(id.endsWith('/city/city.ts')){
      // Exercise City's public lookAt in the study, independently of __setView.
      replace('  const cityView: CityView = {\n    pause: pauseRendering,',
        '  const cityView = (window as any).__studyCity = {\n    pause: pauseRendering,');
      replace('    pause: pauseRendering,',
        '    placeholderVisible: (id:string) => !!placeholder?.entries.get(id)?.visible, pause: pauseRendering,');
      if(env.mode==='camera-test'){
        // Feed a simulated fix through real bounds, Follow and manual takeover.
        replace('pause: pauseRendering,', 'follow: options.follow, pause: pauseRendering,');
        const locate='function locate(v: Followed, states: ReturnType<typeof options.trains>): (Fix & { cabBeyondStation?: boolean }) | null {';
        replace(locate,locate+"\n    if(v.id==='study-train')return (window as any).simulatedFix ?? null;");
      }
      replace('placeholder.update(ts);',
        'placeholder.update(ts); if(tilesEnabled)(window as any).strip?.covers.update(stream?.host,placeholder.entries,low);');
      // Expose backing status only in the strip study.
      replace('    needed: id => mosaic.holds(id as never),',`    pendingTarget: () => mosaic.pendingTarget,
    farUnavailable: (id:string) => eastFar?.unavailable(id),
    farReady: (id:string) => eastFar?.rows.includes(id),
    yieldR16: () => (window as any).strip?.yieldR16,
    r16Ready: () => eastFar?.rows.includes('r16'),
    needed: id => mosaic.holds(id as never),`);
      // Keep each original Uint16 index. A merged master plus a mutable
      // draw copy would duplicate indices and can promote them to Uint32.
      replace('file === eastPlaceholder ? p.addBatch(rows) : null',
        'file === eastPlaceholder && !tilesEnabled ? p.addBatch(rows) : null');
      // A scripted jump cancels the previous destination. Remember the new
      // one just like a camera link, before controls clamp it to mounted land.
      replace('manualCamera();\n      setView(-bearing,',`manualCamera();
      const r=square?.boardBounds.r16;
      if(tilesEnabled && r && x>=r.minX && x<r.maxX && z>=r.minZ && z<=r.maxZ)
        mosaic?.remember(x,z);
      setView(-bearing,`);
      replace('    (window as unknown as Record<string, unknown>).__cityDev =',
        '    (window as any).strip?.connect(scene,quality,geometryBytesForStrip,camera);\n    (window as unknown as Record<string, unknown>).__cityDev =');
      return "import {geometryBytes as geometryBytesForStrip} from '../core/geometry-bytes';\n"+code;
    }
    if(id.endsWith('/city/east-far.ts')){
      // Give colour one retry before yielding to the plain backing. Later
      // retries keep running even after the destination is reachable.
      replace('    /** City\'s darkness,', `
    unavailable(id:string) {
      const state = inputs.get(id);
      return failed.has(id) ? !state || state.retries >= 1 : (state?.retries ?? 0) >= 2;
    },
    /** City's darkness,`);
      // Bound the pending S1 detail reservation even if the initial fetch hangs.
      replace("if (row === 'r16' || state.retries", "if (row === 'r16' || state.retries || (enabled && row === 'east-s1')");
      // The first far material unlocks the 36 parents. At the S1 opening
      // near builds can stay busy for seconds after the row is visible.
      // Consume the opportunity even on an idle tick or a withdrawn load.
      replace('const opening = __CITY_STRIP__ && o.bridge?.takeOpening(row);',
        'const opening = (window as any).strip?.takeOpening(row);');
      replace('    return { texture, land, masses };',
        '    (window as any).strip?.materials(land.material,masses.material); return { texture, land, masses };');
      return code;
    }
  }});
  base.plugins.push(stripTiming());
  return base;
};
