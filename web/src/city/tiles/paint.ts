import * as THREE from 'three';
import type { PlaceholderAreaData } from '../placeholder-data';
export type CoverStyle = { ground?: Uint8Array; paint?: Uint8Array };

declare const __CITY_STRIP__: boolean;

// Keep the RGB bytes, never the larger JSON strings, through row remounts.
export function decodeStyles(input: Record<string, { ground?: string; paint?: string }>) {
  const decode = (s?: string) => s ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : undefined;
  const styles: Record<string, CoverStyle> = {};
  for (const [id, style] of Object.entries(input))
    styles[id] = { ground: decode(style.ground), paint: decode(style.paint) };
  return styles;
}

const linear = __CITY_STRIP__ || import.meta.env.MODE === 'test' ? Array.from({length:256},(_,i)=>{
  const v=i/255;
  return Math.round(255*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4));
}) : [];

// The native geometry stores ground, skirt, rings and deck quads in that order.
// Preserve the indices and draw ranges, including independently hidden areas.
export function paintCover(g:THREE.BufferGeometry,d:Pick<PlaceholderAreaData,'area'|'ringN'|'y'>,normals:boolean, style?: CoverStyle){

  const colors=new Uint8Array(g.attributes.position.count*3);
  const {cols,rows}=d.area.ground;
  let offset=0;
  const fill=(n:number,rgb:ArrayLike<number>)=>{
    if(n<0 || !Number.isInteger(n))throw Error("Invalid cover range");
    while(n--){colors.set(rgb,offset);offset+=3;}
  };
  const rim: { tint: number[]; massStart: number } | undefined = g.userData.rim;
  const massStart = rim?.massStart ?? cols*rows + (2*cols+2*rows-4)*(normals?4:1);
  if(cols&&rows&&style?.ground){
    const paint=style.ground;
    if(paint.length!==cols*rows*3)throw Error('Coverage grid mismatch');
    for(const v of paint)colors[offset++]=linear[v];
    if (rim) for (const i of rim.tint) fill(1,colors.subarray(3*i,3*i+3));
    fill(massStart-offset/3,[61,53,42]);
  }
  else if (cols && rows) fill(massStart,[110,120,86]);
  const walls=style?.paint;
  if(walls&&walls.length!==d.ringN.length*6)throw Error('Coverage wall mismatch');
  d.ringN.forEach((n:number,i:number)=>{
    const t=6*i;
    const tall=d.y[i*2+1]-d.y[i*2]>160;
    fill(n*(normals?4:1),walls?.subarray(t,t+3)??(tall?[75,89,98]:[111,80,57]));
    fill(n,walls?.subarray(t+3,t+6)??(tall?[96,99,99]:[62,53,49]));
  });
  fill((colors.length-offset)/3,[55,58,63]);
  const attr = g.getAttribute('color');
  if (attr) {
    attr.array.set(colors);
    attr.needsUpdate = true;
  } else g.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
}
