/**
 * Node side of the white placeholder (city/placeholder.ts): mounts every area of the mosaic at
 * Low as City does, with fetch served from web/public/data (terrain/ground-bake.node.ts
 * stubPage), and reads each area's own far form: the far-board boxes of its generic buildings
 * and houses, plus a mass per landmark part (glass included) taken before batching. The masses
 * are then exactly where the coloured buildings land, seated on the area's drawn ground.
 * Not imported by the site.
 */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Color, ShapeUtils, Vector2, Vector3, type Mesh, type Object3D } from 'three';
import { brookwoodGrid } from './brookwood';
import { boxesFromObject, orientedRect, roofFromWall, tapLandmarks, type FarBox } from './far-board';
import { addSection, bounds, joins, midtownRows, neighbors, eastRows, southRows, type Area, type Board, type TrafficArea } from '../square-board/sections';
import { seamGate, whiteDecks, type WhiteDeck } from './placeholder-deck-bake';
import { midtownBaseNavd88M } from './square-mosaic';
import { GroundGrid } from '../terrain/grid';
import { capitolTunnelGround } from '../terrain/capitol-tunnel';
import { createDowntownTerrain } from '../terrain/model';
import { dataRoot } from '../terrain/ground-bake.node';
import { encodeEastFar } from './east-far-data';
import { encodePlaceholder, type PlaceholderAreaData } from './placeholder-data';

const bytes = (u: URL) => Uint8Array.from(readFileSync(u)).buffer;
/** Coarse ground step (m). The placeholder ground is a plain paper surface: 40 m keeps it about
 * 1.75k triangles per km² while staying within a metre or two of the drawn ground. */
export const GROUND_STEP = 40;
/** A road deck's drawn depth, pavement to soffit (m; terrain/transport.ts draws road bridges so). */
const DECK_DEPTH_M = 0.95;
/** Ring simplification tolerance (m) and the most vertices a ring keeps. */
const SIMPLIFY_M = 0.75, MAX_RING = 40;
/** Footprints in context.json at least this big (m²) must have a mass (coverage check). */
const COVER_M2 = 150;

type Ring = [number, number][];

function boxRing(b: FarBox): Ring {
  if (b.ring) { const r: Ring = []; for (let i = 0; i < b.ring.length; i += 2) r.push([b.ring[i], b.ring[i + 1]]); return r; }
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => [b.cx + su * b.hx * b.ux - sv * b.hz * b.uz, b.cz + su * b.hx * b.uz + sv * b.hz * b.ux]);
}

/** Douglas–Peucker on a closed ring. */
function simplify(ring: Ring, tol: number): Ring {
  if (ring.length <= 4) return ring;
  const keep = new Uint8Array(ring.length);
  const seg = (a: number, b: number) => {
    let worst = -1, far = tol;
    const [ax, az] = ring[a], [bx, bz] = ring[b % ring.length];
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((ring[i][0] - ax) * dz - (ring[i][1] - az) * dx) / l;
      if (d > far) { far = d; worst = i; }
    }
    if (worst >= 0) { keep[worst] = 1; seg(a, worst); seg(worst, b); }
  };
  // Split at the vertex farthest from the first, so the ring is two open chains.
  let split = 1, far = 0;
  for (let i = 1; i < ring.length; i++) { const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]); if (d > far) { far = d; split = i; } }
  keep[0] = keep[split] = 1;
  seg(0, split); seg(split, ring.length);
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 3 ? out : ring;
}

/**
 * At most MAX_RING vertices: simplify harder, and where that can't get there (the simplifier keeps
 * its input when a pass would leave fewer than three points), fall back to the convex hull, then
 * to the oriented rectangle. Always terminates.
 */
export function capRing(ring: Ring): Ring {
  for (let tol = SIMPLIFY_M * 2; ring.length > MAX_RING && tol < 64; tol *= 1.5) ring = simplify(ring, tol);
  if (ring.length <= MAX_RING) return ring;
  const r = orientedRect(ring.map(p => p[0]), ring.map(p => p[1]));
  if (r.hull.length / 2 <= MAX_RING && r.hull.length >= 6) {
    const hull: Ring = [];
    for (let i = 0; i < r.hull.length; i += 2) hull.push([r.hull[i], r.hull[i + 1]]);
    return hull;
  }
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => [r.cx + su * r.hx * r.ux - sv * r.hz * r.uz, r.cz + su * r.hx * r.uz + sv * r.hz * r.ux]);
}

const area2 = (r: Ring) => { let a = 0; for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length]; a += x0 * z1 - x1 * z0; } return a; };

function inRing(r: Ring, x: number, z: number) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** `paint`: wall then roof colour, linear bytes (the east rows' far form, east-far-data.ts). */
interface Mass { ring: Ring; y0: number; y1: number; paint: number[] }

interface Landmark { name: string; boxes: FarBox[]; paint?: number[] }

const bytesOf = (rgb: number[]) => rgb.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255));

/**
 * A landmark's wall and roof colour weighted by area, for the east far form. A far box's own colour
 * is a mean over vertices, so a few big roof triangles lose to many small trim ones (Ponce City
 * Market's grey roof read brick brown).
 */
export function areaPaint(root: Object3D): number[] | undefined {
  const wall = [0, 0, 0, 0], roof = [0, 0, 0, 0];
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    const m = o as Mesh;
    if (!m.isMesh || !m.visible || m.userData.noMass) return;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const p = m.geometry.getAttribute('position'), colors = m.geometry.getAttribute('color'), index = m.geometry.index;
    if (!p || mat.transparent) return;
    const tint = (mat as { color?: Color }).color;
    const cap = m.userData.farRoofColour === undefined ? undefined : new Color(m.userData.farRoofColour);
    if (!colors && !tint) return;
    for (let t = 0, count = index?.count ?? p.count; t + 2 < count; t += 3) {
      const [i, j, k] = [t, t + 1, t + 2].map(v => index ? index.getX(v) : v);
      a.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld);
      n.subVectors(b, a).cross(c.sub(a));
      const size = n.length();
      if (!size) continue;
      const up = n.y / size;
      // Undersides are never seen from the camera.
      if (up < -.7) continue;
      const into = up > .7 ? roof : wall, top = into === roof ? cap : undefined;
      into[0] += size * (top?.r ?? (colors?.getX(i) ?? 1) * (tint?.r ?? 1));
      into[1] += size * (top?.g ?? (colors?.getY(i) ?? 1) * (tint?.g ?? 1));
      into[2] += size * (top?.b ?? (colors?.getZ(i) ?? 1) * (tint?.b ?? 1));
      into[3] += size;
    }
  });
  const w = wall[3] ? wall : roof;
  if (!w[3]) return;
  const sides = { r: w[0] / w[3], g: w[1] / w[3], b: w[2] / w[3] };
  const top = roof[3] ? { r: roof[0] / roof[3], g: roof[1] / roof[3], b: roof[2] / roof[3] } : roofFromWall(sides);
  return bytesOf([sides.r, sides.g, sides.b, top.r, top.g, top.b]);
}

/**
 * The masses of one area: its far boxes and its landmark parts, simplified and seated. A part
 * standing clear of the ground (a skybridge, a canopy) is dropped, unless it rests on a part of
 * the same landmark already kept: a tower's upper bands start where the band below ends.
 * `truncated` names landmarks whose kept masses stop short of their own top.
 */
export function massesOf(area: Pick<Area, 'farBoxes' | 'terrainAt'>, landmarks: Landmark[]) {
  const out: Mass[] = [];
  let floating = 0;
  const truncated: string[] = [];
  const place = (b: FarBox, restsOn: Mass[] | null, own?: number[]) => {
    const roof = b.roof ?? roofFromWall(b), paint = own ?? bytesOf([b.r, b.g, b.b, roof.r, roof.g, roof.b]);
    let ring = boxRing(b);
    if (ring.length > 4) ring = simplify(ring, SIMPLIFY_M);
    ring = capRing(ring);
    if (Math.abs(area2(ring)) < 2) return null;
    // Seat on the drawn ground, as the far form does (terrain/model.ts grounded): down to the lowest
    // ground under it.
    let lo = Infinity, hi = -Infinity;
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    for (const [x, z] of [...ring, [cx, cz]]) {
      const y = area.terrainAt(x, z);
      if (y !== null) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    }
    if (hi > -Infinity && b.y0 - hi > 3) {
      if (b.carried) return { ring, y0: b.y0, y1: b.y1, paint };
      // Rests on a kept part: starts inside its height (or within 1.5 m of its top), over its footprint.
      if (restsOn?.some(k => k.y0 < b.y0 && k.y1 >= b.y0 - 1.5 && inRing(k.ring, cx, cz))) return { ring, y0: b.y0, y1: b.y1, paint };
      floating++;
      return null;
    }
    const y0 = Math.min(b.y0, lo);
    return b.y1 - y0 < 1 ? null : { ring, y0, y1: b.y1, paint };
  };
  for (const b of area.farBoxes) { const m = place(b, null); if (m) out.push(m); }
  const generic = out.length;
  for (const l of landmarks) {
    const kept: Mass[] = [];
    // Bottom up, so each band finds the one it rests on.
    for (const b of [...l.boxes].sort((a, c) => a.y0 - c.y0)) { const m = place(b, kept, l.paint); if (m) kept.push(m); }
    const top = Math.max(...l.boxes.map(b => b.y1)), keptTop = Math.max(...kept.map(m => m.y1));
    if (kept.length && keptTop < top - 1) truncated.push(`${l.name} (${(top - keptTop).toFixed(0)} m short)`);
    out.push(...kept);
  }
  return { masses: out, generic, floating, truncated };
}

/** Footprints of context.json without a mass over their centroid (names, for the report). */
function uncovered(id: Board, masses: Mass[]) {
  const path = id === 'king' ? 'scene/king-memorial/context.json' : id === 'auburn' ? 'scene/sweet-auburn/context.json' : `scene/square-board/${id}/context.json`;
  const context = JSON.parse(readFileSync(new URL(path, dataRoot), 'utf8')) as { buildings: { id: string; name?: string; rings: Ring[] }[] };
  const b = bounds[id];
  const missing: string[] = [];
  let checked = 0;
  for (const building of context.buildings) {
    const ring = building.rings?.[0];
    if (!ring || Math.abs(area2(ring)) / 2 < COVER_M2) continue;
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    if (cx < b.minX || cx > b.maxX || cz < b.minZ || cz > b.maxZ) continue;
    checked++;
    // Covered if a mass holds the centroid or any footprint vertex (L shapes, courtyards).
    const hit = masses.some(m => inRing(m.ring, cx, cz) || ring.some(([x, z]) => inRing(m.ring, x, z)));
    if (!hit) missing.push(building.name ?? building.id);
  }
  return { checked, missing };
}

/** A stable shuffle (mulberry32), so the dissolve order is the same on every build. */
function shuffle<T>(list: T[], seed: number) {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

/** The paper ground's scene height: the drawn ground, or the bare-earth grid where it has a hole
 * (a tunnel or cutting). `grid.sample` reads absolute NAVD88 metres, so scene zero comes off it. */
export function paperGroundY(area: Pick<Area, 'terrainAt' | 'grid'>, b: Area['bounds'], x: number, z: number) {
  // Just inside the edge, where the drawn ground is defined.
  const y = area.terrainAt(Math.min(Math.max(x, b.minX + 0.5), b.maxX - 0.5), Math.min(Math.max(z, b.minZ + 0.5), b.maxZ - 0.5));
  if (y !== null) return y;
  const h = area.grid.sample(x, z);
  return h === null ? 0 : h - area.grid.manifest.vertical.sceneZeroNavd88M;
}

/** `generic` masses (far boxes of generic buildings and houses) come first, then the landmark
 * parts, each shuffled on its own, so a draw range can stop before the landmarks: the white far
 * form of a loaded area (city/far-board.ts setWhiteFar) leaves landmarks in colour. */
function encodeArea(id: Board, area: Area, masses: Mass[], bottomY: number, generic = masses.length, decks: WhiteDeck[] = []): PlaceholderAreaData {
  const b = bounds[id];
  const ox = Math.round((b.minX + b.maxX) / 2), oz = Math.round((b.minZ + b.maxZ) / 2);
  const cols = Math.ceil((b.maxX - b.minX) / GROUND_STEP) + 1, rows = Math.ceil((b.maxZ - b.minZ) / GROUND_STEP) + 1;
  const ground = new Int16Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = Math.min(b.minX + c * GROUND_STEP, b.maxX), z = Math.min(b.minZ + r * GROUND_STEP, b.maxZ);
    ground[r * cols + c] = Math.round(paperGroundY(area, b, x, z) * 10);
  }
  const seed = id.split('').reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);
  masses = [...shuffle(masses.slice(0, generic), seed), ...shuffle(masses.slice(generic), seed ^ 0x5bd1e995)];
  const ringN = new Uint8Array(masses.length), y = new Int16Array(masses.length * 2);
  const xz: number[] = [], roof: number[] = [];
  const dm = (v: number) => { const q = Math.round(v * 10); if (q < -32768 || q > 32767) throw Error(`${id}: ${v} m is out of Int16 decimetres`); return q; };
  masses.forEach((m, i) => {
    // In stored decimetres first, so winding and triangles are judged on what the reader draws.
    let ring: Ring = m.ring.map(([x, z]) => [dm(x - ox), dm(z - oz)]);
    // Counter-clockwise seen from above (+y): area2 over (x, z) negative.
    if (area2(ring) > 0) ring = ring.reverse();
    ringN[i] = ring.length;
    y[i * 2] = dm(m.y0); y[i * 2 + 1] = dm(m.y1);
    for (const [x, z] of ring) xz.push(x, z);
    const tris = ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), []);
    // Pad or trim to ringN − 2 triangles, so the reader can index without a count.
    // Each triangle faces up (+y): three's front face is counter-clockwise seen from its normal,
    // so (b − a) × (c − a) must point up (as far-board.ts styledBoxSteps).
    const up = ([a, b, c]: number[]) => {
      const ex = ring[b][0] - ring[a][0], ez = ring[b][1] - ring[a][1], fx = ring[c][0] - ring[a][0], fz = ring[c][1] - ring[a][1];
      return ez * fx - ex * fz > 0 ? [a, b, c] : [a, c, b];
    };
    // Pad or trim to ringN − 2 triangles, so the reader can index without a count.
    for (let t = 0; t < ring.length - 2; t++) roof.push(...up(tris[t] ?? tris[0] ?? [0, 1, 2]));
  });
  const deckN: number[] = [], deckWD: number[] = [], deckP: number[] = [];
  for (const deck of decks) {
    const pts = deck.pts.map(([x, z, top]) => [dm(x - ox), dm(z - oz), dm(top)])
      // Points a decimetre apart in plan would make a segment with no direction.
      .filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
    if (pts.length < 2) continue;
    deckN.push(pts.length);
    deckWD.push(dm(deck.width), dm(DECK_DEPTH_M));
    deckP.push(...pts.flat());
  }
  return {
    area: { id, ox, oz, bounds: b, bottomY, ground: { step: GROUND_STEP, cols, rows }, buildings: masses.length, ringVerts: xz.length / 2, roofTris: roof.length / 3, landmarks: masses.length - generic,
      ...(deckN.length ? { decks: deckN.length, deckVerts: deckP.length / 3 } : {}) },
    ground, ringN, y, xz: Int16Array.from(xz), roof: Uint8Array.from(roof), paint: Uint8Array.from(masses.flatMap(m => m.paint)),
    ...(deckN.length ? { deckN: Uint8Array.from(deckN), deckWD: Int16Array.from(deckWD), deckP: Int16Array.from(deckP) } : {}),
  };
}

/** Mount the board (Low), read each area's masses and encode the file. */
export async function bakePlaceholder() {
  const tapped = new Map<Object3D, Landmark[]>();
  tapLandmarks((group, container) => {
    const list = tapped.get(container) ?? [];
    const boxes = boxesFromObject(group, container, 3, true);
    if (boxes.length) list.push({ name: group.name || 'landmark', boxes, paint: areaPaint(group) });
    tapped.set(container, list);
  });
  const quality = 'low' as const;
  const signal = new AbortController().signal;
  // As City reads downtown in the mosaic (city.ts): the Capitol tunnel's ground is cut into it.
  const manifest = JSON.parse(readFileSync(new URL('scene/downtown/ground.json', dataRoot), 'utf8'));
  const grid = new GroundGrid(manifest, capitolTunnelGround(manifest, bytes(new URL('scene/downtown/ground.i16', dataRoot))));
  const bottomY = midtownBaseNavd88M - grid.manifest.vertical.sceneZeroNavd88M;
  // Downtown is built at boot, before the placeholder could show, so it carries none (yet).
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality, join: joins('downtown'), bottomY });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  try {
    const { loadEast } = await import('./king-memorial-board');
    const { loadNorth } = await import('./sweet-auburn-board');
    // Each stand-in has its own bounds and can draw without an adjoining area.
    const king = await loadEast('/data', grid, quality, bottomY, signal, joins('king').slice(1), false);
    mounted.set('king', king as unknown as Area);
    const auburn = await loadNorth('/data', grid, king.grid, quality, bottomY, signal, joins('auburn').slice(2), false);
    mounted.set('auburn', auburn as unknown as Area);
    for (const id of ['north', 'south', ...midtownRows] as const)
      await addSection(id, mounted, quality, signal, { rowSeams: false, brookwood: async (m, b) => brookwoodGrid(m, b) });
    const lines: string[] = [];
    let total = 0;
    const encode = (id: Board, area: Area, decks?: WhiteDeck[]) => {
      const landmarks = tapped.get(area.scenery) ?? [];
      const { masses, generic, floating, truncated } = massesOf(area, landmarks);
      // A landmark cut short would read as a low block where a tower stands, and pop on mount.
      if (truncated.length) throw Error(`${id}: landmark masses stop short of their tops: ${truncated.join('; ')}`);
      const cover = uncovered(id, masses);
      const data = encodeArea(id, area, masses, bottomY, generic, decks);
      const b = bounds[id], km2 = (b.maxX - b.minX) * (b.maxZ - b.minZ) / 1e6;
      const raw = [data.ground, data.ringN, data.y, data.xz, data.roof, data.deckN, data.deckWD, data.deckP].reduce((s, a) => s + (a?.byteLength ?? 0), 0);
      const gz = gzipSync(encodePlaceholder([data]), { level: 9 }).length;
      total += km2;
      lines.push(`${id.padEnd(18)} ${km2.toFixed(2)} km²  ${String(masses.length).padStart(5)} masses (${landmarks.length} landmarks, ${landmarks.reduce((n, l) => n + l.boxes.length, 0)} parts, ${floating} floating dropped)  ` +
        `${data.area.ringVerts} ring verts  ${(raw / 1024).toFixed(0)} KiB raw  ${(gz / 1024).toFixed(0)} KiB gz (${(gz / 1024 / km2).toFixed(0)} KiB/km²)  ` +
        `cover ${cover.checked - cover.missing.length}/${cover.checked}${cover.missing.length ? ' missing: ' + cover.missing.slice(0, 8).join('; ') : ''}`);
      return data;
    };
    const areas: PlaceholderAreaData[] = [];
    for (const [id, area] of mounted) if (id !== 'downtown') areas.push(encode(id, area));
    const file = gzipSync(encodePlaceholder(areas), { level: 9 });
    lines.push(`board: ${areas.length} areas, ${total.toFixed(1)} km², ${(file.length / 1024).toFixed(0)} KiB gz (${(file.length / 1024 / total).toFixed(0)} KiB/km²)`);
    // The south rows, after the board's file is written, so mounting them can't change it.
    const south: PlaceholderAreaData[] = [];
    for (const id of southRows) {
      await addSection(id, mounted, quality, signal, { southRows: true });
      const row = mounted.get(id) as TrafficArea, parent = mounted.get(neighbors[id][0]) as TrafficArea;
      const runs = (a: TrafficArea) => a.connectorBoard.city.terrainTransport!.roads;
      // The row's decks go in only where they meet the decks already on the board north of it.
      const gate = seamGate({ runs: runs(row), deckAt: row.deckAt! }, { runs: runs(parent), deckAt: parent.deckAt! }, bounds[id].minZ);
      const decks = gate.failures.length ? [] : whiteDecks(runs(row), row.deckAt!, row.terrainAt);
      const data = encode(id, row, decks);
      south.push(data);
      lines.push(`${id}: seam ${gate.pairs} deck pairs, worst ${gate.worst.toFixed(3)} m; ${data.area.decks ?? 0} decks, ${data.area.deckVerts ?? 0} points` +
        (gate.failures.length ? `\n  NO DECKS, the seam gate failed: ${gate.failures.join('; ')}` : ''));
    }
    const southFile = gzipSync(encodePlaceholder(south), { level: 9 });
    lines.push(`south: ${south.length} rows, ${(southFile.length / 1024).toFixed(0)} KiB gz`);
    // The east rows, after both files, for the same reason.
    const east: PlaceholderAreaData[] = [];
    for (const id of eastRows) {
      await addSection(id, mounted, quality, signal, { eastRows: true, rowSeams: false });
      const row = mounted.get(id) as TrafficArea, runs = row.connectorBoard.city.terrainTransport!.roads;
      // There is no seam gate across x yet: a row with a bridge run ending on that seam gets no decks.
      const x = bounds[id].minX;
      const meeting = runs.filter(r => r.kind === 'bridge' && [r.pts[0], r.pts.at(-1)!].some(p => Math.abs(p[0] - x) < 0.5));
      const decks = meeting.length ? [] : whiteDecks(runs, row.deckAt!, row.terrainAt);
      const data = encode(id, row, decks);
      east.push(data);
      lines.push(`${id}: ${meeting.length} bridge runs end at x ${x}; ${data.area.decks ?? 0} decks, ${data.area.deckVerts ?? 0} points`);
    }
    const eastFile = gzipSync(encodePlaceholder(east), { level: 9 });
    // Only the coloured far packet needs Brookwood's supported boundary.
    // The white board was encoded above. Keep its 40 m grid unchanged.
    const west = areas.find(d => d.area.id === 'r16')!;
    const station = mounted.get('brookwood-station')!;
    const { cols, rows, step } = west.area.ground;
    const { minX, maxX, maxZ } = west.area.bounds;
    if (step !== 40 || minX !== -1000 || maxX !== 1800 || maxZ !== -5700)
      throw Error('Recheck the Brookwood skirt for the new R16 layout');
    const brookwood = Array.from({length:33}, (_,i) => {
      const y = station.grid.sample(640 + 5*i, -5700);
      if (y === null) throw Error('Missing Brookwood rim');
      return Math.round(10 * (y - station.grid.manifest.vertical.sceneZeroNavd88M));
    });
    const r16 = { ...west, area: { ...west.area, brookwood }, ground: west.ground.slice() };
    for (let x=640; x<=800; x+=step)
      r16.ground[(rows-1)*cols+(x-minX)/step] = brookwood[(x-640)/5];
    const eastFar = [...east, r16].map(data => ({ row: data.area.id, file: gzipSync(encodeEastFar(data, data.paint!), { level: 9 }) }));
    lines.push(`east far: ${eastFar.length} rows, ${(eastFar.reduce((s, r) => s + r.file.length, 0) / 1024).toFixed(0)} KiB gz`);
    // Past about 150 KB gz the coordinator decides before the file splits (east plan §2; msg 2026-12-06).
    lines.push(`east: ${east.length} rows, ${eastFile.length} bytes gz${eastFile.length > 150 * 1024 ? ' (OVER 150 KB: tell the coordinator before splitting)' : ''}`);
    return { file, areas, southFile, south, eastFile, east, eastFar, report: lines.join('\n') };
  } finally {
    tapLandmarks(null);
    for (const a of mounted.values()) a.dispose();
  }
}
