// Match the wall-quad layout consumed by City's existing farWindows shader attributes.
// Each ring retains its own top triangles. Keep detail outside the wall vertex range.
export interface Source {
  buildings?: [number[][], number, number[], number[]][];
  roofs: [number[][], number[], number][];
  trees: number[][];
}

export function expand(source: Source) {
  const p: number[]=[],n: number[]=[],c: number[]=[],idx: number[]=[]
  for(const [ring,low,paint,roof] of source.buildings??[]){
    for(let i=0;i<ring.length;i++){
      const [x,h,z]=ring[i], [u,,v]=ring[(i+1)%ring.length];
      const len=Math.hypot(u-x,v-z);
      if(!len)continue;
      const first=p.length/3;
      p.push(x,low,z,u,low,v,u,h,v,x,h,z);
      for(let k=0;k<4;k++){
        n.push(Math.round((z-v)*127/len),0,Math.round((u-x)*127/len));
        c.push(...paint.slice(0,3));
      }
      idx.push(first,first+1,first+2,first,first+2,first+3);
    }
    const first=p.length/3;
    for(const point of ring){p.push(...point);n.push(0,127,0);c.push(...paint.slice(3));}
    for(const v of roof)idx.push(first+v);
  }
  const walls=p.length/3, wallIndices=idx.length;
  function tri(a: number[],b: number[],d: number[],col: number[],down=false): void {
    const u=b.map((v,i)=>v-a[i]),v=d.map((q,i)=>q-a[i])
    const normal=u.map((_,i)=>u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3])
    if(down ? normal[1]>0 : normal[1]<0)return tri(a,d,b,col,down)
    const l=Math.hypot(...normal)||1
    for(const point of [a,b,d]){idx.push(p.length/3);p.push(...point);n.push(...normal.map(q=>Math.round(127*q/l)));c.push(...col)}
  }
  for(const [vertices,rgb,height] of source.roofs){
    const center=[0,height,0]
    for(const [x,y,z] of vertices){center[0]+=x/4;center[1]+=y/4;center[2]+=z/4}
    vertices.forEach((v,i)=>tri(v,vertices[(i+1)%4],center,rgb))
  }
  const treeStart=p.length/3
  // City's far-map colours converted from sRGB to linear vertex bytes.
  const palette=[[29,41,13],[68,37,7],[65,17,6],[13,30,11]]
  for(const [x,y,z,h,r,t] of source.trees){
    const color=palette[t%4]
    const ring=Array.from({length:5},(_,k)=>[x+r*Math.cos(k*1.256637+t),y+h*.66,z+r*Math.sin(k*1.256637+t)])
    for(let k=0;k<5;k++){
      const a=ring[k],b=ring[(k+1)%5]
      tri(a,b,[x,y+h,z],color.map(v=>Math.round(v*(.86+.14*Math.cos(k*1.256637+t)))))
      tri(a,b,[x,y+h*.28,z],color.map(v=>v>>1),true)
    }
    const trunk=[30,20,14]
    for(let i=0;i<3;i++){
      const [a,b]=[i,i+1].map(k=>[x+.38*Math.cos(k*2.0944),y-.4,z+.38*Math.sin(k*2.0944)])
      tri(a,b,[x,y+h*.62,z],trunk)
    }
  }
  return {p,n,c,idx,walls,wallIndices,treeStart}
}
