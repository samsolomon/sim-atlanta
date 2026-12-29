import {readFileSync} from 'node:fs';

const TABLE=new URL('../../../pipeline/scripts/tile_ground.json',import.meta.url);

/** The GA 400 cuts leave bare steps up to 10 m high. A production strip build has to wait for their
 * walls, which empty the list. Test modes still build, so the walls can be looked at. */
export function requireWalls(mode:string,unwalled:unknown[]=JSON.parse(readFileSync(TABLE,'utf8')).unwalled){
  if(mode==='production'&&unwalled.length)throw Error('GA 400 cuts without walls: '+JSON.stringify(unwalled));
}
