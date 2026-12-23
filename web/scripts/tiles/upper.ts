import { ShapeUtils, Vector2 } from 'three';
import { expand } from './geometry.mjs';

type Sample = [number, number, number, number, number, number];
type Part = [[number, number][], number, number];

/** Premerge the branch's coloured relief and its tall footprints. Coordinate
 * samples are shared at every child edge. Use a terrain-relative base for towers. */
export function upperMesh(samples: Sample[], parts: Part[], box: number[], step: number) {
  const [left, top, right, bottom] = box;
  const unique = new Map(samples.map(p => [p[0]+','+p[2], p]));
  const relief: number[] = [], colors: number[] = [], indices: number[] = [];
  const width = (right-left)/step+1;
  for(let z=top;z<=bottom;z+=step)for(let x=left;x<=right;x+=step){
    const p=unique.get(x+','+z);
    if(!p)throw Error('Gap in relief at '+x+','+z);
    const i=relief.length/3;
    relief.push(x,p[1]/10,z);
    colors.push(p[3],p[4],p[5]);
    if(x>left && z>top) indices.push(i-width-1,i-1,i,i-width-1,i,i-width);
  }
  const buildings=[];
  for(const [ring,height,base] of parts){
    const outline=ring.map(([x,z])=>new Vector2(x,z));
    const roof=ShapeUtils.triangulateShape(outline,[]).flat();
    if(!roof.length)continue;
    const vertices=outline.map(p=>[p.x,base+height,p.y]);
    buildings.push([vertices,base,[104,110,115,147,142,133],roof]);
  }
  return {relief,colors,indices,skyline:expand({buildings,trees:[],roofs:[]})};
}
