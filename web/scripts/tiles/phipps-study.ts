// Only the two through carriageways descend. The surface lanes share
// the street name and the Phipps crossing overlaps both bores in plan.
export function throughRoad(id?:string) {
  return !!id && /^(1b5c0e64|d1d7e82d)-/.test(id);
}

// Keep the bus snap line and the arterial course on the same path.
// One tunnel has a mapped middle, the other uses the portal chord.
export function* studyParts<T extends {id:string; points:number[][]}>(parts:T[], bores:boolean) {
  for (const part of parts) {
    if (!bores || !throughRoad(part.id)) {
      yield part;
      continue;
    }
    if (!part.id.endsWith(':0')) continue;
    const key=part.id.slice(0,-1);
    const middle=parts.find(p=>p.id===key+'1');
    const exit=parts.find(p=>p.id===key+'2');
    if (!exit) throw Error('Missing tunnel exit');
    yield {...part,points:[...part.points,...(middle?.points.slice(1,-1)??[]),...exit.points]};
  }
}
