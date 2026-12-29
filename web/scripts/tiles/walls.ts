import {readFileSync} from 'node:fs';

const TABLE=new URL('../../../pipeline/scripts/tile_ground.json',import.meta.url);
const GATE=new URL('../../../pipeline/scripts/tile_gate.json',import.meta.url);

/** Crossings of GA 400 not drawn yet, and roads that stop in mid-air. The strip stays shut until both are empty. */
export function missing(){
  const {crossings,openEnds}=JSON.parse(readFileSync(GATE,'utf8')) as {crossings:{name:string;drawn:boolean}[];openEnds:{name:string}[]};
  return [...crossings.filter(c=>!c.drawn),...openEnds].map(c=>c.name);
}

/** The GA 400 cuts leave bare steps up to 10 m high. A production strip build has to wait for their
 * walls, which empty the list, and for everything in tile_gate.json. Test modes still build, so the walls can be looked at. */
export function requireWalls(mode:string,unwalled:unknown[]=JSON.parse(readFileSync(TABLE,'utf8')).unwalled,undrawn:string[]=missing()){
  if(mode==='production'&&unwalled.length)throw Error('GA 400 cuts without walls: '+JSON.stringify(unwalled));
  if(mode==='production'&&undrawn.length)throw Error('The strip is not ready to open. Missing: '+undrawn.join('; '));
}
