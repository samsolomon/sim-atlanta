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
  const gain=Math.round(255-162*night);
  if(!trees?.length || geometry.userData.gain===gain)return;
  geometry.userData.gain=gain;
  const attr=geometry.attributes.color;
  for(const {start,day} of trees) {
    for(let i=0;i<day.length;i++)attr.array[start+i]=Math.round(day[i]*gain/255);
  }
  attr.needsUpdate=true;
}
