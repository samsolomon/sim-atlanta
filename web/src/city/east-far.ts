/**
 * The east strip's coloured far form (?east=1; coordinator, 2026-12-07). Only a few east rows are built
 * (heap), so the rest used to stand white. Every row that has been on screen now draws in colour at a
 * small cost: the white's own coarse ground and masses, the ground painted with City's ground painter from
 * the row's map at a few metres a texel, and each mass in its building's colour. Both materials are
 * ones the built boards already compile, so it adds no shader program.
 *
 * Past FAR.orbitM (the full board) nothing new is fetched, so a row never seen stays white there.
 * A row's far form is also made while the row itself
 * is built, hidden under it, so it can take over the moment the row unloads.
 */
import { HOUSE_BOX, OFFICE_BOX, patchFacades } from '../materials/facade';
import * as THREE from 'three';
import { keepGreen } from '../landscape/dormancy';
import { FAR_CROWN_SHADES, farCrown, farCrownDay } from '../landscape/far-crown';
import { cellRandom } from '../vignette/geom';
import { breathe, frameOrTimeout, runBudgeted, runSync, sliceBudget } from '../core/slice';
import { drawFreewayMedians } from '../terrain/freeway-median';
import { groundMap } from '../terrain/ground-map';
import { groundMaterial } from '../terrain/model';
import type { TerrainQuality } from '../terrain/surface';
import type { TerrainCity } from '../terrain/transport-data';
import { bakeBytes } from '../terrain/ground-bake';
import { decodeEastFar, eastFarFile } from './east-far-data';
import { deckCorners, placeholderGroundAt } from './placeholder';
import { farParkway } from './east-far-parkway';
import type { onFarDeck } from '../terrain/i85-viaduct';
import { i85Rim } from './i85-rim';
import { appendWestDeck, westDeckRoad } from './i85-west';
import { pcmFarCovers, pcmFarForm, type PcmFar } from './ponce-city-market-far';
import { drawEastFarDecks, drawHandoffGuideway, drawHandoffTracks, farRailRuns, handoffPieces, paintFarRail } from './east-far-rail';
import { hulseyRow } from './hulsey-yard';
import type { Builder } from '../vignette/geom';
import type { RowRailRun } from '../model/types';
import type { PlaceholderAreaData } from './placeholder-data';
import { boulevardGround, boulevardPaint, boulevardRim, boulevardRimNavd } from './boulevard-underpass';
import { FREEDOM_RIM, freedomRimDelta } from '../terrain/freedom-parkway';

export const FAR = {
  /** Past this orbit nothing new is fetched; rows already loaded stay in colour. */
  orbitM: 5000,
  /** Ground texels per metre. */
  pxPerM: { low: .25, high: .5 } satisfies Record<TerrainQuality, number>,
};

export type FarView = {
  orbitM: number;
  /** East rows on screen, nearest first. */
  visible: string[];
  /** East rows built now. */
  built: string[];
  /** New far forms wait for a busy board except the visible S11 opening. */
  busy: boolean;
  /** The first colour frame has been drawn. */
  colour?: boolean;
};

/**
 * The rows to hold a far form for, in the order to load them: those on screen and not built, then the
 * built ones (hidden, ready to take over), then every row already held. A loaded row is never given up,
 * beside R16 on Low too: all twelve are a few MB of geometry, and without them the east strip is white
 * while R16 is up (the low-east-far perf entry holds that case).
 */
export function farRows(view: FarView, held: ReadonlySet<string>, c = FAR): string[] {
  const near = view.orbitM <= c.orbitM;
  const onScreen = near ? view.visible.filter(id => !view.built.includes(id)) : [];
  return [...new Set([...onScreen, ...(near ? view.built : []), ...held])];
}

const box = new THREE.Box3(), frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();

/** The rows any part of which the camera can see within `maxM`, nearest first. */
export function rowsOnScreen(camera: THREE.Camera, groundY: number,
  rows: readonly { id: string; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }[], maxM: number) {
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return rows.map(({ id, bounds: b }) => {
    box.min.set(b.minX, groundY - 40, b.minZ);
    box.max.set(b.maxX, groundY + 80, b.maxZ);
    return { id, m: frustum.intersectsBox(box) ? box.distanceToPoint(camera.position) : Infinity };
  }).filter(r => r.m <= maxM).sort((a, b) => a.m - b.m).map(r => r.id);
}

const SKIRT = new THREE.Color('#b59676');
const DECK = new THREE.Color('#3c455a'), DECK_SIDE = new THREE.Color('#bdb6a8');
const bytes = (c: THREE.Color) => [c.r, c.g, c.b].map(v => Math.round(v * 255));
const nearBoulevard = (x: number, step: number) => step === 40 && x >= boulevardRim.start && x + step <= boulevardRim.end;

/** Whether the far cell from x0 meets the Freedom Parkway seam: S7's south edge, S8's north. */
const freedomCell = (area: PlaceholderAreaData['area'], side: 'north' | 'south', x0: number) =>
  area.id === (side === 'south' ? 'east-s7' : 'east-s8') && area.bounds[side === 'south' ? 'maxZ' : 'minZ'] === FREEDOM_RIM.z
  && x0 >= FREEDOM_RIM.start && x0 + area.ground.step <= FREEDOM_RIM.end;

/** The far ground's height, the Freedom Parkway rim included (farGround's cells there). */
export function farGroundAt(data: Pick<FarData, 'area' | 'ground' | 'join'>, x: number, z: number) {
  const { area, ground } = data, b = area.bounds, { cols, rows, step } = area.ground;
  const c = Math.floor((x - b.minX) / step), x0 = b.minX + c * step;
  // In the triangle that touches x=1800 interpolate along the fan from
  // the opposite corner, using the same diagonal as farGround.
  const west = area.id==='r16';
  const edge = west ? b.maxX : b.minX;
  const u = (west ? edge-x : x-edge)/step;
  if (u>=0 && u<1) {
    const r = Math.floor((z-b.minZ)/step), z0 = b.minZ+r*step;
    const rim = i85Rim(area.id,edge,z0,step);
    if (rim && r>=0 && r<rows-1) {
      const t = (z-z0-(west ? 0 : step*u))/(1-u);
      for (let i=1;i<rim.length;i++) {
        const [a,h] = rim[i-1], [d,k] = rim[i];
        if (t<a || t>d) continue;
        const y = h+(k-h)*(t-a)/(d-a);
        const pivot = west ? r*cols+cols-2 : (r+1)*cols+1;
        return (y*(1-u)+ground[pivot]*u)/10;
      }
      // The opposite triangle also shares one corrected endpoint.
      const v = (z-z0)/step;
      const k = west ? r*cols+cols-2 : r*cols+1;
      return (ground[k]*(west ? 1-v : u-v) + ground[k+cols]*(west ? v+u-1 : v)
        + rim[west ? rim.length-1 : 0][1]*(1-u))/10;
    }
  }
  if (area.brookwood && x >= 640 && x < 800 && z > b.maxZ-step && z <= b.maxZ) {
    // The south triangle fans out from NW. Project the query back to its 5 m edge.
    const v = (z-b.maxZ+step)/step;
    if (x-x0 <= v*step) {
      const t = (x0-640+(x-x0)/v)/5, k = Math.min(31,Math.floor(t));
      const rim = area.brookwood[k] + (t-k)*(area.brookwood[k+1]-area.brookwood[k]);
      return ((1-v)*ground[(rows-2)*cols+c] + v*rim)/10;
    }
  }
  for (const [side, r] of [['north', 0], ['south', rows - 2]] as const) {
    const z0 = b.minZ + r * step, z1 = Math.min(z0 + step, b.maxZ);
    if (z < z0 || z > z1 || !freedomCell(area, side, x0)) continue;
    const p = r * cols + c, size = step / FREEDOM_RIM.step, k = Math.min(size - 1, Math.floor((x - x0) / FREEDOM_RIM.step));
    // One of the cell's 5 m strips, as farGround splits it: north-west to south-east.
    const corner = (i: number, south: 0 | 1) => {
      const q = p + south * cols, delta = (south === 1) === (side === 'south') ? freedomRimDelta(x0 + i * FREEDOM_RIM.step, x0, step) : 0;
      return (ground[q] + i / size * (ground[q + 1] - ground[q])) / 10 + delta;
    };
    const u = (x - x0) / FREEDOM_RIM.step - k, v = (z - z0) / (z1 - z0);
    const nw = corner(k, 0), ne = corner(k + 1, 0), sw = corner(k, 1), se = corner(k + 1, 1);
    return v >= u ? nw + v * (sw - nw) + u * (se - sw) : nw + u * (ne - nw) + v * (se - ne);
  }
  return placeholderGroundAt(data, x, z);
}

type FarData = PlaceholderAreaData & { join?: Float32Array; thinWest?: boolean; westZero?: number };

/** The white's ground grid with texture coordinates over the row. */
export function farGround({ area, ground, join }: FarGrid, zero = 323.8): THREE.BufferGeometry {
  const { cols, rows, step } = area.ground, b = area.bounds;
  const pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, x = Math.min(b.minX + c * step, b.maxX), z = Math.min(b.minZ + r * step, b.maxZ);
    const y = join && !r ? join[(x - b.minX) / 5] : ground[i] / 10;
    pos.set([x, y, z], i * 3);
    uv.set([(x - b.minX) / (b.maxX - b.minX), 1 - (z - b.minZ) / (b.maxZ - b.minZ)], i * 2);
  }
  const index: number[] = [];
  const southRim = area.id === 'east-s9' && b.maxZ === boulevardRim.z;
  const northRim = area.id === 'east-s10' && b.minZ === boulevardRim.z;
  const extra: number[] = [], extraUV: number[] = [];
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const p = r * cols + c;
    const x0 = b.minX + c * step;
    const west = area.id==='r16', z0 = b.minZ+r*step;
    const edge = west ? b.maxX : b.minX;
    const rim = c===(west ? cols-2 : 0) && i85Rim(area.id,edge,z0,step);
    if (rim) {
      const pivot = west ? p : p+cols+1, first = west ? p+1 : p;
      if (west) index.push(p,p+cols,p+cols+1);
      else index.push(p,p+cols+1,p+1);
      let prev = first;
      for (const [dz,y] of rim) {
        const next = dz===0 ? first : dz===step ? first+cols : (pos.length+extra.length)/3;
        if (dz===0 || dz===step) pos[3*next+1] = y/10;
        else {
          extra.push(edge,y/10,z0+dz);
          extraUV.push(west ? 1 : 0,1-(z0+dz-b.minZ)/(b.maxZ-b.minZ));
        }
        if (dz) index.push(pivot,west ? next : prev,west ? prev : next);
        prev = next;
      }
      continue;
    }
    if (area.brookwood && r === rows-2 && x0 >= 640 && x0 < 800) {
      let prev = p + cols;
      for (let x=x0+5; x<x0+step; x+=5) {
        const next = (pos.length + extra.length)/3;
        extra.push(x, area.brookwood[(x-640)/5]/10, b.maxZ);
        extraUV.push((x-b.minX)/(b.maxX-b.minX), 0);
        index.push(p, prev, next);
        prev = next;
      }
      index.push(p, prev, p+cols+1, p, p+cols+1, p+1);
      continue;
    }
    if (join && r === 0) {
      // Keep the diagonal and the southern triangle. Fan the northern
      // triangle from its south-east corner to each 5 m cover segment.
      index.push(p, p + cols, p + cols + 1);
      let prev = p;
      for (let x = x0 + 5; x < Math.min(x0 + step, b.maxX); x += 5) {
        const next = (pos.length + extra.length) / 3;
        extra.push(x, join[(x - b.minX) / 5], b.minZ);
        extraUV.push((x - b.minX) / (b.maxX - b.minX), 1);
        index.push(prev, p + cols + 1, next);
        prev = next;
      }
      index.push(prev, p + cols + 1, p + 1);
      continue;
    }
    if (((southRim && r === rows - 2) || (northRim && r === 0)) && nearBoulevard(x0, step)) {
      const size = step / boulevardRim.step, stride = size + 1, base = pos.length / 3 + extra.length / 3;
      // Taper the detailed rim into the existing far cell. Its other three
      // sides share the neighbouring coarse triangles' straight edges.
      for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) {
        const u = i / size, v = j / size;
        const x = x0 + i * boulevardRim.step, z = b.minZ + r * step + j * boulevardRim.step;
        const a = ground[p] + u * (ground[p + 1] - ground[p]);
        const btm = ground[p + cols] + u * (ground[p + cols + 1] - ground[p + cols]);
        const coarse = (a + v * (btm - a)) / 10 + zero;
        const floor = boulevardGround(x, z, coarse);
        const coarseRim = (southRim ? btm : a) / 10 + zero;
        const rimDelta = boulevardRimNavd(x) - boulevardGround(x, boulevardRim.z, coarseRim);
        const weight = southRim ? v : 1 - v;
        extra.push(x, coarse + weight * (floor - coarse + rimDelta) - zero, z);
        extraUV.push((x - b.minX) / (b.maxX - b.minX), 1 - (z - b.minZ) / (b.maxZ - b.minZ));
        if (i < size && j < size) {
          const k = base + j * stride + i;
          index.push(k, k + stride, k + stride + 1, k, k + stride + 1, k + 1);
        }
      }
      continue;
    }
    const freedomSouth = r === rows - 2 && freedomCell(area, 'south', x0);
    if (freedomSouth || (r === 0 && freedomCell(area, 'north', x0))) {
      const size = step / FREEDOM_RIM.step, base = pos.length / 3 + extra.length / 3;
      const z0 = b.minZ + r * step, z1 = Math.min(z0 + step, b.maxZ);
      for (let j = 0; j <= 1; j++) for (let i = 0; i <= size; i++) {
        const u = i / size, x = x0 + i * FREEDOM_RIM.step, z = j ? z1 : z0;
        const q = p + j * cols;
        const delta = (j === 1) === freedomSouth ? freedomRimDelta(x, x0, step) : 0;
        extra.push(x, (ground[q] + u * (ground[q + 1] - ground[q])) / 10 + delta, z);
        extraUV.push((x - b.minX) / (b.maxX - b.minX), 1 - (z - b.minZ) / (b.maxZ - b.minZ));
      }
      for (let i = 0; i < size; i++) {
        const k = base + i, down = size + 1;
        index.push(k, k + down, k + down + 1, k, k + down + 1, k + 1);
      }
      continue;
    }
    // Split p00 to p11, as the white's cells are (placeholder.ts groundAt).
    index.push(p, p + cols, p + cols + 1, p, p + cols + 1, p + 1);
  }
  const geometry = new THREE.BufferGeometry();
  const extend = (data: Float32Array, more: number[]) => {
    if (!more.length) return data;
    const combined = new Float32Array(data.length + more.length);
    combined.set(data); combined.set(more, data.length);
    return combined;
  };
  geometry.setAttribute('position', new THREE.BufferAttribute(extend(pos, extra), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(extend(uv, extraUV), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Vertex-coloured triangles; `quad` takes the track and deck builders' points through `place`. */
export function farBuffers() {
  const pos: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = [];
  const vertex = (x: number, y: number, z: number, nx: number, ny: number, nz: number, rgb: ArrayLike<number>) => {
    pos.push(x, y, z); normal.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127)); color.push(rgb[0], rgb[1], rgb[2]);
    return pos.length / 3 - 1;
  };
  const finish = new Map<THREE.ColorRepresentation, number[]>();
  const quads = (place: (x: number, y: number, z: number) => [number, number, number]): Pick<Builder, 'quad'> => ({ quad(a, b, c, d, colour) {
    let rgb = finish.get(colour);
    if (!rgb) { rgb = bytes(new THREE.Color(colour)); finish.set(colour, rgb); }
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const length = Math.hypot(nx, ny, nz);
    if (!length) return;
    const p = pos.length / 3;
    for (const [x, y, z] of (c === d ? [a, b, c] : [a, b, c, d])) vertex(...place(x, y, z), nx / length, ny / length, nz / length, rgb);
    index.push(p, p + 1, p + 2);
    if (c !== d) index.push(p, p + 2, p + 3);
  } });
  const geometry = (Positions: Int16ArrayConstructor | Float32ArrayConstructor) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Positions.from(pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(normal), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(color), 3, true));
    g.setIndex(index);
    return g;
  };
  return { pos, index, vertex, quads, geometry };
}

/** A landmark mass (the file's last `landmarks`) whose centre `skip` claims: a far form of its own stands there. */
export function claimed({ area, ringN, xz }: Pick<PlaceholderAreaData, 'area' | 'ringN' | 'xz'>, skip: (x: number, z: number) => boolean) {
  const out = new Set<number>();
  let at = 0;
  for (let i = 0; i < ringN.length; i++) {
    const n = ringN[i];
    let x = 0, z = 0;
    for (let k = at; k < at + n; k++) { x += xz[k * 2] / n; z += xz[k * 2 + 1] / n; }
    at += n;
    if (i >= area.buildings - (area.landmarks ?? 0) && skip(area.ox + x / 10, area.oz + z / 10)) out.add(i);
  }
  return out;
}

/** The masses in their colours, the row's skirt and the white's decks. Decimetres from the area's origin, like the white. */
export function farMasses(data: FarData, colors: Uint8Array, rail?: { city: TerrainCity; runs: RowRailRun[]; zero: number },
  omit?: ReadonlySet<number>): THREE.BufferGeometry {
  const { area, ground, ringN, y, xz, roof, deckN, deckWD, deckP } = data;
  const { pos, index, vertex, quads, geometry } = farBuffers();
  const wall = (ax: number, az: number, bx: number, bz: number, a0: number, b0: number, a1: number, b1: number, rgb: ArrayLike<number>) => {
    const length = Math.hypot(bx - ax, bz - az);
    if (!length) return;
    const nx = -(bz - az) / length, nz = (bx - ax) / length;
    const p = vertex(ax, a0, az, nx, 0, nz, rgb);
    vertex(bx, b0, bz, nx, 0, nz, rgb); vertex(bx, b1, bz, nx, 0, nz, rgb); vertex(ax, a1, az, nx, 0, nz, rgb);
    index.push(p, p + 1, p + 2, p, p + 2, p + 3);
  };
  let at = 0, tri = 0;
  for (let i = 0; i < ringN.length; i++) {
    const n = ringN[i], y0 = y[i * 2], y1 = y[i * 2 + 1];
    const sides = colors.subarray(i * 6, i * 6 + 3), top = colors.subarray(i * 6 + 3, i * 6 + 6);
    if (omit?.has(i)) { at += n; tri += (n - 2) * 3; continue; }
    for (let k = 0; k < n; k++) {
      const a = (at + k) * 2, b = (at + (k + 1) % n) * 2;
      wall(xz[a], xz[a + 1], xz[b], xz[b + 1], y0, y0, y1, y1, sides);
    }
    const first = pos.length / 3;
    for (let k = 0; k < n; k++) vertex(xz[(at + k) * 2], y1, xz[(at + k) * 2 + 1], 0, 1, 0, top);
    for (let k = 0; k < (n - 2) * 3; k++) index.push(first + roof[tri++]);
    at += n;
  }
  const buildingEnd = pos.length / 3;
  // The white's bridge decks: a road-coloured top and two fascias per segment.
  const deckTop = bytes(DECK), deckSide = bytes(DECK_SIDE);
  const { bounds } = area, edgesDm = [bounds.minZ, bounds.maxZ].map(v => Math.round((v - area.oz) * 10));
  for (let i = 0, pt = 0; i < (deckN?.length ?? 0); pt += deckN![i], i++) {
    const n = deckN![i];
    if (n < 2) continue;
    const P = (j: number) => [deckP![(pt + j) * 3], deckP![(pt + j) * 3 + 2], deckP![(pt + j) * 3 + 1]]; // x, top y, z
    const corners = deckCorners(n, P, deckWD![i * 2] / 2, deckWD![i * 2 + 1], edgesDm);
    for (let j = 0; j + 1 < n; j++) {
      const a = corners[j], c = corners[j + 1];
      const p = vertex(a.lt[0], a.lt[1], a.lt[2], 0, 1, 0, deckTop);
      for (const q of [c.lt, c.rt, a.rt]) vertex(q[0], q[1], q[2], 0, 1, 0, deckTop);
      index.push(p, p + 1, p + 2, p, p + 2, p + 3);
      wall(a.lt[0], a.lt[2], c.lt[0], c.lt[2], a.lb[1], c.lb[1], a.lt[1], c.lt[1], deckSide);
      wall(c.rt[0], c.rt[2], a.rt[0], a.rt[2], c.rb[1], a.rb[1], c.rt[1], a.rt[1], deckSide);
    }
  }
  if (rail) {
    drawEastFarDecks(quads((x, y, z) => [Math.round((x - area.ox) * 10), Math.round(y * 10), Math.round((z - area.oz) * 10)]),
      rail.city, data, rail.runs, rail.zero);
  }
  const skirt = bytes(SKIRT);
  const { cols, rows, step } = area.ground, b = area.bounds, bottom = Math.round(area.bottomY * 10);
  const dx = (c: number) => Math.round((Math.min(b.minX + c * step, b.maxX) - area.ox) * 10);
  const dz = (r: number) => Math.round((Math.min(b.minZ + r * step, b.maxZ) - area.oz) * 10);
  const edge = (c0: number, r0: number, c1: number, r1: number) => {
    const rim = c0===c1 && i85Rim(area.id,b.minX+c0*step,b.minZ+Math.min(r0,r1)*step,step);
    // Keep the old straight panel under the entire folded edge.
    const top = rim ? Math.min(...rim.map(p=>p[1])) : undefined;
    wall(dx(c0), dz(r0), dx(c1), dz(r1), bottom, bottom, top ?? ground[r0 * cols + c0], top ?? ground[r1 * cols + c1], skirt);
  };
  // The skirt along the Freedom Parkway rim follows it, or it stands across the ramp.
  const rimEdge = (c: number, r: number, forward: boolean) => {
    const x0 = b.minX + c * step, size = step / FREEDOM_RIM.step, p = r * cols + c;
    const top = (i: number) => Math.round(ground[p] + i / size * (ground[p + 1] - ground[p]) + 10 * freedomRimDelta(x0 + i * FREEDOM_RIM.step, x0, step));
    const at = (i: number) => Math.round((x0 + i * FREEDOM_RIM.step - area.ox) * 10);
    for (let i = 0; i < size; i++) {
      const [m, n] = forward ? [i, i + 1] : [size - i, size - i - 1];
      wall(at(m), dz(r), at(n), dz(r), bottom, bottom, top(m), top(n), skirt);
    }
  };
  if (area.brookwood) {
    // Zip 98 top segments to 14 along the straight plinth. This saves the
    // 28 triangles spent on the ground. Keep the north panels together
    // immediately before the side walls so a late rim can still drop them.
    const z = dz(rows-1);
    const point = (x:number, h:number) => vertex((x-area.ox)*10, h, z, 0, 0, -1, skirt);
    const anchors = [-1000,-800,-680,-440,-80,240,440,560,640,720,760,880,1080,1400,1800];
    let i = 0, base = point(b.minX,bottom), top = point(b.minX,ground[(rows-1)*cols]);
    for (let x=b.minX; x<b.maxX;) {
      const next = x + (x>=640 && x<800 ? 5 : step);
      if (i+1 < anchors.length && x+next > anchors[i]+anchors[i+1]) {
        const right = point(anchors[++i],bottom);
        index.push(right,base,top);
        base = right;
      }
      const h = next>=640 && next<=800 ? area.brookwood[(next-640)/5] :
        ground[(rows-1)*cols+(next-b.minX)/step];
      const end = point(next,h);
      index.push(top,end,base);
      top = end;
      x = next;
    }
  }
  for (let c = 0; c + 1 < cols; c++) {
    const x = b.minX + c * step;
    const bore = nearBoulevard(x, step);
    if (freedomCell(area, 'north', x)) rimEdge(c, 0, true);
    else if (!(area.id === 'east-s10' && b.minZ === boulevardRim.z && bore)) edge(c, 0, c + 1, 0);
    if (area.brookwood) continue;
    if (freedomCell(area, 'south', x)) rimEdge(c, rows - 1, false);
    else if (!(area.id === 'east-s9' && b.maxZ === boulevardRim.z && bore)) edge(c + 1, rows - 1, c, rows - 1);
  }
  for (let r = 0; r + 1 < rows; r++) { edge(0, r + 1, 0, r); edge(cols - 1, r, cols - 1, r + 1); }
  if (data.westZero !== undefined) {
    // Keep the deck behind the skirt so fitRim preserves it. Use floating
    // decimetres for centimetre accuracy without widening the row index.
    const end = { vertices: pos.length / 3, indices: index.length };
    appendWestDeck({pos,index,vertex}, area.ox, area.oz, data.westZero, data.thinWest);
    const west = geometry(Float32Array);
    west.userData.buildingEnd = buildingEnd;
    west.userData.skirt = end;
    return west;
  }
  const result = geometry(Int16Array);
  result.userData.buildingEnd = buildingEnd;
  // farRow appends other meshes after the skirt, so fitRim cannot take the tail for it.
  result.userData.skirt = { vertices: result.getAttribute('position').count, indices: result.index!.count };
  return result;
}

/**
 * What the far map paints. The ground painter leaves bridges to their decks, and most east rows'
 * white has none, so here a bridge's road is painted on the ground and stays connected from above.
 * I-85 past x 1800 has its own far deck, so it is not painted under it.
 */
export const farRoads = (city: TerrainCity, deck?: typeof onFarDeck): TerrainCity => {
  const { minX, minZ, maxZ } = city.bounds;
  const roads = minX === 1800 && (minZ === boulevardRim.z || maxZ === boulevardRim.z) ?
    boulevardPaint(city.roads) : city.roads;
  if (city.bounds.maxX === 1800 && minZ === -6500)
    return { ...city, roads: roads.filter(r => !westDeckRoad(r)).map(r => r.bridge ? { ...r, bridge:false } : r) };
  return { ...city, roads: roads.filter(r => !deck?.(city.bounds, r)).map(r => r.bridge ? { ...r, bridge: false } : r) };
};

/** A far file and a map of different row layouts would stretch the map over the row. */
export function sameRow(a: TerrainCity['bounds'], b: TerrainCity['bounds']) {
  return (['minX', 'maxX', 'minZ', 'maxZ'] as const).every(k => Math.abs(a[k] - b[k]) < .5);
}

type CrownCity = TerrainCity & { trees?: number[][]; treeLowCount?: number };
// Round shared edges in strip coordinates, never the individual row lengths.
// At Low the S6/S7 edge is at 1142.5. It belongs to exactly one clip even
// when rows arrive out of order or a season changes while one is loading.
export function farPixels(b: Rect, strip: Rect, px: number) {
  const x = Math.round((b.minX - strip.minX) * px), y = Math.round((b.minZ - strip.minZ) * px);
  const width = Math.round((b.maxX - strip.minX) * px) - x;
  const height = Math.round((b.maxZ - strip.minZ) * px) - y;
  return { x, y, width, height };
}

type Paint = {
  pixels: ReturnType<typeof farPixels>;
  bounds: TerrainCity['bounds']; crowns: Float32Array; rail: RowRailRun[];
  base: Promise<Blob | null>; day: number;
};

// One compressed road base per held row, never another texture or a retained context.json.
// 12 rows maximum. The current largest has 1,388 dominant trees and 275 rail points at most.
function saveBase(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>(resolve => {
    try { canvas.toBlob(blob => resolve(blob && blob.size <= 512 * 1024 ? blob : null)); }
    catch { resolve(null); }
  });
}

function paintCrowns(ctx: CanvasRenderingContext2D, row: string, paint: Paint, day: number) {
  const { crowns, bounds, rail } = paint;
  // As on the live map, each shade owns one path. One nonzero fill for
  // the entire bare canopy keeps overlaps as transparent as a single tree.
  const groups = new Map<string, { style: ReturnType<typeof farCrown>; indices: number[] }>();
  for (let slot = 0; slot < FAR_CROWN_SHADES; slot++) {
    for (let i = slot * 3; i < crowns.length; i += 3 * FAR_CROWN_SHADES) {
      const style = farCrown(cellRandom(crowns[i], crowns[i + 1]), day, i / 3);
      let group = groups.get(style.colour);
      if (!group) groups.set(style.colour, group = { style, indices: [] });
      group.indices.push(i);
    }
  }
  const alpha = ctx.globalAlpha;
  for (const { style, indices } of [...groups.values()].sort((a, b) => a.style.opacity - b.style.opacity)) {
    ctx.beginPath();
    for (const i of indices) {
      const x = crowns[i], z = crowns[i + 1], radius = crowns[i + 2] / 10;
      ctx.moveTo(x + radius, z);
      ctx.arc(x, z, radius, 0, Math.PI * 2);
    }
    ctx.fillStyle = style.colour;
    ctx.globalAlpha = style.opacity;
    ctx.fill();
    if (style.managed) keepGreen(ctx);
  }
  ctx.globalAlpha = alpha;
  paintFarRail(ctx, row, rail, bounds);
  paint.day = day;
}

function rowTransform(ctx: CanvasRenderingContext2D, b: Rect, width: number, height: number, x = 0, y = 0) {
  const sx = width / (b.maxX - b.minX), sz = height / (b.maxZ - b.minZ);
  ctx.setTransform(sx, 0, 0, sz, x - b.minX * sx, y - b.minZ * sz);
}

function repaintRow(ctx: CanvasRenderingContext2D, row: string, paint: Paint, bitmap: ImageBitmap, day: number) {
  const { x, y, width, height } = paint.pixels;
  ctx.save();
  try {
    // R16 still has its initial world transform. Clip and copy in texels on both maps.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(bitmap, x, y);
    ctx.globalCompositeOperation = 'source-over';
    rowTransform(ctx, paint.bounds, width, height, x, y);
    paintCrowns(ctx, row, paint, day);
  } finally { ctx.restore(); }
}

/** Snapshot before painting. The first frame never waits for PNG encoding. */
function farMap(city: CrownCity, quality: TerrainQuality, row: string, rail: readonly RowRailRun[], day: number,
  pixels = farPixels(city.bounds, city.bounds, FAR.pxPerM[quality]), deck?: typeof onFarDeck) {
  const texture = groundMap(farRoads(city, deck), quality, undefined, pixels);
  const canvas = texture.image as HTMLCanvasElement, ctx = canvas.getContext('2d')!, b = city.bounds;
  rowTransform(ctx, b, canvas.width, canvas.height);
  const trees = city.trees ?? [], count = Math.min(trees.length, city.treeLowCount ?? trees.length);
  const crowns = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [x, z, , radius] = trees[i];
    // Store radii as decimetres so every mapped tenth survives the Float32 round trip.
    crowns[i * 3] = x; crowns[i * 3 + 1] = z; crowns[i * 3 + 2] = radius * 10;
  }
  const ground = rail.filter(run => run.kind === 'ground');
  const retain = count > 0 && count <= 2048 && ground.reduce((n, run) => n + run.pts.length, 0) <= 512;
  const paint = { pixels, bounds: b, crowns, rail: ground, day, base: retain ? saveBase(canvas) : Promise.resolve(null) };
  paintCrowns(ctx, row, paint, day);
  return { texture, paint: retain ? paint : undefined };
}

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
/** One row's geometry, kept to merge: ground in world metres with strip coordinates, masses in world metres. */
export type FarRow = {
  land: THREE.BufferGeometry; masses: THREE.BufferGeometry;
  /** Track drawn only while `next`, the row it meets, is built. */
  handoff?: { next: string; geometry: THREE.BufferGeometry };
  /** The night meshes of a landmark with a far form of its own (Ponce City Market, S6). */
  glows?: PcmFar['glows'];
};

type FarGrid = Pick<FarData, 'area' | 'ground' | 'join'>;
// On the joined R16 backing coarse facets cut through the
// running rail. Limit only their four high corners, leaving every rim
// sample and the detailed row alone. Heights are decimetres in scene space.
export function seatNorthBacking(data: FarGrid) {
  const { area, ground, join } = data;
  if (!join || area.id !== 'r16' || area.ground.cols !== 71 || area.ground.step !== 40) return;
  for (const [column,row,limit] of [[53,12,-546],[56,9,-562],[56,10,-528],[58,6,-571]]) {
    const i = row * area.ground.cols + column;
    ground[i] = Math.min(ground[i], limit);
  }
}

function rowLand(data: FarGrid, strip: Rect, zero?: number) {
  if (__CITY_STRIP__) seatNorthBacking(data);
  const land = farGround(data, zero), pos = land.getAttribute('position'), uv = land.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - strip.minX) / (strip.maxX - strip.minX), 1 - (pos.getZ(i) - strip.minZ) / (strip.maxZ - strip.minZ));
  return land;
}

/** Fit either a fresh or an already drawn R16/S1 in place, once. These two
 * rows have ordinary perimeter panels and no separate landmark meshes. */
function fitRim(g: THREE.BufferGeometry, { area, ground }: FarGrid, join: Float32Array) {
  const p = g.attributes.position, normal = g.attributes.normal;
  const { minX, minZ } = area.bounds, { cols, rows, step } = area.ground;
  // As in farWindows, each footprint has wall quads followed by roof
  // vertices. Keep the storey datum if the fan exposes a wall base.
  const bases = new Map<number,number>();
  for (let i = 0; i < g.userData.buildingEnd;) {
    const start = i;
    let left = Infinity, right = -Infinity, north = Infinity;
    while (i < g.userData.buildingEnd && normal.getY(i) === 0) {
      const x = p.getX(i) - minX;
      left = Math.min(left,x);
      right = Math.max(right,x);
      north = Math.min(north,p.getZ(i));
      i += 4;
    }
    if (north <= minZ + step) {
      const y = p.getY(start);
      let foot = y;
      for (let c = Math.max(0,Math.floor(left/step)); c <= Math.floor(right/step) && c < cols-1; c++) {
        foot = Math.min(foot,ground[cols+c]/10,ground[cols+c+1]/10);
        for (let j = c*step/5; j <= (c+1)*step/5 && j < join.length; j++) foot = Math.min(foot,join[j]);
      }
      if (Math.fround(foot) < y) for (let k=start; k<i; k+=4) {
        bases.set(k,y);
        p.setY(k,foot);
        p.setY(k+1,foot);
      }
    }
    while (i < g.userData.buildingEnd && normal.getY(i) !== 0) i++;
  }
  if (bases.size) g.userData.windowBases = bases;
  // A late strip rim replaces the terrain below the last I-85 portals.
  if (g.userData.portalFeet) {
    const floor = { area, ground, join };
    for (const i of g.userData.portalFeet) {
      const y = farGroundAt(floor, p.getX(i), p.getZ(i));
      if (y !== null) p.setY(i, y);
    }
  }
  // The skirt ends with alternating west/east panels. Match their
  // north tops, then drop the north panels. With the Brookwood fan these
  // sit together after the south skirt. Older packets alternate N/S.
  const { vertices, indices } = g.userData.skirt;
  const side = vertices - 8*(rows-1);
  p.setY(side+2,join[0]);
  p.setY(side+7,join[join.length-1]);
  const ix = g.index!.array;
  const end = indices - 12*(rows-1);
  let to = end - (area.brookwood ? 6 : 12)*(cols-1);
  for (let from=area.brookwood ? end : to+6; from<end; from+=12) {
    ix.copyWithin(to,from,from+6);
    to += 6;
  }
  ix.copyWithin(to,end);
  g.setIndex(new THREE.BufferAttribute(ix.subarray(0,to+ix.length-end),1));
  g.boundingBox = g.boundingSphere = null;
}

/** Upgrade the exterior once, without fetching, repainting or retaining
 * the city's context. Release uploaded buffers before changing the index. */
export function installFarRim(row: FarRow, grid: FarGrid, join: Float32Array, strip: Rect, zero?: number) {
  row.land.dispose();
  row.land = rowLand({ ...grid,join },strip,zero);
  row.masses.dispose();
  fitRim(row.masses,grid,join);
}

/** A row's geometry in the strip's shared frame. */
export function farRow(data: FarData, colors: Uint8Array, strip: Rect, zero?: number,
  rail?: NonNullable<Parameters<typeof farMasses>[2]> & { high?: boolean }, bridge?: THREE.BufferGeometry | null,
  buildings?: Parameters<typeof pcmFarForm>[0]): FarRow {
  const land = rowLand(data,strip,zero);
  // Ponce City Market's own far form, in place of its baked boxes; never both.
  let pcm = buildings ? pcmFarForm(buildings, (x, z) => farGroundAt(data, x, z) ?? 0, farBuffers) : null;
  const omit = pcm ? claimed(data, pcm.covers) : undefined;
  if (pcm && !omit!.size) {
    console.warn('City: Ponce City Market has no baked masses to replace');
    for (const g of [pcm.body, ...pcm.glows.map(x => x.geometry)]) g.dispose();
    pcm = null;
  }
  if (data.area.id === 'r16') data = { ...data, westZero: zero ?? 323.8 };
  let masses = farMasses(data, colors, rail, pcm ? omit : undefined);
  const { buildingEnd, skirt } = masses.userData;
  const local = masses.getAttribute('position'), { ox, oz } = data.area;
  const world = local.array instanceof Float32Array ? local.array : new Float32Array(local.count * 3);
  for (let i = 0; i < local.count; i++) world.set([ox + local.getX(i) / 10, local.getY(i) / 10, oz + local.getZ(i) / 10], i * 3);
  masses.setAttribute('position', new THREE.BufferAttribute(world, 3));
  if (bridge) {
    masses = mergeRows([masses, bridge]);
    if (bridge.userData.portalFeet)
      masses.userData.portalFeet = bridge.userData.portalFeet.map((i: number) => local.count + i);
  }
  if (data.area.id === 'east-s11') {
    // At Cherokee the built divider meets this coarse ground. Use the same
    // world sections, seated on the far triangles, in the existing mass draw.
    const wall = farBuffers(), faces = wall.quads((x, y, z) => [x, y, z]);
    drawFreewayMedians({ minX: 1800, maxX: 2300, minZ: 1150, maxZ: 1190 },
      (x, z) => farGroundAt(data, x, z), () => null,
      { ...faces, tri: (a, b, c, color) => faces.quad(a, b, c, c, color) });
    masses = mergeRows([masses, wall.geometry(Float32Array)]);
  }
  if (pcm) masses = mergeRows([masses, pcm.body]);
  Object.assign(masses.userData, { buildingEnd, skirt });
  if (data.join) fitRim(masses,data,data.join);
  const glows = pcm?.glows;
  const row = rail && hulseyRow(rail.city), join = row && handoffPieces(row, rail.runs);
  if (!join) return { land, masses, glows };
  // World metres in floats: the rails are narrower than the masses' decimetre steps.
  const track = farBuffers();
  const inWorld = track.quads((x, y, z) => [x, y, z]);
  drawHandoffTracks(inWorld, row, join.pieces, data, !!rail.high);
  drawHandoffGuideway(inWorld, row, rail.zero, data, !!rail.high);
  return { land, masses, glows, handoff: { next: join.next, geometry: track.geometry(Float32Array) } };
}

/** Rows as one geometry, so any number of them is one draw. */
export function mergeRows(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  const count = parts.reduce((n, g) => n + g.getAttribute('position').count, 0);
  for (const [name, first] of Object.entries(parts[0]?.attributes ?? {})) {
    const { itemSize, normalized } = first as THREE.BufferAttribute;
    const array = new ((first as THREE.BufferAttribute).array.constructor as new (n: number) => Float32Array)(count * itemSize);
    let at = 0;
    for (const g of parts) { const a = (g.getAttribute(name) as THREE.BufferAttribute).array; array.set(a as Float32Array, at); at += a.length; }
    merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
  }
  const index = new Uint32Array(parts.reduce((n, g) => n + g.index!.count, 0));
  let at = 0, base = 0;
  for (const g of parts) {
    for (let i = 0; i < g.index!.count; i++) index[at++] = base + g.index!.getX(i);
    base += g.getAttribute('position').count;
  }
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  return merged;
}

/** Only the final draw carries attributes. Each baked ring emits wall quads then roof vertices.
 * R54 stores colours and heights but no use, so low buildings get the quieter house pattern. */
export function farWindows(draw: THREE.BufferGeometry, parts: readonly THREE.BufferGeometry[]) {
  const pos = draw.getAttribute('position'), normal = draw.getAttribute('normal');
  const styles = new Int8Array(pos.count).fill(-1), bases = new Int16Array(pos.count).fill(1);
  let start = 0;
  for (const part of parts) {
    const end = start + (part.userData.buildingEnd ?? 0);
    for (let i = start; i < end;) {
      if (normal.getY(i) !== 0) { i++; continue; }
      const y = part.userData.windowBases?.get(i-start) ?? pos.getY(i), height = pos.getY(i + 2) - y;
      if (height >= 3) {
        styles.fill(height < 10 ? HOUSE_BOX : OFFICE_BOX, i, i + 4);
        bases.fill(Math.round(y), i, i + 4);
      }
      i += 4;
    }
    start += part.getAttribute('position').count;
  }
  draw.setAttribute('aStyle', new THREE.BufferAttribute(styles, 1));
  draw.setAttribute('aBase', new THREE.BufferAttribute(bases, 1));
}

// Keep the copied grid and shared rim only. Holding the decoded packet
// would also pin its masses, windows and colours for the life of the row.
function streetFloor(grid: FarGrid) {
  return { groundAt: (x:number,z:number) => farGroundAt(grid,x,z) };
}

type Held = FarRow & { paint?: Paint; pendingRim?: FarGrid; streetGrid?: ReturnType<typeof streetFloor>; railGround?: Pick<PlaceholderAreaData, 'area' | 'ground'>; shown: boolean; joined?: boolean; lamps?: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>; peak: number }[] };

declare const __CITY_STRIP__: boolean;
export function createEastFar(o: {
  bridge?: import('./tiles/bridge').Bridge;
  dataRoot: string; quality: TerrainQuality; sceneZeroM: number; signal?: AbortSignal;
  /** The box around every east row: the one map they are all painted on. */
  strip: Rect;
  view: () => FarView | null;
  /** Whether City has the row built. */
  mounted: (row: string) => boolean;
  /** Show or hide the row's white. */
  white: (row: string, on: boolean) => void;
}, loadViaduct = () => import('../terrain/i85-viaduct')) {
  const group = new THREE.Group();
  group.name = 'east far form';
  const held = new Map<string, Held>();
  const failed = new Set<string>();
  // Keep successful data downloads while retrying missing inputs.
  type Inputs = {
    controller: AbortController; retries: number; due: number;
    far?: Promise<ReturnType<typeof decodeEastFar>>; city?: Promise<TerrainCity>;
  };
  const inputs = new Map<string, Inputs>();
  const delays = [1000, 4000, 10000];
  class Transient extends Error {}
  function forget(row: string) {
    inputs.get(row)?.controller.abort();
    inputs.delete(row);
    failed.delete(row);
  }
  let wanted: string[] = [], loading: string | undefined, next = 0, disposed = false, dirty = false;
  const night = { value: 0 };
  let wet = 1;
  /** The strip's map and its two meshes, made with the first row. */
  let strip: ReturnType<typeof makeStrip> | undefined;

  // R16 lies west of the strip. Keep its own map and two meshes so the strip's
  // canvas needn't cover the empty rectangle south of R16.
  let r16: ReturnType<typeof meshes> | undefined;
  let preparing: Promise<void> | undefined;
  let retrying: Promise<void> | undefined;

  let day = farCrownDay(180), refreshing = false;
  // One decode at a time. A pick during a decode supersedes it, including rows
  // already visited. Newly loaded rows read day after their last build yield.
  async function refresh() {
    refreshing = true;
    const changed = new Set<THREE.CanvasTexture>();
    try {
      for (;;) {
        const target = day;
        for (const [row, entry] of held) {
          const paint = entry.paint;
          if (!paint || paint.day === target) continue;
          await breathe();
          if (disposed || o.signal?.aborted) return;
          if (target !== day) break;
          const base = await paint.base;
          if (!base) continue;
          let bitmap: ImageBitmap;
          try { bitmap = await createImageBitmap(base); }
          catch { continue; } // A refused decode leaves the old map intact.
          try {
            if (disposed || o.signal?.aborted) return;
            if (target !== day) break;
            if (held.get(row) !== entry) continue;
            const texture = row === 'r16' ? r16?.texture : strip?.texture;
            if (!texture) continue;
            const ctx = (texture.image as HTMLCanvasElement).getContext('2d');
            if (!ctx) continue;
            repaintRow(ctx, row, paint, bitmap, target);
            changed.add(texture);
          } finally { bitmap.close(); }
        }
        if (day === target) break;
      }
    } finally {
      refreshing = false;
      if (!disposed) for (const texture of changed) texture.needsUpdate = true;
    }
  }

  function makeStrip() {
    const canvas = document.createElement('canvas'), px = FAR.pxPerM[o.quality];
    const { width, height } = farPixels(o.strip, o.strip, px);
    Object.assign(canvas, { width, height });
    // The ground map's own base, so a coarse mip never bleeds black in from a row not painted yet.
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#b5bd97';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const texture = new THREE.CanvasTexture(canvas);
    return { canvas, ...meshes(texture) };
  }
  function meshes(texture: THREE.CanvasTexture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const land = new THREE.Mesh(new THREE.BufferGeometry(), groundMaterial(texture, { value: 0 }, o.sceneZeroM));
    land.material.color.setScalar(wet);
    land.receiveShadow = true;
    const masses = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    masses.material.color.setScalar(wet);
    patchFacades(masses.material, night, { darkBacks: true });
    // Match the four-plane City program without clipping retained rows to mounted neighbours.
    masses.material.clippingPlanes = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(
      ([x, z]) => new THREE.Plane(new THREE.Vector3(x, 0, z), 50000));
    // Not the board: taps and the camera's ground go on reading the white and the built rows.
    land.raycast = masses.raycast = () => {};
    land.visible = masses.visible = false;
    group.add(land, masses);
    return { texture, land, masses };
  }
  function dropLamps(entry: Held) {
    for (const { mesh } of entry.lamps ?? []) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
  }
  function dropStrip() {
    for (const part of [strip, r16]) {
      if (!part) continue;
      part.texture.dispose();
      for (const mesh of [part.land, part.masses]) { mesh.removeFromParent(); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
    }
    strip = r16 = undefined;
  }
  /** Whether the row beside this far one stands built. */
  const meets = ({ handoff }: Held) => !!handoff && o.mounted(handoff.next) && !held.get(handoff.next)?.shown;
  /** Rebuild the two meshes from the rows that show. */
  function rebuild() {
    dirty = false;
    if (!strip) return;
    const west = held.get('r16');
    const shown = [...held.values()].filter(r => r.shown && r !== west);
    for (const r of shown) r.joined = meets(r);
    const masses = shown.flatMap(r => r.joined ? [r.masses, r.handoff!.geometry] : [r.masses]);
    for (const [mesh, parts] of [[strip.land, shown.map(r => r.land)], [strip.masses, masses]] as const) {
      mesh.geometry.dispose();
      mesh.geometry = mergeRows(parts);
      if (mesh === strip.masses && parts.length) farWindows(mesh.geometry, parts);
      mesh.visible = parts.length > 0;
    }
  }

  // Before publication the north wall is still exterior. Keep only a
  // copy of the small height grid, never the whole decoded far packet.
  function awaitRim(row: string, data: FarData) {
    if (__CITY_STRIP__ && o.bridge && data.join && o.bridge.streets.midtown?.bounds) {
      held.get(row)!.streetGrid = streetFloor({area:data.area,ground:data.ground.slice(),join:data.join});
    }
    if (__CITY_STRIP__ && o.bridge && !data.join && (row === 'r16' || row === 'east-s1')) {
      held.get(row)!.pendingRim = { area:data.area, ground:data.ground.slice() };
      // Publication may have overtaken an asynchronous load.
      if (o.bridge.rim) installRim();
    }
  }
  function installRim() {
    for (const entry of held.values()) {
      const grid = entry.pendingRim;
      const join = grid && o.bridge?.rim?.(grid.area);
      if (!grid || !join) continue;
      const west = grid.area.id === 'r16';
      installFarRim(entry,grid,join,west ? grid.area.bounds : o.strip,o.sceneZeroM);
      if (o.bridge?.streets.midtown?.bounds) entry.streetGrid = streetFloor({...grid,join});
      entry.pendingRim = undefined;
      if (west && r16) r16.land.geometry = entry.land;
      else if (entry.shown) dirty = true;
    }
    if (dirty) rebuild();
  }

  async function load(row: string) {
    const state = inputs.get(row)!;
    const signals = [state.controller.signal, ...(o.signal ? [o.signal] : [])];
    // Leave ordinary east downloads alone. A background retry can have
    // a crossing queued behind it, so bound that wait like an R16 load.
    if (row === 'r16' || state.retries || (__CITY_STRIP__ && o.bridge && row === 'east-s1')) signals.push(AbortSignal.timeout(5000));
    const signal = AbortSignal.any(signals);
    const get = async <T>(file: string, read: (response: Response) => Promise<T>) => {
      try {
        const response = await fetch(`${o.dataRoot}/${file}`, { signal });
        if (response.status === 429 || response.status >= 500) throw new Transient(`${file} (${response.status})`);
        if (!response.ok) throw Error(`${file} (${response.status})`);
        // fetch resolves at headers. A connection can still break mid-body.
        return await read(response);
      } catch (error) {
        if (error instanceof TypeError || (error instanceof DOMException && error.name === 'TimeoutError'))
          throw new Transient(String(error));
        throw error;
      }
    };
    state.far ??= get(eastFarFile(row), bakeBytes).then(decodeEastFar)
      .catch(error => { if (error instanceof Transient) state.far = undefined; throw error; });
    state.city ??= get(`scene/square-board/${row}/context.json`, r => r.json() as Promise<TerrainCity>)
      .catch(error => { if (error instanceof Transient) state.city = undefined; throw error; });
    const [far, city, viaduct] = await Promise.all([
      row === 'east-s1' && ((__CITY_STRIP__ && o.bridge) || (wanted.includes('r16') && !o.mounted('r16')))
        ? Promise.all([state.far, ensureWest()]).then(([far]) => far)
        : state.far,
      state.city,
      row === 'east-s1' ? loadViaduct().catch(error => {
        // Browsers can cache a failed module URL. On the last attempt draw the row without the deck.
        if (state.retries < delays.length) throw new Transient(String(error));
        return undefined;
      }) : undefined,
    ]);
    if (disposed || o.signal?.aborted || !wanted.includes(row)) return;
    if (!sameRow(far.area.area.bounds, city.bounds)) throw Error(`${row}: its far file and context.json are from different row layouts`);
    const data: FarData = far.area;
    if (__CITY_STRIP__ && o.bridge) data.join = o.bridge.rim?.(data.area);
    if (row === 'r16') {
      // Keep the geometry directly, even while
      // hidden, so eviction only has to flip visibility.
      if (__CITY_STRIP__ && o.bridge && o.quality === 'low') data.thinWest = true;
      const form = farRow(data, far.colors, city.bounds, o.sceneZeroM);
      // Yield between triangulation and canvas painting on the streaming path.
      if (sliceBudget()) await frameOrTimeout();
      if (disposed || o.signal?.aborted) return;
      const { texture, paint } = farMap(city, o.quality, row, farRailRuns(city), day);
      r16 = meshes(texture);
      r16.land.geometry = form.land;
      farWindows(form.masses, [form.masses]);
      r16.masses.geometry = form.masses;
      held.set(row, { ...form, paint, shown: false });
      awaitRim(row,data);
      return;
    }
    // Spread over frames, as a row's own build is.
    const ground = (x: number, z: number) => farGroundAt(data, x, z);
    const parkway = farParkway(city, ground, o.sceneZeroM), budget = sliceBudget();
    const bridge = (budget ? await runBudgeted(parkway, { budgetMs: budget }) : runSync(parkway))
      ?? viaduct?.farI85(city, o.sceneZeroM, ground) ?? null;
    if (disposed || o.signal?.aborted || !wanted.includes(row)) { bridge?.dispose(); return; }
    strip ??= makeStrip();
    const rail = farRailRuns(city);
    const pixels = farPixels(city.bounds, o.strip, FAR.pxPerM[o.quality]);
    const { texture: map, paint } = farMap(city, o.quality, row, rail, day, pixels, viaduct?.onFarDeck);
    const ctx = strip.canvas.getContext('2d')!;
    // Clear first so the row's managed-turf alpha lands as painted.
    ctx.clearRect(pixels.x, pixels.y, pixels.width, pixels.height);
    ctx.drawImage(map.image as HTMLCanvasElement, pixels.x, pixels.y);
    strip.texture.needsUpdate = true;
    map.dispose();
    const form = farRow(data, far.colors, o.strip, o.sceneZeroM,
      rail.length ? { city, runs: rail, zero: o.sceneZeroM, high: o.quality === 'high' } : undefined, bridge,
      (city as TerrainCity & { buildings?: Parameters<typeof pcmFarForm>[0] }).buildings);
    const lamps = form.glows?.map(({ geometry, emissive, peak }) => {
      // The masses' material with a lamp colour: the same program, so night adds no shader.
      const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive, emissiveIntensity: night.value * peak }));
      mesh.material.color.setScalar(wet);
      mesh.raycast = () => {};
      mesh.visible = false;
      group.add(mesh);
      return { mesh, peak };
    });
    // Keep only the two small height grids. A view would pin the entire decoded file.
    const railGround = rail.length && hulseyRow(city)
      ? { area: far.area.area, ground: far.area.ground.slice() } : undefined;
    held.set(row, { ...form, paint, lamps, railGround, shown: false });
    awaitRim(row,data);
  }

  function request(row: string, now = performance.now()) {
    const state: Inputs = inputs.get(row) ?? { controller: new AbortController(), retries: 0, due: 0 };
    if (failed.delete(row)) state.retries++;
    inputs.set(row, state);
    const start = performance.now();
    return load(row).then(() => { inputs.delete(row); }).catch(error => {
      if (disposed || o.signal?.aborted || inputs.get(row) !== state) return;
      failed.add(row);
      if (error instanceof Transient && state.retries < delays.length) {
        state.due = now + (performance.now() - start) + delays[state.retries]!;
      } else {
        state.controller.abort();
        inputs.delete(row);
      }
      console.warn(`City: ${row} far form failed`, error);
    });
  }
  const show = (row: string, entry: Held, on: boolean) => {
    if (entry.shown === on) return;
    entry.shown = on;
    for (const { mesh } of entry.lamps ?? []) mesh.visible = on;
    if (row === 'r16' && r16) r16.land.visible = r16.masses.visible = on;
    else dirty = true;
    if (on) o.white(row, false);
  };
  // Near and far S1 start the same west preload alongside their own
  // inputs. Keep a mounted west row until its replacement can take over.
  // After one transient retry let S1 publish and leave later retries to tick.
  async function ensureWest() {
    while (!disposed && !o.signal?.aborted && !held.has('r16')) {
      if (preparing) { await preparing; continue; }
      const state = inputs.get('r16');
      if (failed.has('r16') && (!state || state.retries >= 1)) return;
      if (!wanted.includes('r16')) wanted.push('r16');
      preparing = request('r16').finally(() => { preparing = undefined; });
      await preparing;
    }
    const entry = held.get('r16');
    if (entry && !disposed && !o.mounted('r16')) show('r16', entry, true);
  }
  const drop = (row: string) => {
    // The white comes back only where the far form was what stood there.
    if (!o.mounted(row)) o.white(row, true);
    dropLamps(held.get(row)!);
    held.delete(row);
    dirty = true;
  };

  return {
    group,
    ensureWest,
    ...(__CITY_STRIP__ && o.bridge ? { installRim, unavailable(id: string) {
      const state = inputs.get(id);
      return failed.has(id) ? !state || state.retries >= 1 : (state?.retries ?? 0) >= 2;
    }} : {}),
    setSeason(value: number) {
      value = farCrownDay(value);
      if (day === value || disposed) return;
      day = value;
      if (!refreshing && held.size) void refresh();
    },
    /** City's darkness, for the far forms that have lamps. */
    setNight(value: number) {
      night.value = value;
      for (const entry of held.values()) for (const { mesh, peak } of entry.lamps ?? []) mesh.material.emissiveIntensity = value * peak;
    },
    setWet(factor: number) {
      const shade = 1 - .3 * factor;
      if (shade === wet) return;
      wet = shade;
      for (const part of [strip, r16]) {
        part?.land.material.color.setScalar(shade);
        part?.masses.material.color.setScalar(shade);
      }
      // Ponce’s night meshes also carry the daytime tower brick and roof.
      for (const entry of held.values()) for (const { mesh } of entry.lamps ?? []) mesh.material.color.setScalar(shade);
    },
    /** Per frame. */
    tick(now: number) {
      for (const [row, entry] of held) show(row, entry, !o.mounted(row));
      for (const entry of held.values()) if (entry.shown && !!entry.joined !== meets(entry)) dirty = true;
      if (dirty) rebuild();
      if (now < next || disposed || o.signal?.aborted) return;
      next = now + 250;
      const view = o.view();
      if (!view) return;
      wanted = farRows(view, new Set(held.keys()));
      if (__CITY_STRIP__ && o.bridge) {
        let east = 0;
        wanted = wanted.filter(id => id === 'r16' || ++east <= 4);
      }
      if (preparing && !wanted.includes('r16')) wanted.push('r16');
      for (const row of [...held.keys()]) if (!wanted.includes(row)) drop(row);
      if (!held.size) dropStrip();
      for (const row of failed) if (!wanted.includes(row)) forget(row);
      for (const [id, state] of inputs) {
        if (!wanted.includes(id)) { forget(id); continue; }
        if (!failed.has(id) || now < state.due || loading || preparing) continue;
        if (view.busy) continue;
        loading = id;
        retrying = request(id, now).finally(() => { loading = undefined; retrying = undefined; });
        if (id === 'r16') preparing = retrying.finally(() => { preparing = undefined; });
        return;
      }
      const row = wanted.find(id => !held.has(id) && !failed.has(id) && !(id === 'r16' && preparing));
      if (!row || loading || preparing) return;
      // A continuous chain of near builds otherwise holds visible I-20
      // behind Brookwood. Hidden standbys still wait their turn.
      const early = view.colour && row === 'east-s11' && !view.built.includes(row);
      const opening = __CITY_STRIP__ && o.bridge?.takeOpening(row);
      if (view.busy && !early && !opening) return;
      loading = row;
      // Waiting rows do not occupy the load slot.
      const pending = request(row, now).finally(() => { loading = undefined; });
      if (row === 'r16') preparing = pending.finally(() => { preparing = undefined; });
    },
    /** A quick crossing can beat the preload. Keep the built board until
     * the colour arrives or the request fails, then recheck permission. */
    prepareR16(resume: () => void) {
      if (__CITY_STRIP__ && o.bridge && !disposed && !held.has('r16')) {
        void ensureWest().then(() => { if (!disposed && !o.signal?.aborted) resume(); });
        return true;
      }
      if (disposed || held.has('r16') || failed.has('r16')) return false;
      if (!preparing) {
        wanted.push('r16');
        // Keep the built ground visible during an in-flight retry. Resume
        // on the first R16 outcome, never after its backoff.
        const start = () => { if (!disposed && !o.signal?.aborted) return request('r16'); };
        preparing = (retrying ? retrying.then(start) : request('r16')).finally(() => { preparing = undefined; });
      }
      void preparing.then(() => { if (!disposed && !o.signal?.aborted) resume(); });
      return true;
    },
    /** Stand in for a row about to unload. False without one: the caller shows the white. */
    cover(row: string) {
      const entry = held.get(row);
      if (!entry) return false;
      show(row, entry, true);
      if (dirty) rebuild();
      return true;
    },
    /** The unload was called off. */
    uncover(row: string) {
      const entry = held.get(row);
      if (entry) show(row, entry, false);
      if (dirty) rebuild();
    },
    /** Visible backing only. The subarray in join shares the bridge rim. */
    streetGrid(row: string) {
      const entry = held.get(row);
      return entry?.shown ? entry.streetGrid : undefined;
    },
    railGround(row: string, x: number, z: number) {
      const entry = held.get(row);
      return entry?.shown && entry.railGround ? placeholderGroundAt(entry.railGround, x, z) : null;
    },
    shows(row: string) { return !!held.get(row)?.shown; },
    get rows() { return [...held.keys()]; },
    dispose() {
      disposed = true;
      for (const id of inputs.keys()) forget(id);
      for (const entry of held.values()) dropLamps(entry);
      held.clear();
      dropStrip();
      group.removeFromParent();
    },
  };
}
export type EastFar = ReturnType<typeof createEastFar>;
