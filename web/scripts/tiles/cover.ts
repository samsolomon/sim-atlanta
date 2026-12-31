import * as THREE from 'three';
import manifest from 'virtual:tile-look';
import {enabled} from './session';

const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export function bundled(file:string){
  return new Response(bytes(manifest.coverage.files[file]));
}
const linear=Array.from({length:256},(_,i)=>{
  const v=i/255;
  return Math.round(255*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4));
});

// The native geometry stores ground, skirt, rings and deck quads in that order.
// Preserve the indices and draw ranges, including independently hidden areas.
export function paintCover(g:THREE.BufferGeometry,d:any,normals:boolean){
  if(!enabled)return;
  const style=manifest.coverage.styles[d.area.id];
  const colors=new Uint8Array(g.attributes.position.count*3);
  const {cols,rows}=d.area.ground;
  let offset=0;
  const fill=(n:number,rgb:ArrayLike<number>)=>{
    if(n<0 || !Number.isInteger(n))throw Error("Invalid cover range");
    while(n--){colors.set(rgb,offset);offset+=3;}
  };
  if(cols&&rows){
    const paint=bytes(style.ground);
    if(paint.length!==cols*rows*3)throw Error('Coverage grid mismatch');
    for(const v of paint)colors[offset++]=linear[v];
    const rim = g.userData.rim;
    if (rim) for (const i of rim.tint) fill(1,colors.subarray(3*i,3*i+3));
    fill(rim ? rim.massStart-offset/3 : (2*cols+2*rows-4)*(normals?4:1),[61,53,42]);
  }
  const walls=style?.paint?bytes(style.paint):null;
  if(walls&&walls.length!==d.ringN.length*6)throw Error('Coverage wall mismatch');
  d.ringN.forEach((n:number,i:number)=>{
    const t=6*i;
    const tall=d.y[i*2+1]-d.y[i*2]>160;
    fill(n*(normals?4:1),walls?.subarray(t,t+3)??(tall?[75,89,98]:[111,80,57]));
    fill(n,walls?.subarray(t+3,t+6)??(tall?[96,99,99]:[62,53,49]));
  });
  fill((colors.length-offset)/3,[55,58,63]);
  g.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
}
export function batchPaint(g:THREE.BufferGeometry,parts:any[]){
  if(!enabled)return;
  const a=new Uint8Array(g.attributes.position.count*3);
  let at=0;
  for(const p of parts){
    const src=p.geometry.attributes.color.array;
    a.set(src,at);
    at+=src.length;
  }
  g.setAttribute('color',new THREE.BufferAttribute(a,3,true));
}
