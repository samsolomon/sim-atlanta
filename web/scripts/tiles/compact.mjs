// Experimental strip packs. Uniform scale keeps normals in the same space as City.
export const scale = 65535 / 40;
export const side = 161;
export function indices(cols = side) {
  const commonIndex = new Uint16Array(160 * (cols-1) * 6);
  for (let r = 0, k = 0; r < 160; r++) for (let c = 0; c < cols-1; c++) {
    const a = r * cols + c;
    commonIndex.set([a, a + cols, a + cols + 1, a, a + cols + 1, a + 1], k);
    k += 6;
  }
  return commonIndex;
}

function short(x) {
  const i = Math.round(x * 40);
  if (!Number.isFinite(i) || i < 0 || i > 65535) throw Error('Position outside compact cell');
  return i;
}
// Integer City metres in a single UV chart. Texture transform picks the atlas slot.
export function grid(heights, normals, x, z, cols = side) {
  const count = side * cols;
  if (heights.length !== count || normals.length !== count * 3) throw Error('Incomplete ground');
  const p = new Uint16Array(count * 3), uv = new Uint16Array(count * 2), n = new Int8Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = 5 * (i % cols), v = 5 * Math.floor(i / cols);
    p.set([short(u), short(heights[i] / 10), short(v)], 3 * i);
    uv.set([x + u + 30600, 32100 - z - v], 2 * i);
    for (let k = i * 3; k < i * 3 + 3; k++) n[k] = Math.round(normals[k] * 127 / 32767);
  }
  return {p, uv, n};
}

// Preserve all seams in colour, normal and facade attributes, including the crown boundary.
// Only the offline baker builds a lookup. The browser binds typed ranges from the final file.
export function indexed(mesh, x, z, source={}) {
  // expand emits four wall vertices per non-degenerate edge, then the roof.
  const finishes=new Map();
  let cursor=0;
  for(const [ring,,,,finish] of source.buildings??[]){
    for(const [i,v] of ring.entries()){
      const b=ring[(i+1)%ring.length];
      if(v[0]===b[0]&&v[2]===b[2])continue;
      finishes.set(cursor,finish);
      cursor+=4;
    }
    cursor+=ring.length;
  }
  const dict = new Map(), pos = [], normals = [], colors = [], styles = [], bases = [];
  const indices = [], [walls,, trees] = mesh.ranges;
  const errors = [];
  let style = -1, base = 1, next = 0;
  for (const i of mesh.idx) {
    const k = 3 * i;
    const a = short(mesh.p[k] - x + 300), b = short(mesh.p[k + 1] + 100), d = short(mesh.p[k + 2] - z + 300);
    const id = [a,b,d,...mesh.n.subarray(k,k+3),...mesh.c.subarray(k,k+3),i < walls ? 0 : i < trees ? 1 : 2];
    if (i < walls && mesh.n[k+1] === 0 && i >= next) {
      const h = mesh.p[k+7] - mesh.p[k+1];
      style = h < 3 ? -1 : finishes.get(i) ?? (h < 10 ? 17 : 19);
      base = Math.round(mesh.p[k+1]);
      next = i + 4;
    }
    const wall = i < walls && mesh.n[k+1] === 0;
    id.push(wall ? style : -1, wall ? base : 1);
    const key = id.join(',');
    if (!dict.has(key)) {
      dict.set(key, pos.length / 3);
      pos.push(a,b,d); normals.push(...id.slice(3,6)); colors.push(...id.slice(6,9));
      styles.push(id[10]); bases.push(id[11]);
    }
    indices.push(dict.get(key));
    errors.push(Math.hypot(a/40+x-300-mesh.p[k], b/40-100-mesh.p[k+1], d/40+z-300-mesh.p[k+2]));
  }
  // Use the existing warm luminous face (-3) and the same material and draw.
  // Drop decoration before promoting a 16-bit batch.
  for(const [u,y,v,lot] of source.lamps??[]){
    const first=pos.length/3;
    if(dict.size<=65535&&first+10>65535)break;
    const h=lot?6:7.5, r=lot ? .85 : .7;
    const add=(a,b,d,cap,side=false)=>{
      pos.push(short(u+a-x+300),short(y+b+100),short(v+d-z+300));
      if(cap){normals.push(0,127,0);colors.push(201,155,86);}
      else {normals.push(...(side?[127,0,0]:[0,0,127]));colors.push(32,35,37);}
      styles.push(cap?-3:-1);
      bases.push(1);
    };
    add(-.16,-.2,0,false);add(.16,-.2,0,false);add(0,h,0,false);
    add(0,-.2,-.16,false,true);add(0,-.2,.16,false,true);add(0,h,0,false,true);
    add(-r,h,-r,true);add(-r,h,r,true);add(r,h,r,true);add(r,h,-r,true);
    indices.push(first,first+1,first+2,first+3,first+4,first+5,first+6,first+7,first+8,first+6,first+8,first+9);
  }
  const Index = dict.size > 65535 ? Uint32Array : Uint16Array;
  const arrays = {p:Uint16Array.from(pos), n:Int8Array.from(normals), c:Uint8Array.from(colors),
    idx:Index.from(indices), style:Int8Array.from(styles), base:Int16Array.from(bases)};
  return {arrays,errors};
}

/** Lamps in a detail mesh: each has one warm four-vertex cap. A full 16-bit batch drops them. */
export function drawnLamps({style,c}) {
  let caps=0;
  for(let i=0;i<style.length;i++)if(style[i]===-3&&c[3*i]===201&&c[3*i+1]===155&&c[3*i+2]===86)caps++;
  return caps/4;
}

// A road joins its square's own mesh and draw. Rows are x, y, z, normal and colour, already in packet units.
export function addRoad(mesh, road) {
  if (!road) return mesh;
  const first = mesh.style.length, count = road.v.length / 9, total = first + count;
  if (!Number.isInteger(count) || road.idx.some(i => i >= count)) throw Error('Invalid road');
  // A 16-bit batch stays 16-bit: twice the index bytes would cost more than the road.
  if (mesh.idx instanceof Uint16Array && total > 65535) throw Error('Road overflows its square');
  const joined = (a, extra) => {
    const out = new a.constructor(a.length + extra.length);
    out.set(a);
    out.set(extra, a.length);
    return out;
  };
  const take = from => road.v.filter((_, i) => i % 9 >= from && i % 9 < from + 3);
  return {p: joined(mesh.p, take(0)), n: joined(mesh.n, take(3)), c: joined(mesh.c, take(6)),
    // First in the draw order: City finds the trees and lamps at the end of it (trees.ts readGrove).
    idx: mesh.idx.constructor.from([...road.idx.map(i => i + first), ...mesh.idx]),
    style: joined(mesh.style, Array(count).fill(-1)), base: joined(mesh.base, Array(count).fill(1))};
}

// The highways of one square. GA 400 goes in last: strip_road.py takes it off again for the overlay on Low, and
// looks for its points at the end and its triangles at the start. Sharp I-85 and GA 13 are drawn on High only.
export function addHighways(mesh, key, tier, {mainline, i85, ga13}) {
  return addRoad(tier === 'high' ? addRoad(addRoad(mesh, ga13?.[key]), i85[key]) : mesh, mainline[key]);
}

// Ground on top of a retaining wall. It takes its square's own ground paint, so it follows the season with it.
// Triangles come in the road's units, from 300 m outside the square and 100 m below City's zero.
// Planting beds stand over a road, so they all take the paint of one lawn instead.
export function bank(tops, x, z, bed = [], lawn) {
  const v = [...tops, ...bed];
  if (bed.length && !lawn) throw Error('Bed without a lawn');
  if (!v.length || v.length % 9 || !v.every(Number.isInteger)) throw Error('Invalid bank');
  const count = v.length / 3, p = new Uint16Array(v.length), uv = new Uint16Array(2 * count), n = new Int8Array(v.length);
  for (let i = 0; i < v.length; i += 3) {
    const at = [v[i] - 12000, v[i+1] + 8952, v[i+2] - 12000];
    if (at.some(k => k < 0 || k > 65535)) throw Error('Bank outside its square');
    p.set(at, i);
    const [u, w] = i < tops.length ? [x + at[0] / 40, z + at[2] / 40] : lawn;
    uv.set([Math.round(u) + 30600, 32100 - Math.round(w)], 2 * i / 3);
  }
  for (let i = 0; i < v.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map(k => p.subarray(i + k, i + k + 3));
    const [d, e, f] = [0, 1, 2].map(k => b[k] - a[k]), [g, h, j] = [0, 1, 2].map(k => c[k] - a[k]);
    const cross = [e * j - f * h, f * g - d * j, d * h - e * g], size = Math.hypot(...cross);
    if (!(cross[1] > 0)) throw Error('Bank faces down');
    for (let k = 0; k < 9; k++) n[i + k] = Math.round(127 * cross[k % 3] / size);
  }
  return {p, uv, n};
}

// The archived board owns the join. Apply its inclusive edge before deriving
// either topology. The 5 m rim survives simplification, including partial cells.
export function pinSouth({ heights, normals, paint }, edge) {
  const count = edge.heights.length, pixels = (count - 1) * 5 + 1;
  if (count < 2 || count > side || edge.normals.length !== 3 * count ||
      edge.paint.length !== 3 * pixels || heights.length % count ||
      normals.length !== heights.length * 3 || paint.length % (pixels * 3) ||
      heights.length < count || paint.length < pixels * 3) throw Error('Invalid border');
  heights.set(edge.heights, heights.length - count);
  normals.set(edge.normals, normals.length - 3 * count);
  paint.set(edge.paint, paint.length - 3 * pixels);
}

// Reserve the entire two-slot canvas before fetching either focus pack.
// Each upload has one short-lived bitmap. Only one upload runs at a time.
export function focusCost(tier, decoded) {
  if (!['low','high'].includes(tier) || !Number.isSafeInteger(decoded) || decoded < 0)
    throw Error('Invalid focus request');
  const width = tier === 'low' ? 800 : 1152;
  const bitmap = 4 * width ** 2, texture = Math.ceil(bitmap * 4 / 3);
  const pool = 2 * bitmap + Math.ceil(2 * bitmap * 4 / 3);
  const gpu = decoded + texture;
  const resident = decoded + gpu + bitmap;
  return { width, texture, pool, gpu, resident, peak: resident + bitmap,
    reserveAfterPool: 2 * decoded + bitmap };
}
