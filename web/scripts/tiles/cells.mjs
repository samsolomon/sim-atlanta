// Preserve full vertex ordering for farWindows and all rail, deck and landmark
// indices. Compact only the index stream, without adding per-cell draw groups.
export function cells(draw,parts){
  const ranges=[];
  let offset=0;
  for(const part of parts){
    for(const [begin,end,box] of part.userData.cells??[]){
      if(end>begin)ranges.push({begin:offset+begin,end:offset+end,box});
    }
    offset+=part.index.count;
  }
  if(ranges.length)draw.userData.culling={ranges,source:draw.index.array.slice(),mask:''};
}
export function cull(draw,frustum){
  const c=draw.userData.culling;
  if(!c)return 0;
  const mask=c.ranges.map(r=>frustum.intersectsBox(r.box)?'1':'0').join('');
  if(mask!==c.mask){
    c.mask=mask;
    let cursor=0,count=0;
    const append=end=>{
      draw.index.array.set(c.source.subarray(cursor,end),count);
      count+=end-cursor;
    };
    c.ranges.forEach(({begin,end},i)=>{
      if(mask[i]==='0'){append(begin);cursor=end;}
    });
    append(c.source.length);
    draw.index.needsUpdate=true;
    draw.setDrawRange(0,count);
  }
  return (c.source.length-draw.drawRange.count)/3;
}
