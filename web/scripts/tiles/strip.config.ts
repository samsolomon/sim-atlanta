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
    if(id.endsWith('/city/city.ts')){
      replace('placeholder.update(ts);',
        'placeholder.update(ts); if(tilesEnabled)(window as any).strip?.covers.update(stream?.host,placeholder.entries,low);');
      // Keep each original Uint16 index. A merged master plus a mutable
      // draw copy would duplicate indices and can promote them to Uint32.
      replace('file === eastPlaceholder ? p.addBatch(rows) : null',
        'file === eastPlaceholder && !tilesEnabled ? p.addBatch(rows) : null');
      replace('const pointOnBoard = (x: number, z: number) => mosaic?.point(x, z)',
        'const pointOnBoard = (x: number, z: number) => (window as any).strip?.testPoint(x,z) ?? mosaic?.point(x, z)');
      replace('const dy = grid ? targetY(point.x, point.z) - t.y : 0;',
        'const dy = grid ? ((window as any).strip?.height(point.x,point.z) ?? targetY(point.x, point.z)) - t.y : 0;');
      replace('const ty = targetY(tx, tz);','const ty = (window as any).strip?.height(tx,tz) ?? targetY(tx,tz);');
      replace('manualCamera();\n      setView(-bearing,','(window as any).strip?.move(x,z,dist); manualCamera();\n      setView(-bearing,');
      replace('    (window as unknown as Record<string, unknown>).__cityDev =',
        '    (window as any).strip?.connect(scene,quality,geometryBytesForStrip);\n    (window as unknown as Record<string, unknown>).__cityDev =');
      return "import {geometryBytes as geometryBytesForStrip} from '../core/geometry-bytes';\n"+code;
    }
    if(id.endsWith('/city/east-far.ts')){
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
