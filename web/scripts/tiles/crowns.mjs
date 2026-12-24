import {summerDepth,winterWood,freshness} from '../../src/landscape/season';
let season=[1,1,1],epoch=0,lastDay;
export function foliage(day){
  if(lastDay===day)return;
  lastDay=day;
  const green=summerDepth(day),wood=winterWood(day),bud=freshness(day);
  season=[1-.18*green-.28*wood,1+.4*green+.2*bud-.5*wood,1-.12*green+.12*wood];
  epoch++;
}

// Draw in the existing facade batch. Read immutable day colours from the held
// row on every change so sunrise restores the original bytes exactly.
export function bindCrowns(geometry,parts,night) {
  let offset=0;
  geometry.userData.trees=parts.flatMap(part=>{
    const ranges=(part.userData.crowns??[]).map(([first,end])=>({
      start:(offset+first)*3, day:part.attributes.color.array.subarray(first*3,end*3),
    }));
    offset+=part.attributes.position.count;
    return ranges;
  });
  shade(geometry,night);
}

export function shade(geometry,night) {
  const {trees}=geometry.userData;
  // The scene already dims the far Lambert batch after dusk. Match the
  // same crowns on the near row at 22:20, scaling all three channels alike.
  const gain=Math.round(255+172*night);
  const trunk=Math.round(255-162*night);
  if(!trees?.length || (geometry.userData.gain===gain&&geometry.userData.epoch===epoch))return;
  geometry.userData.gain=gain;
  geometry.userData.epoch=epoch;
  const attr=geometry.attributes.color;
  for(const {start,day} of trees) {
    // expand() emits ten crown triangles then three trunk triangles.
    for(let i=0;i<day.length;i++){
      const scale=i%117<90?gain*season[i%3]:trunk;
      attr.array[start+i]=Math.min(255,Math.round(day[i]*scale/255));
    }
  }
  attr.needsUpdate=true;
}
