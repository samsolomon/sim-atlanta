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

// Night light on road meshes. The ground takes its lamp pools in the sheets' alpha
// (strip_pools.py); a road covers that ground, so its vertices carry the same light in aBase,
// as ROAD_BASE + 1000 * light. facade.ts reads it on strip builds only.
export const ROAD_BASE = -32000;
const RADIUS = 11.5, PEAK = .85, APART = 2, REACH = 4, JOIN = 1;
const falloff = d => d >= RADIUS ? 0 : d < .35 * RADIUS ? PEAK * (1 - .45 * d / (.35 * RADIUS))
  : PEAK * .55 * (1 - (d / RADIUS - .35) / .65);

/** The height City draws the ground at: on the triangles of a square's 5 m heights (decimetres
 * NAVD88, `cols` to a row, north-west corner at x, z), cut as rail-area.ts groundAt cuts them. */
export function drawnGround(h, cols, x, z, u, v) {
  const i = Math.min(Math.floor((u - x) / 5), cols - 2), j = Math.min(Math.floor((v - z) / 5), h.length / cols - 2);
  const dx = (u - x) / 5 - i, dz = (v - z) / 5 - j, a = j * cols + i, c = a + cols;
  const y = dx <= dz ? (1 - dz) * h[a] + (dz - dx) * h[c] + dx * h[c + 1]
    : (1 - dx) * h[a] + (dx - dz) * h[a + 1] + dz * h[c + 1];
  return y / 10 - 323.8;
}

/** The pool lamps as [x, z, height they are drawn at]: a baked post at its stored height, a street
 * lamp on a deck or bank at its seat, any other at `ground`'s. */
export function poolLamps(street, baked, ground) {
  return [...street.map(([u, v, , seat]) => [u, v, seat ?? ground(u, v)]), ...baked.map(([u, y, v]) => [u, v, y])];
}

/** decks.json's slabs in City metres. A straight deck is stored as its mapped axis and width. */
export function deckSlabs(decks, axes) {
  return decks.map(d => {
    let outline = d.outline;
    if (!outline) {
      const pts = axes[d.axis].pts, [ax, az] = pts[0], [bx, bz] = pts.at(-1), length = Math.hypot(bx - ax, bz - az);
      const along = [(bx - ax) / length, (bz - az) / length], side = [-along[1] * d.width / 2, along[0] * d.width / 2];
      const ends = [[ax - 4 * along[0], az - 4 * along[1]], [bx + 4 * along[0], bz + 4 * along[1]]];
      outline = [[0, 1], [1, 1], [1, -1], [0, -1]].map(([e, s]) => [ends[e][0] + s * side[0], ends[e][1] + s * side[1]]);
    }
    return {outline, origin: d.origin, plane: [d.plane[0], d.plane[1], d.plane[2] - 323.8]};
  });
}

/** Metres from (x, z) to a triangle's plan, 0 inside it. */
function gap(x, z, t) {
  let inside = 0, best = Infinity;
  for (let i = 0; i < 3; i++) {
    const [ax, az] = t[i], [bx, bz] = t[(i + 1) % 3], dx = bx - ax, dz = bz - az;
    inside += Math.sign(dx * (z - az) - dz * (x - ax));
    const at = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - at * dx, z - az - at * dz));
  }
  return Math.abs(inside) === 3 ? 0 : best;
}

function within(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ax + (bx - ax) * (z - az) / (bz - az)) inside = !inside;
  }
  return inside;
}

/**
 * Split a road's triangles where lamps reach them until straight shading between the corners is
 * within `error` of the pool (no edge is cut below `step` metres for that), and light each vertex.
 * A split is decided per edge, by position, so the two sides of an edge always agree and no
 * crack opens. `x`, `z` are the square's north-west corner; `lamps` are world [x, z, height of the ground they stand on]. `decks`
 * are decks.json's slabs, with `plane` in City metres: a lamp lights only its own level.
 */
export function lightRoad(road, lamps, {x, z, size = [800, 800], step = 3, error = .15, decks = [], cap = 100000}) {
  if (!road) return road;
  const near = lamps.filter(([u, v]) => u > x - 340 && u < x + 1140 && v > z - 340 && v < z + 1140);
  const level = (u, v, y) => decks.findIndex(({outline, origin: [a, b], plane: [sx, sz, at]}) =>
    within(u, v, outline) && y > at + sx * (u - a) + sz * (v - b) - APART);
  // A lamp inside a deck's outline, at its height, stands on the deck.
  const lit = near.map(([u, v, y]) => ({u, v, y, level: level(u, v, y ?? Infinity)}));
  const verts = [], dict = new Map();
  for (let i = 0; i < road.v.length; i += 9) verts.push(road.v.slice(i, i + 9));
  const world = i => [x - 300 + verts[i][0] / 40, z - 300 + verts[i][2] / 40];
  const spot = i => verts[i].slice(0, 3).join();
  const edge = (i, j) => { const a = spot(i), b = spot(j); return a < b ? a + '|' + b : b + '|' + a; };
  let tris = [];
  for (let i = 0; i < road.idx.length; i += 3) tris.push(road.idx.slice(i, i + 3));
  const lightAt = (u, w, y) => {
    const at = level(u, w, y);
    let best = 0;
    // A street lamp lights neither the road in the cut below it nor a deck above it. A deck and
    // the road running onto it, at the lamp's height, are one surface.
    for (const l of lit) if ((l.level === at || Math.abs(y - l.y) <= JOIN) && !(Math.abs(y - l.y) > REACH))
      best = Math.max(best, falloff(Math.hypot(u - l.u, w - l.v)));
    return best;
  };
  const known = [];
  // Only upward faces take light: a wall lit from its corners would glow from top to foot.
  const own = i => known[i] ??= verts[i][4] > 90 ? lightAt(...world(i), verts[i][1] / 40 - 100) : 0;
  /** Whether straight shading between the corners misses the pool by more than `error`. */
  const poor = t => {
    const plan = t.map(world), y = (verts[t[0]][1] + verts[t[1]][1] + verts[t[2]][1]) / 120 - 100, v = t.map(own);
    const off = (w, p = [0, 1].map(k => w[0] * plan[0][k] + w[1] * plan[1][k] + w[2] * plan[2][k])) =>
      Math.abs(lightAt(p[0], p[1], y) - w[0] * v[0] - w[1] * v[1] - w[2] * v[2]) > error;
    if ([[.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3, 1 / 3, 1 / 3]].some(w => off(w))) return true;
    // A lamp beside an edge, as every shoulder lamp is, peaks at the point of it nearest the lamp.
    for (const i of [0, 1, 2]) {
      const j = (i + 1) % 3, dx = plan[j][0] - plan[i][0], dz = plan[j][1] - plan[i][1];
      for (const l of lit) {
        const s = Math.max(0, Math.min(1, ((l.u - plan[i][0]) * dx + (l.v - plan[i][1]) * dz) / (dx * dx + dz * dz || 1)));
        const w = [0, 0, 0];
        w[i] = 1 - s; w[j] = s;
        if (Math.hypot(l.u - plan[i][0] - s * dx, l.v - plan[i][1] - s * dz) < RADIUS && off(w)) return true;
      }
    }
    // A lamp well inside a large triangle misses every sample above: try its brightest point.
    const [[ax, az], [bx, bz], [cx, cz]] = plan, area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    return !!area && lit.some(l => {
      const b = ((l.u - ax) * (cz - az) - (cx - ax) * (l.v - az)) / area, c = ((bx - ax) * (l.v - az) - (l.u - ax) * (bz - az)) / area;
      return b >= 0 && c >= 0 && b + c <= 1 && off([1 - b - c, b, c]);
    });
  };
  const reached = t => {
    const [a, b, c] = t.map(i => verts[i]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.abs(ny) <= .7 * Math.hypot(nx, ny, nz)) return false;
    const plan = t.map(world);
    return lit.some(l => gap(l.u, l.v, plan) < RADIUS);
  };
  // Longest-edge bisection: a triangle is only ever cut across its longest edge, together with
  // the triangles on the other side, so it ends and leaves no sliver it did not start with.
  const length = (i, j) => Math.hypot(...[0, 1, 2].map(k => verts[i][k] - verts[j][k]));
  const sides = t => [0, 1, 2].map(k => [t[k], t[(k + 1) % 3], t[(k + 2) % 3]]);
  // An edge along the square's boundary is shared with the next square, which lights its own
  // road: both sides must cut it alike. So it is cut to `step` wherever a lamp reaches it, and the
  // splitting inside a square never cuts it.
  const lines = [0, 2].flatMap((k, n) => [[k, 12000], [k, 12000 + 40 * size[n]]]);
  const rim = (i, j) => lines.find(([k, at]) => verts[i][k] === at && verts[j][k] === at);
  const longest = t => sides(t).filter(([a, b]) => !rim(a, b)).map(([a, b, c]) => ({a, b, c, size: length(a, b), key: edge(a, b)}))
    .reduce((best, e) => !best || e.size > best.size || e.size === best.size && e.key > best.key ? e : best, null);
  const around = new Map(), queue = [], pending = [], chosen = new Set();
  let cuts = 0;
  const add = t => {
    const id = tris.push(t) - 1;
    for (const [a, b, c] of sides(t)) {
      const key = edge(a, b), line = rim(a, b);
      if (!around.has(key)) around.set(key, new Set());
      around.get(key).add(id);
      // A road face asks for its boundary edge to be looked at; walls take no light. Any face on
      // an edge already cut is cut with it.
      if (line && (chosen.has(key) || verts[a][4] > 90 && verts[b][4] > 90 && verts[c][line[0]] !== line[1])) pending.push([key, a, b]);
    }
    queue.push(id);
  };
  const source = tris;
  tris = [];
  source.forEach(add);
  const middle = (i, j) => {
    const key = i < j ? i + ' ' + j : j + ' ' + i;
    if (!dict.has(key)) {
      dict.set(key, verts.length);
      verts.push(verts[i].map((v, k) => Math.floor((v + verts[j][k]) / 2)));
    }
    return dict.get(key);
  };
  const bisect = key => {
    // A split that never ends can reuse its midpoints, so count the splits, not only the vertices.
    if (++cuts > cap) throw Error('Road split overflows');
    for (const id of [...around.get(key)]) {
      const t = tris[id], [a, b, c] = sides(t).find(([a, b]) => edge(a, b) === key);
      tris[id] = null;
      for (const [u, v] of sides(t)) around.get(edge(u, v)).delete(id);
      const m = middle(a, b);
      // A midpoint rounded onto the far corner leaves halves with no area: drop them.
      for (const half of [[a, m, c], [m, b, c]]) if (new Set(half.map(spot)).size === 3) add(half);
    }
  };
  /** Whether a rim edge is longer than `step` with a lamp in reach of it: from the edge and the
   * lamps alone, never the faces on it, so both squares answer alike. */
  const long = (i, j) => {
    if (length(i, j) <= step * 40) return false;
    const [ax, az] = world(i), [bx, bz] = world(j), dx = bx - ax, dz = bz - az;
    return lit.some(({u, v}) => {
      const s = Math.max(0, Math.min(1, ((u - ax) * dx + (v - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(u - ax - s * dx, v - az - s * dz) < RADIUS;
    });
  };
  // Every boundary edge of every road face ever added is looked at, so what is cut cannot depend
  // on the order of the faces or their corners.
  const settle = () => {
    while (pending.length) {
      const [key, a, b] = pending.pop();
      if (!around.get(key).size || !chosen.has(key) && !long(a, b)) continue;
      chosen.add(key);
      bisect(key);
    }
  };
  settle();
  const wanted = id => {
    const e = tris[id] && longest(tris[id]);
    return !!e && e.size > step * 40 && reached(tris[id]) && poor(tris[id]);
  };
  while (queue.length) {
    const id = queue.pop();
    while (wanted(id)) {
      // Walk to the longest edge in reach: every triangle on it has it as its longest.
      let e = longest(tris[id]);
      for (;;) {
        const over = [...around.get(e.key)].map(n => longest(tris[n])).find(f => f && f.key !== e.key);
        if (!over) break;
        e = over;
      }
      bisect(e.key);
      settle();
      if (verts.length > 65535) throw Error('Road split overflows');
    }
  }
  tris = tris.filter(Boolean);
  const base = verts.map((_, i) => ROAD_BASE + Math.round(1000 * own(i)));
  return {...road, v: verts.flat(), idx: tris.flat(), base};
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
    style: joined(mesh.style, Array(count).fill(-1)), base: joined(mesh.base, road.base ?? Array(count).fill(1))};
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
