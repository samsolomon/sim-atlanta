export const peers=[
  ['r16','brookwood-station'],['east-s2','brookwood-station'],
  ['east-s3','brookwood-south'],['summerhill-north','south-band'],
  ['east-s11','summerhill-north'],['east-s1','r16'],
];

// A join is one inclusive, world-space edge from both staged section grids.
// Record shared footprints explicitly, so the owner is stable after a reload.
export function joinedEdges(read){
  return peers.map(ids=>{
    const sections=ids.map(read);
    const [a,b]=sections.map(s=>s.meta.bounds);
    const x=Math.max(a.minX,b.minX),z=Math.max(a.minZ,b.minZ);
    const r=Math.min(a.maxX,b.maxX),s=Math.min(a.maxZ,b.maxZ);
    if(r<x||s<z||(x===r)===(z===s))throw Error('Missing shared edge '+ids);
    const line=[];
    for(let i=x;i<=r;i+=5)for(let j=z;j<=s;j+=5){
      const h=sections.map(({meta,ground})=>{
        const col=(i-meta.bounds.minX)/meta.stepM,row=(j-meta.bounds.minZ)/meta.stepM;
        return ground[row*meta.cols+col];
      });
      if(h[0]!==h[1]||!Number.isFinite(h[0]))throw Error('Mismatched edge '+ids+' at '+[i,j]);
      line.push(h[0]);
    }
    const names=sections.map(({context})=>new Set(context.buildings.map(b=>b.id.split('/')[0])));
    const buildings=[...names[0]].filter(id=>names[1].has(id)).sort();
    return {ids,edge:[x,z,r,s],line,buildings,owner:ids[1]};
  });
}
