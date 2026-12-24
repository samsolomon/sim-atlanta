// Optional study build. Only scripted camera targets can leave the original board.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import cfg from './config';

export default (env:any)=>{
  const base:any=cfg(env);
  const dir=process.env.I285_STRIP!;
  const release=JSON.parse(readFileSync(join(dir,'strip.json'),'utf8'));
  base.plugins.push({name:'strip-study',enforce:'pre',transform(code:string,id:string){
    function replace(a:string,b:string){
      if(code.split(a).length!==2)throw Error('Strip comparison anchor changed: '+a);
      code=code.replace(a,b);
    }
    if(id.endsWith('/tiles/session.ts')){
      return code+'\nimport {study} from "./strip.mjs"; study(ledger,'+JSON.stringify(release)+');';
    }
    if(id.endsWith('/city/city.ts')){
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
      replace('    return { texture, land, masses };',
        '    (window as any).strip?.materials(land.material,masses.material); return { texture, land, masses };');
      return code;
    }
  }});
  return base;
};
