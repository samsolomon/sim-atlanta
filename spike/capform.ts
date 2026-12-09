/**
 * 0b prototype: capped level 1 and 2 forms (scaling plan v3 §3.1: at most 5 MB a tile on Low and
 * 8 MB on High at levels 1–6). Built from a leaf's own far export by the cheapest honest means:
 *
 * - Buildings: one prism per connected piece (an oriented footprint from the walls' directions, the
 *   piece's height), wall and roof colour baked from the piece's mean vertex colour, window style kept
 *   (generic buildings keep their shader windows; landmarks draw plain, style -1). Pieces standing
 *   inside a larger prism and no taller (window frames, fins, roof furniture, a skin's detail) fold
 *   into it; pieces under 2.5 m and 40 m² go.
 * - Houses (pieces under 14 m and 400 m²): merged into one block per cell, 25 m at level 1 and 50 m
 *   at level 2, with the cell's built area, mean height and colour.
 * - Ground: a regular grid, 32 × 32 cells a leaf at level 1 and 16 × 16 at level 2, on the leaf's map.
 * - Trees: kept, instanced; level 2 keeps every other tree, 1.3 × larger.
 * - Dropped: transport decks and track, scenery, instanced rooftop items, street packs, window
 *   geometry, night glow ranges (lit landmark walls stay dark at night at these levels).
 */
import type { DecodedPack } from '../web/src/city/tile-spike/merge';

type Draw = DecodedPack['draws'][0];
const DIVS: Record<string, number> = { Int16: 32767, Uint16: 65535, Int8: 127, Uint8: 255 };
const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const blob = { off: 0, len: 0 };

function world(d: Draw): Float32Array {
  const a = d.attrs.position, s = d.spec.attrs.position, m = d.spec.matrix, n = a.length / s.size;
  const div = s.norm ? DIVS[s.type] ?? 1 : 1;
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // Normalised integers clamp at -1 (the most negative code is past it); raw floats don't clamp.
    const lo = s.norm ? -1 : -Infinity;
    const x = Math.max(a[i * s.size] / div, lo), y = Math.max(a[i * s.size + 1] / div, lo), z = Math.max(a[i * s.size + 2] / div, lo);
    P[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  return P;
}
function attrF(d: Draw, k: string): ((i: number, c: number) => number) | null {
  const a = d.attrs[k], s = d.spec.attrs[k]; if (!a || !s) return null;
  const div = s.norm ? DIVS[s.type] ?? 1 : 1;
  return (i, c) => a[i * s.size + c] / div;
}

export type Piece = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; wall: number[]; roof: number[]; wa: number; ra: number; ang: [number, number]; style: Map<number, number>; P: number[] };

/** Connected pieces of one draw (vertices joined by position, so flat-shaded boxes stay whole). */
export function pieces(d: Draw): Piece[] {
  const P = world(d), nv = P.length / 3;
  const col = attrF(d, 'color'), sty = d.attrs.aStyle;
  const id = new Int32Array(nv), keyOf = new Map<string, number>();
  for (let i = 0; i < nv; i++) {
    const k = `${Math.round(P[i * 3] * 20)},${Math.round(P[i * 3 + 1] * 20)},${Math.round(P[i * 3 + 2] * 20)}`;
    let v = keyOf.get(k); if (v === undefined) keyOf.set(k, v = keyOf.size); id[i] = v;
  }
  const parent = new Int32Array(keyOf.size).map((_, i) => i);
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const I = d.index ?? Uint32Array.from({ length: nv }, (_, i) => i);
  for (let t = 0; t + 2 < I.length; t += 3) { const a = find(id[I[t]]), b = find(id[I[t + 1]]), c = find(id[I[t + 2]]); parent[b] = a; parent[find(c)] = a; }
  const out = new Map<number, Piece>();
  for (let t = 0; t + 2 < I.length; t += 3) {
    const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2];
    const r = find(id[i0]);
    let p = out.get(r);
    if (!p) out.set(r, p = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity, wall: [0, 0, 0], roof: [0, 0, 0], wa: 0, ra: 0, ang: [0, 0], style: new Map(), P: [] });
    const ax = P[i1 * 3] - P[i0 * 3], ay = P[i1 * 3 + 1] - P[i0 * 3 + 1], az = P[i1 * 3 + 2] - P[i0 * 3 + 2];
    const bx = P[i2 * 3] - P[i0 * 3], by = P[i2 * 3 + 1] - P[i0 * 3 + 1], bz = P[i2 * 3 + 2] - P[i0 * 3 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz), area = len / 2; if (!area) continue;
    for (const i of [i0, i1, i2]) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      p.x0 = Math.min(p.x0, x); p.y0 = Math.min(p.y0, y); p.z0 = Math.min(p.z0, z); p.x1 = Math.max(p.x1, x); p.y1 = Math.max(p.y1, y); p.z1 = Math.max(p.z1, z);
    }
    p.P.push(P[i0 * 3], P[i0 * 3 + 2]);
    const c = col ? [0, 1, 2].map(k => (col(i0, k) + col(i1, k) + col(i2, k)) / 3) : [0.8, 0.78, 0.74];
    if (Math.abs(ny) / len > 0.7) { for (let k = 0; k < 3; k++) p.roof[k] += c[k] * area; p.ra += area; }
    else {
      for (let k = 0; k < 3; k++) p.wall[k] += c[k] * area; p.wa += area;
      // Wall direction, folded to a quarter turn (4θ) so opposite and square walls agree.
      const th = Math.atan2(nz, nx) * 4; p.ang[0] += Math.cos(th) * area; p.ang[1] += Math.sin(th) * area;
    }
    if (sty) { const s = sty[i0]; p.style.set(s, (p.style.get(s) ?? 0) + area); }
  }
  return [...out.values()];
}

type Prism = { cx: number; cz: number; hw: number; hd: number; th: number; y0: number; y1: number; wall: number[]; roof: number[]; style: number };

function prismOf(p: Piece, landmark: boolean): Prism {
  const th = Math.atan2(p.ang[1], p.ang[0]) / 4;
  const c = Math.cos(th), s = Math.sin(th);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < p.P.length; i += 2) { const u = p.P[i] * c + p.P[i + 1] * s, v = -p.P[i] * s + p.P[i + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  // The bounding box's corners too (P holds one vertex a triangle).
  for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z1]]) { void x; void z; }
  const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
  const wall = p.wa ? p.wall.map(v => v / p.wa) : p.roof.map(v => v / Math.max(p.ra, 1e-9));
  const roof = p.ra ? p.roof.map(v => v / p.ra) : wall;
  let style = -1, best = -1;
  if (!landmark) for (const [k, a] of p.style) if (a > best) { best = a; style = k; }
  return { cx: uc * c - vc * s, cz: uc * s + vc * c, hw: Math.max(0.5, (u1 - u0) / 2), hd: Math.max(0.5, (v1 - v0) / 2), th, y0: p.y0, y1: p.y1, wall, roof, style };
}

/** A capped level 1 or 2 form of one leaf's far export. `ground` is the leaf's ground as a grid
 * (the bake's coarsen() with no masses), passed in so the two stay one code path. */
export function capForm(pack: DecodedPack, level: 1 | 2, ground: Draw[], tpl: { spec: Draw['spec'] } | null): { pack: DecodedPack; stats: Record<string, number> } {
  const st: Record<string, number> = { pieces: 0, prisms: 0, folded: 0, small: 0, houses: 0, blocks: 0, droppedTris: 0, trees: 0 };
  const cell = level === 1 ? 25 : 50;
  const big: Prism[] = [], houses = new Map<string, { occ: Map<string, number>; y0: number; wall: number[]; roof: number[]; wa: number; ra: number; style: Map<number, number> }>();
  const all: { p: Piece; landmark: boolean }[] = [];
  const out: Draw[] = [...ground];
  for (const d of pack.draws) {
    const cat = (d.spec as { cat?: string }).cat;
    if (d.spec.role === 'ground' || d.spec.street) continue;
    if (cat === 'trees' && d.inst) {
      if (level === 2) {
        const M = d.inst.matrix, n = M.length / 16, keep: number[] = [];
        for (let i = 0; i < n; i += 2) keep.push(i);
        const m2 = new Float32Array(keep.length * 16);
        keep.forEach((i, k) => { for (let q = 0; q < 16; q++) m2[k * 16 + q] = M[i * 16 + q] * (q < 12 && q % 4 !== 3 ? 1.3 : 1); });
        const c2 = d.inst.color ? (() => { const C = d.inst!.color!, w = C.length / n, o = new Float32Array(keep.length * w); keep.forEach((i, k) => { for (let q = 0; q < w; q++) o[k * w + q] = C[i * w + q]; }); return o; })() : undefined;
        out.push({ ...d, inst: { matrix: m2, color: c2 } as Draw['inst'] }); st.trees += keep.length;
      } else { out.push(d); st.trees += d.inst.matrix.length / 16; }
      continue;
    }
    if (cat === 'terrain' && !d.inst) { out.push(d); continue; }
    if (cat !== 'buildings' || d.inst) { st.droppedTris += (d.index ? d.index.length : Object.values(d.attrs)[0].length / 3) / 3; continue; }
    const landmark = !('aStyle' in d.spec.attrs);
    for (const p of pieces(d)) all.push({ p, landmark });
  }
  st.pieces = all.length;
  // Largest footprint first, so details fold into the masses they stand on.
  const area = (p: Piece) => (p.x1 - p.x0) * (p.z1 - p.z0);
  all.sort((a, b) => area(b.p) - area(a.p));
  const grid = new Map<string, Prism[]>(), G = 50;
  const inside = (q: Prism, x: number, z: number, m = 1) => { const c = Math.cos(q.th), s = Math.sin(q.th), dx = x - q.cx, dz = z - q.cz; return Math.abs(dx * c + dz * s) <= q.hw + m && Math.abs(-dx * s + dz * c) <= q.hd + m; };
  for (const { p, landmark } of all) {
    const h = p.y1 - p.y0, a = area(p), cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    const near = grid.get(`${Math.floor(cx / G)},${Math.floor(cz / G)}`) ?? [];
    if (near.some(q => p.y1 <= q.y1 + 1.5 && inside(q, cx, cz))) { st.folded++; continue; }
    if (!(h >= 14 || (a >= 400 && h >= 2.5))) {
      // Houses and other small pieces (house forms come apart into faces): an occupancy grid of 5 m
      // sub-cells per block cell, each holding the tallest top that touched it.
      st.houses++;
      for (let i = 0; i < p.P.length; i += 2) {
        const x = p.P[i], z = p.P[i + 1], k = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
        let b = houses.get(k);
        if (!b) houses.set(k, b = { occ: new Map(), y0: Infinity, wall: [0, 0, 0], roof: [0, 0, 0], wa: 0, ra: 0, style: new Map() });
        const sk = `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
        b.occ.set(sk, Math.max(b.occ.get(sk) ?? -Infinity, p.y1));
        b.y0 = Math.min(b.y0, p.y0);
      }
      const k = `${Math.floor(cx / cell)},${Math.floor(cz / cell)}`, b = houses.get(k);
      if (b) {
        for (let k2 = 0; k2 < 3; k2++) { b.wall[k2] += p.wall[k2]; b.roof[k2] += p.roof[k2]; }
        b.wa += p.wa; b.ra += p.ra;
        for (const [s2, sa] of p.style) b.style.set(s2, (b.style.get(s2) ?? 0) + sa);
      }
      continue;
    }
    const q = prismOf(p, landmark);
    big.push(q); st.prisms++;
    const r = Math.max(q.hw, q.hd);
    for (let gx = Math.floor((q.cx - r) / G); gx <= Math.floor((q.cx + r) / G); gx++) for (let gz = Math.floor((q.cz - r) / G); gz <= Math.floor((q.cz + r) / G); gz++) {
      const k = `${gx},${gz}`; const l = grid.get(k); if (l) l.push(q); else grid.set(k, [q]);
    }
  }
  for (const b of houses.values()) {
    let sx = 0, sz = 0, sy = 0;
    for (const [sk, y] of b.occ) { const [i, j] = sk.split(',').map(Number); sx += i * 5 + 2.5; sz += j * 5 + 2.5; sy += y; }
    const n = b.occ.size, y1 = sy / n;
    if (y1 - b.y0 < 1.5) { st.small++; continue; }
    const side = Math.min(cell, Math.sqrt(n * 25 * 0.75)) / 2;
    const wall = b.wa ? b.wall.map(v => v / b.wa) : b.ra ? b.roof.map(v => v / b.ra) : [0.7, 0.68, 0.64];
    const roof = b.ra ? b.roof.map(v => v / b.ra) : wall;
    let style = -1, best = -1; for (const [s2, sa] of b.style) if (sa > best) { best = sa; style = s2; }
    big.push({ cx: sx / n, cz: sz / n, hw: side, hd: side, th: 0, y0: b.y0, y1, wall, roof, style });
    st.blocks++;
  }
  if (big.length && tpl) out.push(prismDraw(big, tpl));
  st.tris = out.reduce((t, d) => t + (d.index ? d.index.length / 3 : Object.values(d.attrs)[0].length / 9) * (d.inst ? d.inst.matrix.length / 16 : 1), 0);
  return { pack: { ...pack, draws: out }, stats: st };
}

/** All prisms of a leaf as one facade draw: 4 walls and a roof, flat shaded (20 vertices, 10 triangles). */
function prismDraw(list: Prism[], tpl: { spec: Draw['spec'] }): Draw {
  const nv = list.length * 20;
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 3), col = new Uint8Array(nv * 3), sty = new Int8Array(nv), base = new Float32Array(nv);
  const idx = nv > 65535 ? new Uint32Array(list.length * 30) : new Uint16Array(list.length * 30);
  let v = 0, o = 0;
  const put = (x: number, y: number, z: number, n: number[], c: number[], q: Prism) => {
    pos.set([x, y, z], v * 3); nor.set(n.map(a => Math.round(a * 127)), v * 3); col.set(c.map(a => Math.round(Math.min(1, Math.max(0, a)) * 255)), v * 3); sty[v] = q.style; base[v] = q.y0; v++;
  };
  for (const q of list) {
    const c = Math.cos(q.th), s = Math.sin(q.th);
    const corner = (su: number, sv: number): [number, number] => [q.cx + su * q.hw * c - sv * q.hd * s, q.cz + su * q.hw * s + sv * q.hd * c];
    const K = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    for (let w = 0; w < 4; w++) {
      const [ax, az] = K[w], [bx, bz] = K[(w + 1) % 4];
      const nx = bz - az, nz = -(bx - ax), l = Math.hypot(nx, nz) || 1;
      const n = [nx / l, 0, nz / l], b0 = v;
      put(ax, q.y0, az, n, q.wall, q); put(bx, q.y0, bz, n, q.wall, q); put(bx, q.y1, bz, n, q.wall, q); put(ax, q.y1, az, n, q.wall, q);
      idx.set([b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2], o); o += 6;
    }
    const b0 = v;
    for (const [x, z] of K) put(x, q.y1, z, [0, 1, 0], q.roof, q);
    idx.set([b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2], o); o += 6;
  }
  return {
    spec: { ...tpl.spec, glow: undefined, street: undefined, matrix: ident,
      attrs: { position: { type: 'Float32', size: 3, norm: false, blob }, normal: { type: 'Int8', size: 3, norm: true, blob }, color: { type: 'Uint8', size: 3, norm: true, blob }, aStyle: { type: 'Int8', size: 1, norm: false, blob }, aBase: { type: 'Float32', size: 1, norm: false, blob } },
      index: { type: idx instanceof Uint32Array ? 'Uint32' : 'Uint16', blob }, tris: idx.length / 3, bytes: 0 } as Draw['spec'],
    attrs: { position: pos, normal: nor, color: col, aStyle: sty, aBase: base }, index: idx,
  } as Draw;
}
