/**
 * The white placeholder (docs/white-placeholder.md; Sam, 2026-11-27): every area that isn't
 * loaded draws as the white study model, white masses with ink on one plain paper ground, so the
 * board never shows an empty square. When an area mounts, its placeholder dissolves into it, and
 * is then hidden. Unloading (later) shows it again.
 *
 * One mesh per area, one draw (plus its shadow). The masses are the area's own far form, baked
 * (city/placeholder.node.ts), so each stands where its coloured building lands, on the ground
 * the area draws. The look matches the opening's white model (city/white-model.ts): the same
 * paper white and albedo, the same ink, the same easing and length of fade.
 *
 * The dissolve draws no blending: the index is ordered so that shrinking its draw range removes
 * masses one at a time in a stable random order (then the ground, then the skirt), the stippled
 * dissolve phones need, at no shader cost. The material is plain Lambert, a program City already
 * compiles, pulled slightly toward the camera so its pixels win over the area arriving under it.
 * At night the ink pass draws lines cream inside the areas still white (vignette/ink.ts uMark).
 */
import * as THREE from 'three';
import { i85Faces, i85Rim, i85RimExtra } from './i85-rim';
import { decodePlaceholder, eastPlaceholderFile, placeholderFile, southPlaceholderFile, type PlaceholderAreaData } from './placeholder-data';
import { bakeBytes } from '../terrain/ground-bake';
import { WHITE_ALBEDO, WHITE_FADE_MS, WHITE_MODEL, easeInOut } from './white-model';
import type { FarBox } from './far-board';

type Floor = Pick<PlaceholderAreaData, 'area' | 'ground'> & { join?: Float32Array };
export function placeholderGroundAt(d: Floor, x: number, z: number) {
  const b = d.area.bounds, { cols, rows, step } = d.area.ground;
  if (cols < 2 || rows < 2 || x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return null;
  const { area, ground } = d;
  // In the triangle that touches x=1800 interpolate along the fan from
  // both inland corners, using the same split in both white and coloured ground.
  const west = area.id==='r16';
  const edge = west ? b.maxX : b.minX;
  const u = (west ? edge-x : x-edge)/step;
  if (u>=0 && u<1) {
    const r = Math.floor((z-b.minZ)/step), z0 = b.minZ+r*step;
    const rim = i85Rim(area.id,edge,z0,step);
    if (rim && r>=0 && r<rows-1) {
      const mid = rim[Math.floor(rim.length/2)];
      const k = r*cols + (west ? cols-2 : 1);
      const along = z-z0-mid[0]*(1-u);
      if (along>=0 && along<=step*u)
        return (mid[1]*(1-u)+ground[k]*(u-along/step)+ground[k+cols]*along/step)/10;
      const south = along>0;
      const t = (z-z0-(south ? step*u : 0))/(1-u);
      for (let i=1;i<rim.length;i++) {
        const [a,h] = rim[i-1], [d,k2] = rim[i];
        if (t<a || t>d) continue;
        const y = h+(k2-h)*(t-a)/(d-a);
        return (y*(1-u)+ground[south ? k+cols : k]*u)/10;
      }
    }
  }
  // The last column and row sit on the edge, so their spacing can be shorter than `step`.
  const c0 = Math.min(cols - 2, Math.floor((x - b.minX) / step)), r0 = Math.min(rows - 2, Math.floor((z - b.minZ) / step));
  const xa = Math.min(b.minX + c0 * step, b.maxX), xb = Math.min(b.minX + (c0 + 1) * step, b.maxX);
  const za = Math.min(b.minZ + r0 * step, b.maxZ), zb = Math.min(b.minZ + (r0 + 1) * step, b.maxZ);
  const fc = xb > xa ? (x - xa) / (xb - xa) : 0, fr = zb > za ? (z - za) / (zb - za) : 0;
  const h = (cc: number, rr: number) => d.ground[rr * cols + cc];
  // The rendered cell is two triangles split p00 to p11 (buildArea), so read the plane under the point, not a bilinear blend.
  const h00 = h(c0, r0), h10 = h(c0 + 1, r0), h01 = h(c0, r0 + 1), h11 = h(c0 + 1, r0 + 1);
  if (d.join && !r0) {
    const nw = d.join[(xa-b.minX)/5];
    if (fr >= fc) return nw*(1-fr) + ((fr-fc)*h01 + fc*h11)/10;
    // Project back from the south-east fan vertex onto the fine edge.
    const u = (xa-b.minX + (xb-xa)*(fc-fr)/(1-fr))/5;
    const k = Math.min(Math.floor(u),d.join.length-2);
    return fr*h11/10 + (1-fr)*(d.join[k] + (u-k)*(d.join[k+1]-d.join[k]));
  }
  return (fr >= fc ? h00 + fc * (h11 - h01) + fr * (h01 - h00) : h00 + fc * (h10 - h00) + fr * (h11 - h10)) / 10;
}

export { eastPlaceholderFile, placeholderFile, southPlaceholderFile };
/** The most areas the ink pass tests for cream night lines (vignette/ink.ts MARK_RECTS). */
export { MARK_RECTS } from '../vignette/ink';
/** Night: City's night blue (bgNight, tableNight), a little lifted (Sam, 2026-11-27). */
/**
 * After dark the white takes the loaded ground's albedo (the ground map's base fill,
 * terrain/ground-map.ts) and no emissive, so City's own night light darkens it as it darkens the
 * real ground beside it. The old lifted blue (#47547c, emissive #2b3554) glowed: on the full board at
 * blue hour and night an unloaded row read as a bright blue rectangle (Sam, 2026-11-30).
 */
const NIGHT_COLOR = new THREE.Color('#b5bd97');
/** Share of the dissolve spent on the masses; the ground and skirt go in the rest. */
const MASS_SHARE = 0.65;

const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
/** `?perf&placeholder=off`: no placeholder; `?perf&placeholder=flat`: shared vertices and a
 * flat-shaded material (half the memory, its own program). For A/B runs. */
const perfMode = (() => { const p = params.get('perf'); return p !== null && p !== '0' && p !== 'off' ? params.get('placeholder') : null; })();
export const placeholderOff = perfMode === 'off';
export const placeholderFlat = perfMode === 'flat';
/** Dev: `?placeholderfade=0.5` holds every dissolve at that progress, for stills;
 * `?placeholderfade=brookwood-south:0.5` holds only that area's. */
const pinnedFade = (() => {
  const v = import.meta.env.DEV ? params.get('placeholderfade') : null;
  if (!v) return null;
  const [id, p] = v.includes(':') ? v.split(':') : [null, v];
  return { id, p: Number(p) };
})();

declare const __CITY_STRIP__: boolean;
type Bridge = import('./tiles/bridge').Bridge;
export async function loadPlaceholder(dataRoot: string, signal?: AbortSignal, file: string | { path: string; bridge: Bridge } = placeholderFile): Promise<PlaceholderAreaData[] | null> {
  if (placeholderOff) return null;
  try {
    const bridge = __CITY_STRIP__ && typeof file !== 'string' ? file.bridge : undefined;
    if (__CITY_STRIP__ && typeof file !== 'string') {
      file = file.path;
      const timeout = AbortSignal.timeout(8000);
      signal = signal ? AbortSignal.any([signal,timeout]) : timeout;
    }
    const r = await fetch(`${dataRoot}/${file}`, { signal });
    if (!r.ok) throw Error(`${file} (${r.status})`);
    if (__CITY_STRIP__ && bridge) {
      return await bridge.decode(String(file), await bakeBytes(r));
    }
    return decodePlaceholder(await bakeBytes(r));
  } catch (error) {
    // Older data (no bake yet) or a failed fetch: City shows what it did before.
    if (!signal?.aborted) console.warn('City placeholder unavailable', error);
    return null;
  }
}

/** Index ranges, in draw order: skirt, ground, generic masses, then landmark masses (when the file
 * says how many: `genericEnd` is then where they start, else null). */
interface Built { geometry: THREE.BufferGeometry; massEnd: number; groundEnd: number; skirtEnd: number; genericEnd: number | null }

/**
 * A deck run's cross-sections, in decimetres from the area's origin: left and right of the run, top
 * and soffit, at each of its `n` points `P` (x, top y, z). `edgesDm` are the area's north and south
 * edges. The white draws them, and so does the east rows' far form (east-far.ts).
 */
export function deckCorners(n: number, P: (j: number) => number[], half: number, depth: number, edgesDm: number[]) {
  // The cross-section at point j: left and right of the run, top and soffit. Both segments at a
  // bend use the same one, mitred between their directions, so the joint has no gap or overlap.
  const side = (j0: number, j1: number): [number, number] => {
    const a = P(j0), c = P(j1), dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  };
  // A run that ends on the area's north or south edge (a seam with the board beside it) ends flush
  // with that edge, on a cut along it, as the neighbour's deck does: a cap square to a skewed run
  // would overlap the deck there on one side and leave a wedge on the other.
  // Slide corner c along the run's direction (dx, dz) onto the edge plane at `plane`.
  const flush = (c: number[], dx: number, dz: number, plane: number) => {
    const t = (plane - c[2]) / dz;
    return [Math.round(c[0] + dx * t), c[1], Math.round(plane)];
  };
  return Array.from({ length: n }, (_, j) => {
    const into = side(Math.max(0, j - 1), Math.max(1, j)), away = side(Math.min(n - 2, j), Math.min(n - 1, j + 1));
    let mx = into[0] + away[0], mz = into[1] + away[1];
    const l = Math.hypot(mx, mz);
    [mx, mz] = l > 1e-6 ? [mx / l, mz / l] : into;
    // A mitre reaches out by 1 / cos(half the bend); a hairpin is held to twice the half width.
    const reach = half / Math.max(0.5, mx * into[0] + mz * into[1]);
    const [x, yy, z] = P(j), ox = Math.round(mx * reach), oz = Math.round(mz * reach);
    const out = { lt: [x + ox, yy, z + oz], rt: [x - ox, yy, z - oz], lb: [x + ox, yy - depth, z + oz], rb: [x - ox, yy - depth, z - oz] };
    // The two ends of the run, slid along it onto the edge (a middle point is never on one).
    if (j === 0 || j === n - 1) {
      const at = P(j), other = P(j === 0 ? 1 : n - 2), dx = at[0] - other[0], dz = at[2] - other[2];
      const plane = edgesDm.find(e => Math.abs(at[2] - e) <= 3);
      if (plane !== undefined && Math.abs(dz) >= 0.05 * Math.hypot(dx, dz))
        for (const key of ['lt', 'rt', 'lb', 'rb'] as const) out[key] = flush(out[key], dx, dz, plane);
    }
    return out;
  });
}

/**
 * One area's geometry, in decimetres from (ox, 0, oz) (the mesh scales by 0.1). The index runs
 * skirt, ground, masses, so a draw range ending early drops masses first and the skirt last; the
 * masses come shuffled from the bake and the ground cells are shuffled here.
 *
 * With `normals` (the default), walls and roofs get their own vertices and face normals, and the
 * ground smooth ones, so the layer draws with a plain Lambert material whose program City already
 * has (the mosaic plinth's). Without, vertices are shared and the material must be flat-shaded
 * (about half the memory, one more program).
 */
export function buildArea(d: PlaceholderAreaData, normals = true, bottomY = d.area.bottomY): Built {
  const { area, ground, ringN, y, xz, roof } = d;
  const deckN = d.deckN ?? new Uint8Array(0), deckWD = d.deckWD ?? new Int16Array(0), deckP = d.deckP ?? new Int16Array(0);
  // Deck runs (version 2): per segment a top, two sides and a soffit (16 vertices, 8 triangles),
  // per run two end caps (8 vertices, 4 triangles).
  let deckVerts = 0, deckTris = 0;
  for (let i = 0; i < deckN.length; i++) { const seg = Math.max(0, deckN[i] - 1); if (!seg) continue; deckVerts += 16 * seg + 8; deckTris += 8 * seg + 4; }
  const { cols, rows, step } = area.ground;
  // An area of masses alone (no ground or skirt): downtown's white far form, built at runtime.
  const cells = cols > 1 && rows > 1 ? (cols - 1) * (rows - 1) : 0;
  const b = area.bounds;
  const dm = (v: number) => Math.round(v * 10);
  const gx = (c: number) => dm(Math.min(b.minX + c * step, b.maxX) - area.ox);
  const gz = (r: number) => dm(Math.min(b.minZ + r * step, b.maxZ) - area.oz);
  const groundVerts = cells ? cols * rows : 0, edge = cells ? 2 * (cols - 1) + 2 * (rows - 1) : 0;
  let ringVerts = 0, roofTris = 0;
  for (let i = 0; i < ringN.length; i++) { ringVerts += ringN[i]; roofTris += ringN[i] - 2; }
  // Shared: ground, one bottom vertex per edge node, two per ring vertex. With normals: ground,
  // four per skirt segment, four per wall and one per roof vertex.
  // The same edge must survive any white/coloured pairing. Each bend costs
  // one land and one vertical triangle. Remove that many straight segments
  // from the bottom of the south wall, keeping every upper segment.
  const west = area.id === 'r16', seam = west ? b.maxX : b.minX;
  const bends = cells && b.minZ === -6500 && b.maxZ === -5700 && cols > i85RimExtra + 1
    && i85Rim(area.id, seam, -6380, step) ? i85RimExtra / 2 : 0;
  // With bends each wall shares its vertices along the side, duplicating
  // the four corners for face normals. Flat shading reuses the land on top.
  const skirtVerts = bends ? edge - 2*bends + 4 + (normals ? edge + bends + 4 : 0) : edge * (normals ? 4 : 1);
  const vertices = groundVerts + bends + skirtVerts + (normals ? 5 : 2)*ringVerts + deckVerts;
  const pos = new Int16Array(vertices * 3);
  const nrm = normals ? new Int8Array(vertices * 3) : null;
  let v = 0;
  // The normal the next put() takes (Int8, normalised), set by unit().
  let nx = 0, ny = 127, nz = 0;
  const unit = (x: number, yy: number, z: number) => { const l = 127 / (Math.sqrt(x * x + yy * yy + z * z) || 1); nx = Math.round(x * l); ny = Math.round(yy * l); nz = Math.round(z * l); };
  const put = (x: number, yy: number, z: number) => {
    pos[v * 3] = x; pos[v * 3 + 1] = yy; pos[v * 3 + 2] = z;
    if (nrm) { nrm[v * 3] = nx; nrm[v * 3 + 1] = ny; nrm[v * 3 + 2] = nz; }
    return v++;
  };
  if (cells) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    // Smooth ground normals from the grid's slopes (decimetres both ways).
    const h = (cc: number, rr: number) => ground[Math.min(rows - 1, Math.max(0, rr)) * cols + Math.min(cols - 1, Math.max(0, cc))];
    const dx = gx(Math.min(cols - 1, c + 1)) - gx(Math.max(0, c - 1)), dz = gz(Math.min(rows - 1, r + 1)) - gz(Math.max(0, r - 1));
    unit(-(h(c + 1, r) - h(c - 1, r)) / (dx || 1), 1, -(h(c, r + 1) - h(c, r - 1)) / (dz || 1));
    put(gx(c), ground[r * cols + c], gz(r));
  }
  const fans = new Map<number, number[]>();
  const tint: number[] = [];
  if (bends) for (let r = 0; r < rows - 1; r++) {
    const rim = i85Rim(area.id, seam, b.minZ + r*step, step);
    if (!rim) continue;
    const first = r*cols + (west ? cols-1 : 0);
    const points = rim.map(([dz, height]) => {
      if (dz === 0 || dz === step) {
        const point = dz ? first + cols : first;
        pos[3*point+1] = height;
        return point;
      }
      unit(0,1,0);
      tint.push(dz < step/2 ? first : first+cols);
      return put(dm(seam-area.ox), height, gz(r)+dm(dz));
    });
    fans.set(west ? first-1 : first, points);
  }
  const bottom = dm(bottomY);
  // The perimeter, clockwise from above.
  const ring: number[] = [];
  if (cells) for (let c = 0; c < cols - 1; c++) ring.push(c);
  if (cells) {
    for (let r = 0; r < rows - 1; r++) ring.push(r * cols + cols - 1);
    for (let c = cols - 1; c > 0; c--) ring.push((rows - 1) * cols + c);
    for (let r = rows - 1; r > 0; r--) ring.push(r * cols);
  }
  const indexCount = 3 * (2 * cells + 2 * edge + roofTris + 2 * ringVerts + deckTris);
  const index = vertices > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  let k = 0;
  const tri = (a: number, b2: number, c: number) => { index[k++] = a; index[k++] = b2; index[k++] = c; };
  const px = (i: number) => pos[i * 3], py = (i: number) => pos[i * 3 + 1], pz = (i: number) => pos[i * 3 + 2];
  /** A wall from (ax, az) to (bx, bz), facing (−dz, dx) of its direction: out for a ring running
   * counter-clockwise from above (the skirt's clockwise ring passes its ends swapped). */
  const wall = (ax: number, az: number, bx: number, bz: number, a0: number, a1: number, b0: number, b1: number, shared?: [number, number, number, number]) => {
    let q: [number, number, number, number];
    if (shared) q = shared;
    else {
      unit(-(bz - az), 0, bx - ax);
      q = [put(ax, a0, az), put(bx, b0, bz), put(bx, b1, bz), put(ax, a1, az)];
    }
    tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]);
  };
  // Skirt: outward walls down to the plinth's bottom (drawn first, so it goes last). Its ring runs
  // clockwise from above, so each segment is drawn from its far end back.
  if (bends) {
    // The ring goes clockwise. At each top edge advance the bottom edge
    // only when its next span starts. Both triangles face outward.
    const side = (points: number[], spans: number) => {
      const last = points.length-1;
      unit(pz(points[last])-pz(points[0]), 0, px(points[0])-px(points[last]));
      const top = normals ? points.map(i => put(px(i),py(i),pz(i))) : points;
      let base = put(px(points[0]),bottom,pz(points[0]));
      for (let i=1; i<=last; i++) {
        const point = points[i];
        if (Math.floor(i*spans/last) !== Math.floor((i-1)*spans/last)) {
          const next = put(px(point),bottom,pz(point));
          tri(next,base,top[i-1]);
          base = next;
        }
        tri(base,top[i-1],top[i]);
      }
    };
    const end = [...ring,0];
    let start = 0;
    for (const count of [cols-1, rows-1, cols-1, rows-1]) {
      const points = [end[start]];
      const south = start === cols+rows-2;
      for (let j=start; j<start+count; j++) {
        const a = end[j], c = end[j+1];
        const fan = Math.abs(a-c) === cols && fans.get(west ? a-1 : c);
        if (fan) {
          const inside = fan.slice(1,-1);
          points.push(...(west ? inside : inside.reverse()));
        }
        points.push(c);
      }
      side(points, south ? count-2*bends : count);
      start += count;
    }
  } else {
    const under = normals ? null : ring.map(i => put(px(i), bottom, pz(i)));
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      if (under) wall(0, 0, 0, 0, 0, 0, 0, 0, [under[(i + 1) % ring.length], under[i], a, c]);
      else wall(px(c), pz(c), px(a), pz(a), bottom, py(c), bottom, py(a));
    }
  }
  const massStart = v;
  const skirtEnd = k;
  // Ground cells, in a stable shuffled order.
  const order = Array.from({ length: cells }, (_, i) => i);
  let s = 0x9e3779b9 ^ area.id.length;
  const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const cell of order) {
    const r = Math.floor(cell / (cols - 1)), c = cell % (cols - 1);
    const p00 = r * cols + c, p10 = p00 + 1, p01 = p00 + cols, p11 = p01 + 1;
    const fan = bends && fans.get(p00);
    if (fan) i85Faces(fan,west ? p00 : p10,west ? p01 : p11,west,tri);
    else { tri(p00,p01,p11); tri(p00,p11,p10); }
  }
  const groundEnd = k;
  // Area-weight the inserted land normals like the coloured row. Only
  // ground faces contribute, never the vertical skirt underneath.
  if (bends && nrm) {
    const sums = new Float64Array(3*bends);
    for (let j=skirtEnd;j<groundEnd;j+=3) {
      const a=index[j]*3, b=index[j+1]*3, c=index[j+2]*3;
      if (Math.max(a,b,c)<3*groundVerts) continue;
      const ux=pos[b]-pos[a], uy=pos[b+1]-pos[a+1], uz=pos[b+2]-pos[a+2];
      const vx=pos[c]-pos[a], vy=pos[c+1]-pos[a+1], vz=pos[c+2]-pos[a+2];
      for (const i of [a,b,c]) if (i>=3*groundVerts) {
        const q=i-3*groundVerts;
        sums[q]+=uy*vz-uz*vy; sums[q+1]+=uz*vx-ux*vz; sums[q+2]+=ux*vy-uy*vx;
      }
    }
    for (let i=0;i<sums.length;i+=3) {
      unit(sums[i],sums[i+1],sums[i+2]);
      nrm.set([nx,ny,nz],3*groundVerts+i);
    }
  }
  // Masses: walls and a roof each, no floor. Rings run counter-clockwise from above.
  let at = 0, rt = 0;
  // The landmark masses come last in the file (when it counts them): where they start.
  const firstLandmark = area.landmarks === undefined ? -1 : ringN.length - area.landmarks;
  let genericEnd: number | null = null;
  for (let i = 0; i < ringN.length; i++) {
    if (i === firstLandmark) genericEnd = k;
    const n = ringN[i], y0 = y[i * 2], y1 = y[i * 2 + 1];
    const X = (j: number) => xz[(at + (j % n)) * 2], Z = (j: number) => xz[(at + (j % n)) * 2 + 1];
    let top: number;
    if (normals) {
      for (let j = 0; j < n; j++) wall(X(j), Z(j), X(j + 1), Z(j + 1), y0, y1, y0, y1);
      top = v;
      unit(0, 1, 0);
      for (let j = 0; j < n; j++) put(X(j), y1, Z(j));
    } else {
      const base = v;
      for (let j = 0; j < n; j++) put(X(j), y0, Z(j));
      for (let j = 0; j < n; j++) put(X(j), y1, Z(j));
      for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; wall(0, 0, 0, 0, 0, 0, 0, 0, [base + j, base + j1, base + n + j1, base + n + j]); }
      top = base + n;
    }
    // The bake stores roof triangles facing up.
    for (let t = 0; t < n - 2; t++) tri(top + roof[(rt + t) * 3], top + roof[(rt + t) * 3 + 1], top + roof[(rt + t) * 3 + 2]);
    at += n; rt += n - 2;
  }
  // With no landmarks the far form ends where the masses do, before any decks.
  if (firstLandmark === ringN.length) genericEnd = k;
  // Decks last, after the landmark masses: they draw and dissolve with the white, and the far form's
  // range [groundEnd, genericEnd) never reaches them, so they never draw over a mounted row's decks.
  const quad = (a: number[], b2: number[], c: number[], e: number[]) => {
    // Normal from the quad's own winding (counter-clockwise seen from outside).
    const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2], wx = e[0] - a[0], wy = e[1] - a[1], wz = e[2] - a[2];
    unit(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx);
    const q = [put(a[0], a[1], a[2]), put(b2[0], b2[1], b2[2]), put(c[0], c[1], c[2]), put(e[0], e[1], e[2])];
    tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]);
  };
  for (let i = 0, pt = 0; i < deckN.length; pt += deckN[i], i++) {
    const n = deckN[i], half = deckWD[i * 2] / 2, depth = deckWD[i * 2 + 1];
    if (n < 2) continue;
    const P = (j: number) => [deckP[(pt + j) * 3], deckP[(pt + j) * 3 + 2], deckP[(pt + j) * 3 + 1]]; // x, top y, z
    const corners = deckCorners(n, P, half, depth, [dm(b.minZ - area.oz), dm(b.maxZ - area.oz)]);
    for (let j = 0; j < n - 1; j++) {
      const a = corners[j], c = corners[j + 1];
      // Each quad's (b − a) × (e − a) points out (placeholder-decks.test.ts checks every face).
      quad(a.lt, c.lt, c.rt, a.rt);     // top
      quad(a.rb, c.rb, c.lb, a.lb);     // soffit
      quad(a.lb, c.lb, c.lt, a.lt);     // left side
      quad(a.rt, c.rt, c.rb, a.rb);     // right side
    }
    const s0 = corners[0], s1 = corners[n - 1];
    quad(s0.rt, s0.rb, s0.lb, s0.lt);   // start cap
    quad(s1.lt, s1.lb, s1.rb, s1.rt);   // end cap
  }
  const geometry = new THREE.BufferGeometry();
  if (bends) geometry.userData.rim = { tint, massStart };
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nrm) geometry.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, skirtEnd, groundEnd, massEnd: k, genericEnd };
}

/**
 * The placeholder's one material: the opening's white on a plain Lambert material (no shader
 * changes, so it shares a program City already compiles), pulled slightly toward the camera.
 */
export function placeholderMaterial(flat = false) {
  const material = new THREE.MeshLambertMaterial({ color: new THREE.Color(WHITE_MODEL).multiplyScalar(WHITE_ALBEDO), flatShading: flat });
  // Where a placeholder and the area arriving under it coincide, white wins.
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -8;
  // Shadows from both faces, as City's casters draw them: a front-sided material casts with back
  // faces (three's default), which compiled one more depth program on High at night.
  material.shadowSide = THREE.DoubleSide;
  return material;
}

/**
 * What an area's white shows: `full` (not loaded: ground, skirt and every mass), `far` (loaded and
 * beyond the far switch: the generic masses alone, standing in for its buildings and houses;
 * landmarks keep their own far forms, in colour) or `hidden`.
 */
type State = 'full' | 'far' | 'hidden';
/** A dissolve from the range drawn when it started to the state's. `classic` is the loading
 * profile (masses, then ground, then skirt), between `full` and `hidden`. */
type Fade = { start: number | null; to: State; from: [number, number]; classic: 'in' | 'out' | null; done?: () => void };
/**
 * Rows that share one mesh (the east strip: eleven rows would be eleven more draws, twenty-two with
 * shadows). Each row keeps its own `Entry`, state and dissolve; what the mesh draws is rebuilt from
 * the rows' drawn index ranges whenever one changes.
 */
interface Batch { mesh: THREE.Mesh; master: Uint16Array | Uint32Array; live: Uint16Array | Uint32Array; members: Entry[] }
type Entry = {
  mesh: THREE.Mesh; built: Built; state: State; range: [number, number];
  /** Whether this area draws now (the mesh's own flag, or for a batched row its own: the batch mesh draws while any row does). */
  visible: boolean;
  batch?: Batch; /** Where this row's index starts in the batch's master index. */ base?: number;
};

/** A box (or its footprint ring, when it has one of up to 40 vertices) as a counter-clockwise ring
 * seen from above, in scene metres. */
function farRing(b: FarBox): [number, number][] {
  if (b.ring && b.ring.length >= 6 && b.ring.length <= 80) {
    const ring: [number, number][] = [];
    for (let i = 0; i < b.ring.length; i += 2) ring.push([b.ring[i], b.ring[i + 1]]);
    return ring;
  }
  const { cx, cz, ux, uz, hx, hz } = b;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => [cx + su * hx * ux - sv * hz * uz, cz + su * hx * uz + sv * hz * ux]);
}

/**
 * White masses from far-board boxes, for an area the file doesn't cover (downtown, which is built
 * before any frame): masses alone, no ground or skirt, all generic. Same layout as the file's, so
 * buildArea draws it the same way.
 */
export function areaFromBoxes(id: string, boxes: readonly FarBox[], bounds: PlaceholderAreaData['area']['bounds']): PlaceholderAreaData {
  const ox = Math.round((bounds.minX + bounds.maxX) / 2), oz = Math.round((bounds.minZ + bounds.maxZ) / 2);
  const dm = (v: number) => Math.max(-32768, Math.min(32767, Math.round(v * 10)));
  const ringN: number[] = [], y: number[] = [], xz: number[] = [], roof: number[] = [];
  for (const b of boxes) {
    if (b.y1 - b.y0 < 1) continue;
    let ring = farRing(b).map(([x, z]) => [dm(x - ox), dm(z - oz)] as [number, number]);
    // Counter-clockwise seen from above (+y), as the bake stores them: signed area over (x, z) negative.
    let a2 = 0;
    for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; a2 += ring[i][0] * ring[j][1] - ring[j][0] * ring[i][1]; }
    if (Math.abs(a2) < 200) continue;
    if (a2 > 0) ring = ring.reverse();
    const tris = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
    ringN.push(ring.length);
    y.push(dm(b.y0), dm(b.y1));
    for (const [x, z] of ring) xz.push(x, z);
    for (let t = 0; t < ring.length - 2; t++) {
      const [p, q, r] = tris[t] ?? tris[0] ?? [0, 1, 2];
      const ex = ring[q][0] - ring[p][0], ez = ring[q][1] - ring[p][1], fx = ring[r][0] - ring[p][0], fz = ring[r][1] - ring[p][1];
      roof.push(...(ez * fx - ex * fz > 0 ? [p, q, r] : [p, r, q]));
    }
  }
  return {
    area: { id, ox, oz, bounds, bottomY: 0, ground: { step: 40, cols: 0, rows: 0 }, buildings: ringN.length, ringVerts: xz.length / 2, roofTris: roof.length / 3, landmarks: 0 },
    ground: new Int16Array(0), ringN: Uint8Array.from(ringN), y: Int16Array.from(y), xz: Int16Array.from(xz), roof: Uint8Array.from(roof),
  };
}

/** North to south, keeping packed decimetre coordinates in range. */
export function placeholderGroups(ds: PlaceholderAreaData[], spanM = 4000) {
  const sorted = [...ds].sort((a, b) => a.area.oz - b.area.oz);
  const groups: PlaceholderAreaData[][] = [];
  for (const d of sorted) {
    const g = groups.at(-1);
    if (g && d.area.oz - g[0].area.oz <= spanM) g.push(d); else groups.push([d]);
  }
  return groups;
}

export function createPlaceholder(areas: PlaceholderAreaData[], o: { bridge?: Bridge; reducedMotion: boolean; flat?: boolean;
  /** Called when an area's placeholder appears or disappears (shadow maps that cache it). */
  changed?: () => void;
  /** The skirt's bottom (scene y), City's plinth bottom; the file's when not given. */
  bottomY?: number }) {
  o = { flat: placeholderFlat, ...o };
  const group = new THREE.Group();
  group.name = 'white placeholder';
  group.userData.perf = 'placeholder';
  const material = placeholderMaterial(o.flat);
  if (__CITY_STRIP__ && o.bridge) {
    material.vertexColors = true;
    material.side = THREE.DoubleSide;
    material.color.set(0xffffff);
  }
  const day = material.color.clone();
  const meshes = new Map<string, Entry>();
  const bounds = new Map<string, PlaceholderAreaData['area']['bounds']>();
  /** Only what groundAt reads: the rest of a row's decoded arrays (rings, roofs, decks) is dropped once built. */
  const grounds = new Map<string, Pick<PlaceholderAreaData, 'area' | 'ground'>>();
  const fades = new Map<string, Fade>();
  const add = (d: PlaceholderAreaData) => {
    const built = buildArea(d, !o.flat, o.bottomY);
    if (__CITY_STRIP__) o.bridge?.paint(built.geometry,d,!o.flat);
    const mesh = new THREE.Mesh(built.geometry, material);
    mesh.name = 'placeholder ' + d.area.id;
    mesh.position.set(d.area.ox, 0, d.area.oz);
    mesh.scale.setScalar(0.1);
    mesh.castShadow = mesh.receiveShadow = true;
    // Already white: the opening's white model leaves it as it is (white-model.ts).
    mesh.userData.placeholder = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    // Never picked: three raycasts hidden meshes too, and the placeholder is not the board.
    mesh.raycast = () => {};
    group.add(mesh);
    const e: Entry = { mesh, built, state: 'full', range: [0, built.massEnd], visible: true };
    if (__CITY_STRIP__) o.bridge?.distant.add(d.area, e);
    meshes.set(d.area.id, e);
    bounds.set(d.area.id, d.area.bounds);
    grounds.set(d.area.id, { area: d.area, ground: d.ground });
    return e;
  };
  for (const d of areas) add(d);
  /** The index range a state draws. */
  const rangeOf = (b: Built, s: State): [number, number] => s === 'full' ? [0, b.massEnd] : s === 'far' ? [b.groundEnd, b.genericEnd ?? b.groundEnd] : [b.groundEnd, b.groundEnd];
  /** Take an area out for a replacement: its own mesh goes; a batched row only leaves its batch (the others keep drawing). */
  const dropEntry = (id: string) => {
    const old = meshes.get(id);
    if (!old) return;
    fades.delete(id);
    if (old.batch) {
      old.batch.members = old.batch.members.filter(m => m !== old);
      old.visible = false;
      // The last row out takes the shared mesh with it.
      if (old.batch.members.length) recompose(old.batch);
      else { old.mesh.removeFromParent(); old.mesh.geometry.dispose(); }
    }
    else { old.mesh.removeFromParent(); old.mesh.geometry.dispose(); }
    meshes.delete(id);
  };
  /** Rebuild a batch's drawn index from its rows' drawn ranges (each a slice of the row's own index, in order). */
  const recompose = (b: Batch) => {
    let n = 0;
    for (const m of b.members) {
      if (!m.visible || m.range[1] <= m.range[0]) continue;
      b.live.set(b.master.subarray(m.base! + m.range[0], m.base! + m.range[1]), n);
      n += m.range[1] - m.range[0];
    }
    b.mesh.geometry.index!.needsUpdate = true;
    b.mesh.geometry.setDrawRange(0, n);
    b.mesh.visible = n > 0;
  };
  /** Draw [start, end) of the index, in whole triangles; hidden when empty. */
  const draw = (e: Entry, start: number, end: number, keepVisible = false) => {
    const s0 = Math.floor(start / 3 + 1e-6) * 3, e0 = Math.max(s0, Math.ceil(end / 3 - 1e-6) * 3);
    e.range = [s0, e0];
    const visible = keepVisible || e0 > s0;
    if (visible !== e.visible) o.changed?.();
    e.visible = visible;
    if (e.batch) { recompose(e.batch); return; }
    e.mesh.geometry.setDrawRange(s0, e0 - s0);
    e.mesh.visible = visible;
  };
  /** Settle an area in a state at once. */
  const settle = (id: string, e: Entry, s: State) => {
    fades.delete(id);
    e.state = s;
    const [a, b] = rangeOf(e.built, s);
    draw(e, a, b);
    e.mesh.userData.fading = [...fades.keys()].some(k => meshes.get(k)?.mesh === e.mesh);
  };
  /** Dissolve an area to a state, from whatever it draws now. */
  const fadeTo = (id: string, e: Entry, to: State, done?: () => void) => {
    if (o.reducedMotion) { settle(id, e, to); done?.(); return; }
    const from: [number, number] = e.visible ? [...e.range] : rangeOf(e.built, 'hidden');
    const was = fades.has(id) ? null : e.state;
    // The loading dissolve (its own profile) only between a settled full and hidden.
    const classic = was === 'full' && to === 'hidden' ? 'out' : was === 'hidden' && to === 'full' ? 'in' : null;
    // Shown from the start, drawing nothing yet: it counts as white for the ink.
    if (classic === 'in') draw(e, 0, 0, true);
    e.state = to;
    fades.set(id, { start: null, to, from, classic, done });
    e.mesh.userData.fading = true;
  };
  return {
    group,
    material,
    /**
     * The white's ground height (scene y, metres) at (x, z), over its ground triangles, or null
     * outside every area it covers. The camera stands on this over a row that isn't loaded yet.
     */
    groundAt(x: number, z: number) {
      for (const d of grounds.values()) {
        const y = placeholderGroundAt(d, x, z);
        if (y !== null) return y;
      }
      return null;
    },
    /** The areas the file covers. */
    get ids() { return [...meshes.keys()]; },
    /** Show an area's placeholder whole (at boot, or when an area unloads). */
    show(id: string) { const e = meshes.get(id); if (e) settle(id, e, 'full'); },
    /** Hide at once (the area is on screen already). */
    hide(id: string) { const e = meshes.get(id); if (e) settle(id, e, 'hidden'); },
    /** The area has mounted under it: dissolve, starting on the next frame drawn. */
    reveal(id: string) {
      const e = meshes.get(id);
      if (!e || !e.visible || e.state === 'hidden') return;
      fadeTo(id, e, 'hidden');
    },
    /**
     * Show an area's placeholder by dissolving it in (the file arrived after the first frame, or the
     * area unmounts in view: `done` runs once the white covers it).
     */
    appear(id: string, done?: () => void) {
      const e = meshes.get(id);
      if (!e) { done?.(); return; }
      if (o.reducedMotion || (__CITY_STRIP__ && o.bridge && !done)) { settle(id, e, 'full'); done?.(); return; }
      settle(id, e, 'hidden');
      fadeTo(id, e, 'full', done);
    },
    /** Whether an area's white can stand in as its far form (the file says which masses are landmarks). */
    canFar(id: string) { return meshes.get(id)?.built.genericEnd != null; },
    /**
     * White as the far form of a loaded area: dissolve its generic masses in over its buildings
     * (`done` when they cover them), or out again. Landmarks and ground are never drawn white here.
     */
    far(id: string, on: boolean, done?: () => void) {
      const e = meshes.get(id);
      if (!e || e.built.genericEnd == null) return;
      if (on) fadeTo(id, e, 'far', done); else if (e.state !== 'hidden' || fades.has(id)) fadeTo(id, e, 'hidden');
    },
    /** Add white masses for an area the file doesn't cover (areaFromBoxes), hidden. Replaces any. */
    addArea(d: PlaceholderAreaData) {
      dropEntry(d.area.id);
      const e = add(d);
      settle(d.area.id, e, 'hidden');
      return e.mesh;
    },
    /**
     * Add several areas that share meshes (the east strip: one draw, not one per row). Rows are
     * grouped by z so each group's int16 decimetre coordinates stay in range from the group's origin
     * (at most `spanM` between the first and last row's origin), then merged. Each row keeps its
     * own state and dissolve. Hidden, like addArea. Returns the meshes.
     */
    addBatch(ds: PlaceholderAreaData[], spanM = 4000) {
      const groups = placeholderGroups(ds, spanM);
      const made: THREE.Mesh[] = [];
      for (const g of groups) {
        const ox = Math.round(g.reduce((t, d) => t + d.area.ox, 0) / g.length), oz = Math.round((g[0].area.oz + g.at(-1)!.area.oz) / 2);
        const builts = g.map(d => buildArea(d, !o.flat, o.bottomY));
        const vertices = builts.reduce((t, b) => t + b.geometry.getAttribute('position').count, 0);
        const indexCount = builts.reduce((t, b) => t + b.geometry.index!.count, 0);
        const normals = !o.flat;
        const pos = new Int16Array(vertices * 3), nrm = normals ? new Int8Array(vertices * 3) : null;
        const master = vertices > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
        const bases: number[] = [];
        let v = 0, k = 0;
        g.forEach((d, i) => {
          const src = builts[i].geometry, sp = src.getAttribute('position').array as Int16Array, si = src.index!.array;
          const dx = Math.round((d.area.ox - ox) * 10), dz = Math.round((d.area.oz - oz) * 10);
          for (let j = 0; j < sp.length; j += 3) {
            const x = sp[j] + dx, z = sp[j + 2] + dz;
            if (x < -32768 || x > 32767 || z < -32768 || z > 32767) throw new Error(`white batch: ${d.area.id} is out of int16 range from its group's origin`);
            pos[(v * 3) + j] = x; pos[(v * 3) + j + 1] = sp[j + 1]; pos[(v * 3) + j + 2] = z;
          }
          if (nrm) nrm.set(src.getAttribute('normal').array as Int8Array, v * 3);
          bases.push(k);
          for (let j = 0; j < si.length; j++) master[k + j] = si[j] + v;
          v += sp.length / 3; k += si.length;
          src.dispose();
        });
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        if (nrm) geometry.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
        const live = master instanceof Uint32Array ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
        const index = new THREE.BufferAttribute(live, 1);
        index.setUsage(THREE.DynamicDrawUsage);
        geometry.setIndex(index);
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'placeholder batch ' + g.map(d => d.area.id).join('+');
        mesh.position.set(ox, 0, oz);
        mesh.scale.setScalar(0.1);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.placeholder = true;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        mesh.raycast = () => {};
        group.add(mesh);
        const batch: Batch = { mesh, master, live, members: [] };
        g.forEach((d, i) => {
          dropEntry(d.area.id);
          // The row's own geometry is gone (its arrays copied into the batch): keep the ranges, point at the shared one.
          const e: Entry = { mesh, built: { ...builts[i], geometry }, state: 'hidden', range: [builts[i].groundEnd, builts[i].groundEnd], visible: false, batch, base: bases[i] };
          meshes.set(d.area.id, e);
          bounds.set(d.area.id, d.area.bounds);
          grounds.set(d.area.id, { area: d.area, ground: d.ground });
          batch.members.push(e);
        });
        recompose(batch);
        mesh.visible = false;
        made.push(mesh);
        // The closures above share this scope (mesh.raycast keeps it alive): drop the per-row geometries it still names.
        builts.length = 0;
      }
      return made;
    },
    /** Per frame: advance the dissolves. */
    update(now: number) {
      for (const [id, f] of fades) {
        const e = meshes.get(id)!;
        f.start ??= now;
        const pinned = f.classic !== 'in' && f.to !== 'full' && pinnedFade && (pinnedFade.id === null || pinnedFade.id === id) ? pinnedFade.p : null;
        const t = pinned ?? Math.min(1, (now - f.start) / WHITE_FADE_MS);
        if (t >= 1) { const done = f.done; settle(id, e, f.to); done?.(); continue; }
        const p = easeInOut(t), { skirtEnd, groundEnd, massEnd } = e.built;
        if (f.classic === 'in') {
          // In index order: the skirt, then the ground, then the masses.
          draw(e, 0, massEnd * p, true);
        } else if (f.classic === 'out') {
          // Masses go first, in their shuffled order, then the ground cells, then the skirt.
          const count = p < MASS_SHARE
            ? groundEnd + (massEnd - groundEnd) * (1 - p / MASS_SHARE)
            : skirtEnd + (groundEnd - skirtEnd) * (1 - (p - MASS_SHARE) / (1 - MASS_SHARE)) * (p < 0.97 ? 1 : 0);
          draw(e, 0, count);
        } else {
          // Toward or away from the far form: both ends of the range move, so masses (shuffled)
          // and ground cells leave or arrive one at a time; full to far drops the landmarks and
          // the ground together.
          const [a1, b1] = rangeOf(e.built, f.to);
          draw(e, f.from[0] + (a1 - f.from[0]) * p, f.from[1] + (b1 - f.from[1]) * p);
        }
      }
    },
    /** Whether a dissolve is running (the caller keeps drawing frames). */
    get fading() { return fades.size > 0; },
    /** The masses alone (the opening's map mode draws white buildings over the 2D map). */
    massesOnly(on: boolean) {
      for (const [id, e] of meshes) if (!fades.has(id) && e.state === 'full') draw(e, on ? e.built.groundEnd : 0, e.built.massEnd);
    },
    /** City's darkness (0 day, 1 night): white by day, a lifted night blue by night. */
    setNight(night: number) {
      if (!(__CITY_STRIP__ && o.bridge)) material.color.copy(day).lerp(NIGHT_COLOR, night);
    },
    /**
     * The areas drawn white now, as minX, minZ, maxX, maxZ per area, for the ink pass's cream night
     * lines: whole (not loaded) or as the far form. An area dissolving away is left out: the
     * coloured buildings arriving there take the city's own ink at once. Writes into `out` and
     * returns the count.
     */
    rects(out: Float32Array) {
      const list: { minX: number; minZ: number; maxX: number; maxZ: number; batch: boolean }[] = [];
      for (const [id, e] of meshes) {
        if (!e.visible || e.state === 'hidden') continue;
        list.push({ ...bounds.get(id)!, batch: !!e.batch });
      }
      // Rows of a batch that abut share one box (the ink pass tests MARK_RECTS of them at most).
      const rows = list.filter(r => r.batch).sort((a, b) => a.minZ - b.minZ || a.minX - b.minX);
      const merged: typeof list = [];
      for (const r of rows) {
        const last = merged.at(-1);
        if (last && last.minX === r.minX && last.maxX === r.maxX && Math.abs(last.maxZ - r.minZ) < 0.5) last.maxZ = Math.max(last.maxZ, r.maxZ);
        else merged.push({ ...r });
      }
      let n = 0;
      for (const b of [...list.filter(r => !r.batch), ...merged]) {
        if (n * 4 >= out.length) break;
        out.set([b.minX, b.minZ, b.maxX, b.maxZ], n++ * 4);
      }
      return n;
    },
    /** Low geometry this layer holds (bytes), shown or hidden. */
    get bytes() {
      let n = 0;
      // A batch's mesh is shared by its rows: count it once, with the master index it is rebuilt from.
      for (const mesh of new Set([...meshes.values()].map(e => e.mesh))) for (const a of [...Object.values(mesh.geometry.attributes), mesh.geometry.index]) n += a?.array.byteLength ?? 0;
      for (const b of new Set([...meshes.values()].map(e => e.batch))) n += b?.master.byteLength ?? 0;
      return n;
    },
    dispose() {
      for (const mesh of new Set([...meshes.values()].map(e => e.mesh))) mesh.geometry.dispose();
      material.dispose();
      group.removeFromParent();
    },
  };
}
export type Placeholder = ReturnType<typeof createPlaceholder>;
