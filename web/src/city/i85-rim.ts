// Shared x=1800 ground under the I-85 join. The two 5 m terrain grids agree,
// but the 40 m chords cross the slopes and expose the opposite row's skirt.
// Pairs are metres from the north end of the cell and scene decimetres.
// Omit only collinear 3DEP samples.
export function i85Rim(id: string, edgeX: number, z: number, step: number) {
  if (edgeX!==1800 || step!==40 || (id!=='r16' && id!=='east-s1')) return;
  switch (z) {
    case -6380: return [[0,-684],[5,-680],[10,-675],[30,-659],[35,-654],[40,-633]];
    case -6340: return [[0,-633],[5,-628],[15,-628],[25,-630],[30,-630],[35,-634],[40,-658]];
    case -6300: return [[0,-658],[5,-675],[10,-676],[15,-676],[20,-668],[25,-644],[40,-638]];
  }
}
export const i85RimExtra = 2*(4+5+5);

// Split each fan between the two inland corners. A single fan projects the
// steepest 5 m slopes diagonally across a whole cell, triggering depth ink.
export function i85Faces(points: number[], north: number, south: number, west: boolean,
  tri: (a:number,b:number,c:number)=>void) {
  const mid = Math.floor(points.length/2);
  for (let i=1;i<points.length;i++) {
    const pivot = i<=mid ? north : south;
    tri(pivot, points[west ? i : i-1], points[west ? i-1 : i]);
  }
  tri(points[mid],west ? north : south,west ? south : north);
}
