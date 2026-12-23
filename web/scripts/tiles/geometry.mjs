// Match the wall-quad layout consumed by City's existing farWindows shader attributes.
// Each ring retains its own top triangles. Keep detail outside the wall vertex range.
export function expand(source) {
  const p=[],n=[],c=[],idx=[]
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
  function tri(a,b,d,col){
    const u=b.map((v,i)=>v-a[i]),v=d.map((q,i)=>q-a[i])
    const normal=u.map((_,i)=>u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3])
    if(normal[1]<0)return tri(a,d,b,col)
    const l=Math.hypot(...normal)||1
    for(const point of [a,b,d]){idx.push(p.length/3);p.push(...point);n.push(...normal.map(q=>Math.round(127*q/l)));c.push(...col)}
  }
  for(const [vertices,rgb,height] of source.roofs){
    const center=[0,height,0]
    for(const [x,y,z] of vertices){center[0]+=x/4;center[1]+=y/4;center[2]+=z/4}
    vertices.forEach((v,i)=>tri(v,vertices[(i+1)%4],center,rgb))
  }
  for(const [x,y,z,h,r,t] of source.trees){
    const color=[[42,72,18],[115,40,11],[160,79,13],[18,56,28],[83,87,15]][t]
    const ring=Array.from({length:5},(_,k)=>[x+r*Math.cos(k*1.256637+t),y+h*.66,z+r*Math.sin(k*1.256637+t)])
    for(let k=0;k<5;k++){
      const a=ring[k],b=ring[(k+1)%5]
      tri(a,b,[x,y+h,z],color)
      tri(a,b,[x,y+h*.28,z],color.map(v=>v>>1))
    }
    const trunk=[30,20,14]
    for(let i=0;i<3;i++){
      const [a,b]=[i,i+1].map(k=>[x+.38*Math.cos(k*2.0944),y-.4,z+.38*Math.sin(k*2.0944)])
      tri(a,b,[x,y+h*.62,z],trunk)
    }
  }
  return {p,n,c,idx,walls,wallIndices}
}
