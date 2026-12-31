import { expect, it } from 'vitest';
import { Color, Float16BufferAttribute } from 'three';
import { appendRoads, drawLenoxRoads, roadSheet } from './modelled-roads';
import { PAL } from '../../src/vignette/world';

it('follows the published diagonal across a crease and stays on the Lenox leaf',()=>{
  const y=(x:number,z:number)=>-41+Math.abs(x-z-13200)*.03;
  let worst=0, left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
  const colours=new Set<string>();
  const metres=drawLenoxRoads(y,(a,b,c,paint)=>{
    colours.add(paint);
    const x=(a[0]+b[0]+c[0])/3, z=(a[2]+b[2]+c[2])/3;
    if (paint===PAL.asphalt || paint==='#d8bd79') {
      const lift=paint===PAL.asphalt ? .024 : .044;
      worst=Math.max(worst,Math.abs((a[1]+b[1]+c[1])/3-y(x,z)-lift));
    }
    for(const [x,,z] of [a,b,c]){
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,z); bottom=Math.max(bottom,z);
    }
  });
  expect(worst).toBeLessThan(1e-6);
  expect(left).toBeGreaterThan(3000);
  expect(right).toBeLessThan(3500);
  expect(top).toBeGreaterThan(-10500);
  expect(bottom).toBeLessThan(-9700);
  expect(colours).toContain('#958e82');
  expect(metres).toBeGreaterThan(280);
  expect(metres).toBeLessThan(320);
  expect(right).toBeLessThan(3125);
});

it('fills the counted index interval without touching either rail neighbour',()=>{
  let triangles=0;
  const ground=()=>-43;
  const metres=drawLenoxRoads(ground,()=>triangles++);
  const size=triangles*3;
  const indices=new Uint32Array(size+2);
  const positions=new Float32Array((size+2)*3);
  const normals=new Int8Array(positions.length);
  const colours=new Float16BufferAttribute(positions.length,3);
  appendRoads(ground,positions,normals,colours,indices,1,1);
  expect(indices[0]).toBe(0);
  expect(indices.at(-1)).toBe(0);
  expect(indices.subarray(1,-1).every((v,i)=>v===i+1)).toBe(true);
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(triangles).toBeLessThan(10000);
  console.log({triangles,metres});
});

it('samples the sharp sheet inside the crop and blends the ends back to paint',()=>{
  for (const width of [512,1152]) {
    const sheet={width,getContext:()=>({
      getImageData:(_x:number,_y:number,w:number,h:number)=>({data:new Uint8Array(4*w*h).fill(255)}),
    })} as unknown as HTMLCanvasElement;
    const tint=roadSheet(sheet,1);
    let lo=1, hi=0, mid=0, invalid=0;
    const colour=new Color();
    drawLenoxRoads(()=>0,(a,b,c,paint,blend)=>{
      for (const point of [a,b,c]) {
        const f=blend?.(point)??0;
        lo=Math.min(f,lo); hi=Math.max(f,hi);
        if (f>.1 && f<.9) mid++;
        tint(colour.set(paint),point,f);
        if (!Number.isFinite(colour.r+colour.g+colour.b) || f===1 && colour.r<.999) invalid++;
      }
    });
    expect([lo,hi,invalid]).toEqual([0,1,0]);
    expect(mid).toBeGreaterThan(100);
  }
});
