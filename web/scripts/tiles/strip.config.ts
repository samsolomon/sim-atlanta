// Optional study build. Only scripted camera targets can leave the original board.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import cfg from './config';

export default (env:any)=>{
  const base:any=cfg(env);
  const dir=process.env.I285_STRIP!;
  const release=JSON.parse(readFileSync(join(dir,'strip.json'),'utf8'));
  const {coverage}=JSON.parse(readFileSync(join(process.env.I285_TILES!,'look.json'),'utf8'));
  if(!coverage.separateBytes||!coverage.separateDraws)throw Error('Rebake placeholder costs');
  base.plugins.push({name:'strip-study',enforce:'pre',transform(code:string,id:string){
    function replace(a:string,b:string){
      if(code.split(a).length!==2)throw Error('Strip comparison anchor changed: '+a);
      code=code.replace(a,b);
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
      // A look south still sees the old footprint. Do not queue its near
      // build again immediately after the handover.
      replace('    for (const direction of requested) {',`    for (const direction of requested) {
      if(direction==='r16'&&(window as any).strip?.yieldR16)continue;`);
      return code;
    }
    if(id.endsWith('/tiles/selection.ts')){
      replace('    return this.host.needed(id)||',`    if(id==='r16'&&(window as any).strip?.yieldR16&&!this.host.needed(id))
      return !this.host.r16Ready();
    return this.host.needed(id)||`);
      return code;
    }
    if(id.endsWith('/city/city.ts')){
      // Exercise City's public lookAt in the study, independently of __setView.
      replace('  return {\n    pause: pauseRendering,',
        '  return (window as any).__studyCity = {\n    pause: pauseRendering,');
      replace('    pause: pauseRendering,',
        '    placeholderVisible: (id:string) => !!placeholder?.entries.get(id)?.visible, pause: pauseRendering,');
      replace('placeholder.update(ts);',
        'placeholder.update(ts); if(tilesEnabled)(window as any).strip?.covers.update(stream?.host,placeholder.entries,low);');
      // Expose backing status only in the strip study.
      replace('    needed: id => mosaic.holds(id as never),',`    pendingTarget: () => mosaic.pendingTarget,
    farUnavailable: (id:string) => eastFar?.unavailable(id),
    farReady: (id:string) => eastFar?.rows.includes(id),
    r16Ready: () => eastFar?.rows.includes('r16'),
    needed: id => mosaic.holds(id as never),`);
      // Keep each original Uint16 index. A merged master plus a mutable
      // draw copy would duplicate indices and can promote them to Uint32.
      replace('file === eastPlaceholder ? p.addBatch(rows) : null',
        'file === eastPlaceholder && !tilesEnabled ? p.addBatch(rows) : null');
      replace('const pointOnBoard = (x: number, z: number) => mosaic?.point(x, z)',
        `const onFarR16 = (x:number,z:number) => {
        const r=square?.boardBounds.r16;
        return tilesEnabled && r && z>=r.minZ && z<=r.maxZ && x>=r.minX && x<=r.maxX && eastFar?.shows('r16');
      };
      const pointOnBoard = (x: number, z: number) => onFarR16(x,z) ? {x,z} :
        (window as any).strip?.testPoint(x,z) ?? mosaic?.point(x, z)`);
      // On the return trip the mounted-board clamp would jump 800 m
      // south until R16 rebuilt. Its far ground already covers that point.
      replace('const targetY = (x: number, z: number) => deckY(x, z)',
        'const targetY = (x: number, z: number) => (onFarR16(x,z)?placeholder?.groundAt(x,z):null) ?? deckY(x, z)');
      replace('const dy = grid ? targetY(point.x, point.z) - t.y : 0;',
        'const dy = grid ? ((window as any).strip?.height(point.x,point.z) ?? targetY(point.x, point.z)) - t.y : 0;');
      replace('const ty = targetY(tx, tz);','const ty = (window as any).strip?.height(tx,tz) ?? targetY(tx,tz);');
      // A scripted jump cancels the previous destination. Remember the new
      // one just like a camera link, before controls clamp it to mounted land.
      replace('manualCamera();\n      setView(-bearing,',`(window as any).strip?.move(x,z,dist); manualCamera();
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
      replace('    group,\n    /** City', `    group,
    unavailable(id:string) {
      const state = inputs.get(id);
      return failed.has(id) ? !state || state.retries >= 1 : (state?.retries ?? 0) >= 2;
    },
    /** City`);
      // Bound the pending S1 detail reservation even if the initial fetch hangs.
      replace("if (row === 'r16' || state.retries)", "if (row === 'r16' || state.retries || (enabled && row === 'east-s1'))");
      // The first far material unlocks the 36 parents. At the S1 opening
      // near builds can stay busy for seconds after the row is visible.
      // Consume the opportunity even on an idle tick or a withdrawn load.
      replace('if (view.busy && !early) return;',
        'const opening = (window as any).strip?.takeOpening(row); if (view.busy && !early && !opening) return;');
      replace('    return { texture, land, masses };',
        '    (window as any).strip?.materials(land.material,masses.material); return { texture, land, masses };');
      return code;
    }
  }});
  return base;
};
