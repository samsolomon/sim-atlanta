/**
 * The Gulch deck as a built slab (docs/plans/gulch-deck-slab.md): flat levels standing over the
 * drawn ground, which stays as it is. The top is drawn with the board's own ground material and map,
 * so its lawns, paths and street paint come up with it; the edges are concrete. Footprint, heights
 * and lawns: city/fixtures/gulch-slab.json (pipeline/scripts/gulch_slab.py).
 *
 * Off in production. Increment 1: the slab, its paint, trees and small buildings. Cars, figures,
 * lamps and picking still read the ground (increment 2); ramps and portals are increment 3.
 */
import * as THREE from 'three';
import { Builder, pointInRing, segDist, type P2 } from '../vignette/geom';
import fixture from '../city/fixtures/gulch-slab.json';

/** The switch. Only a dev server turns it on (`&slab=on`); tests set it. */
export const slab = { on: false };

/** `street`: the raised street by the arena and its landing, with a lighter edge. */
type Level = { y: number; rings: P2[][]; street?: boolean };
const DATA = fixture as unknown as { gridSha256: string; slabs: Level[]; lawn: P2[][][] };

export const slabApplies = (manifest: { sha256: string }) => slab.on && manifest.sha256 === DATA.gridSha256;

const inside = (x: number, z: number, rings: P2[][]) => pointInRing(x, z, rings[0]) && !rings.slice(1).some(r => pointInRing(x, z, r));

/** The slab's top at a point (the highest terrace over it), or null off the slab. */
export function slabAt(x: number, z: number): number | null {
  let y: number | null = null;
  for (const level of DATA.slabs) if ((y === null || level.y > y) && inside(x, z, level.rings)) y = level.y;
  return y;
}

type Way = { cls: string; pts: P2[]; bridge?: boolean; tunnel?: boolean; kind?: string };

/** The stretches of a way that lie on the slab. */
function onTop(pts: readonly P2[]): P2[][] {
  const runs: P2[][] = [];
  let run: P2[] = [];
  const flush = () => { if (run.length > 1) runs.push(run); run = []; };
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const p: P2 = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
      if (slabAt(...p) === null) flush(); else run.push(p);
    }
  }
  flush();
  return runs;
}

/**
 * The board data as its ground map should paint it with the slab: paving over the footprint, the
 * lawns over that, and the bridge ways that run on the deck painted like the streets they are.
 * For the paint only: geometry, trees and traffic keep the data as it was.
 */
export function slabPaint<C extends { ground?: { kind: string; rings: P2[][] }[]; roads: Way[]; terrainTransport?: { roads: Way[] } }>(city: C): C {
  const cover = (kind: string, rings: P2[][]) => ({ kind, sub: null, name: null, rings });
  const decks = (city.terrainTransport?.roads ?? []).filter(r => r.kind === 'bridge').flatMap(r => onTop(r.pts).map(pts => ({ ...r, kind: 'ground', bridge: false, pts })));
  return { ...city,
    ground: [...(city.ground ?? []), ...DATA.slabs.map(l => cover('slab_paving', l.rings)), ...DATA.lawn.map(rings => cover('slab_lawn', rings))],
    terrainTransport: city.terrainTransport && { ...city.terrainTransport, roads: [...city.terrainTransport.roads, ...decks] } };
}

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/** The terraces' tops: flat, wound up, with the ground surface's own map coordinates. */
export function slabTop(bounds: Bounds): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], normal: number[] = [];
  for (const level of DATA.slabs) {
    const contour = level.rings.map(r => r.map(([x, z]) => new THREE.Vector2(x, z)));
    const pts = level.rings.flat();
    for (const t of THREE.ShapeUtils.triangulateShape(contour[0], contour.slice(1))) {
      let [p, q, r] = t.map(i => pts[i]);
      if ((q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) < 0) [q, r] = [r, q];
      for (const [x, z] of [p, q, r]) {
        pos.push(x, level.y, z);
        normal.push(0, 1, 0);
        uv.push((x - bounds.minX) / (bounds.maxX - bounds.minX), (bounds.maxZ - z) / (bounds.maxZ - bounds.minZ));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** A face taller than this stands on piers with open floors (the deck over the garages); shorter
 * ones, the steps between terraces, are solid. */
const OPEN_OVER_M = 5;
const FASCIA_M = 1.6, FLOOR_EVERY_M = 5, FLOOR_M = 0.35, PIER_EVERY_M = 14, PIER_M = 1.2, STEP_M = 3;
const FACE = '#b9b2a2', FLOOR = '#a49d8e', PIER = '#9a9384';
/** The deck's edges, and the street's: a thinner pale fascia on slim piers, no floors between. */
const DECK_EDGE = { fascia: FASCIA_M, floors: true, every: PIER_EVERY_M, pier: PIER_M, face: FACE, post: PIER };
const STREET_EDGE = { fascia: 0.9, floors: false, every: 18, pier: 0.8, face: '#d9d3c7', post: '#bdb6a7' };

/** The edges of every terrace, down to the terrace or the ground beyond. `rails` keeps piers off tracks. */
export function slabEdges(ground: (x: number, z: number) => number | null, rails: readonly Way[]): THREE.BufferGeometry {
  const b = new Builder();
  const nearTrack = (x: number, z: number) => rails.some(r => r.kind === 'ground' && r.pts.some((p, i) => i > 0 && segDist(x, z, r.pts[i - 1], p) < 4.5));
  const wall = (p: P2, q: P2, low: number, high: number, color: string) => {
    const f = [[p[0], low, p[1]], [q[0], low, q[1]], [q[0], high, q[1]], [p[0], high, p[1]]];
    b.quad(f[0], f[1], f[2], f[3], color);
    b.quad(f[0], f[3], f[2], f[1], color);
  };
  for (const level of DATA.slabs) for (const ring of level.rings) {
    const edge = level.street ? STREET_EDGE : DECK_EDGE;
    let along = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 0.1) continue;
      let nx = -(c[1] - a[1]) / len, nz = (c[0] - a[0]) / len;
      // Outward: away from this terrace.
      if (inside((a[0] + c[0]) / 2 + nx * 0.4, (a[1] + c[1]) / 2 + nz * 0.4, level.rings)) { nx = -nx; nz = -nz; }
      const n = Math.max(1, Math.ceil(len / STEP_M));
      for (let k = 0; k < n; k++) {
        const p: P2 = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n], q: P2 = [a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n];
        const mx = (p[0] + q[0]) / 2 + nx * 0.6, mz = (p[1] + q[1]) / 2 + nz * 0.6;
        const beside = slabAt(mx, mz), g = ground(mx, mz);
        const below = Math.max(beside ?? -Infinity, g ?? -Infinity);
        const from = along;
        along += len / n;
        if (!Number.isFinite(below) || level.y - below < 0.15) continue;
        if (beside !== null || level.y - below <= OPEN_OVER_M) { wall(p, q, below - 0.3, level.y, edge.face); continue; }
        wall(p, q, level.y - edge.fascia, level.y, edge.face);
        for (let y = level.y - FLOOR_EVERY_M; edge.floors && y > below + 2; y -= FLOOR_EVERY_M) wall(p, q, y - FLOOR_M, y, FLOOR);
        if (Math.floor(from / edge.every) !== Math.floor(along / edge.every) && !nearTrack(...p)) {
          const tx = (c[0] - a[0]) / len * edge.pier / 2, tz = (c[1] - a[1]) / len * edge.pier / 2;
          const corner = (s: number, d: number): P2 => [p[0] + tx * s - nx * d, p[1] + tz * s - nz * d];
          const w = edge.pier;
          const sides: [P2, P2][] = [[corner(-1, 0), corner(1, 0)], [corner(1, 0), corner(1, w)], [corner(1, w), corner(-1, w)], [corner(-1, w), corner(-1, 0)]];
          const foot = (ground(...p) ?? below) - 0.3;
          for (const [s, t] of sides) wall(s, t, foot, level.y - edge.fascia, edge.post);
        }
      }
    }
  }
  return b.geometry();
}
