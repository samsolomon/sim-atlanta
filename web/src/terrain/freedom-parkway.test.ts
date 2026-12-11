import { readFileSync } from 'node:fs';
import { Color, Mesh, Raycaster, Vector3 } from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { farGround, farMasses } from '../city/east-far';
import type { PlaceholderAreaData } from '../city/placeholder-data';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { Line, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { FREEDOM_FORK, freedomOffset, freedomParkwayGround } from './freedom-parkway';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { deckWidthOf } from './piers';
import { createSurfaceTransport } from './transport';
import { roadWidth, type TerrainCity, type TransportRun } from './transport-data';

/** The steepest any Freedom Parkway deck may pitch over 2 m (the real road's is under 4%). */
const MAX_GRADE = .05;
const SEAM_Z = -1300;

const load = (row: 'east-s7' | 'east-s8') => {
  const directory = new URL(`../../../pipeline/prototypes/square-board/${row}/`, import.meta.url);
  const read = (name: string) => readFileSync(new URL(name, directory));
  const manifest = JSON.parse(read('ground.json').toString());
  // As square-board/sections.ts gridAt loads these rows.
  const grid = new GroundGrid(manifest, freedomParkwayGround(manifest, Uint8Array.from(read('ground.i16')).buffer));
  const context: TerrainCity = JSON.parse(read('context.json').toString());
  return { grid, city: auburnTransport(context) };
};
const inSite = ([x, z]: P2) => x > 2700 && x < 3060 && z > -1330 && z < -1040;

describe.each(['high', 'low'] as const)('the Freedom Parkway interchange on %s', quality => {
  const rows = (['east-s7', 'east-s8'] as const).map(row => {
    const { grid, city } = load(row);
    const surface = new GroundSurface(grid, quality);
    const ground = Object.assign((x: number, z: number) => surface.sampleScene(x, z), { footingTerrain: surface });
    const transport = createSurfaceTransport(city, grid, ground);
    // As a row mounts (square-board/sections.ts).
    surface.carve(transport.cutting);
    const decks = city.terrainTransport!.roads.filter(r => r.kind === 'bridge' && r.pts.some(inSite));
    return { row, city, surface, ground, transport, decks };
  });
  const [s7, s8] = rows;
  afterAll(() => rows.forEach(r => { r.transport.dispose(); r.surface.geometry.dispose(); }));

  it('holds one gentle, unbroken grade along every deck, clear of the ground', () => {
    for (const { row, ground, transport, decks } of rows) for (const run of decks) {
      const line = new Line(run.pts);
      let previous: { s: number; y: number } | undefined;
      for (let s = 0; s < line.length + 2; s += 2) {
        const at = Math.max(.02, Math.min(line.length - .02, s));
        const { x, z } = line.at(at);
        const y = transport.deckAt(x, z, run);
        const where = `${row} ${run.cls} from ${run.pts[0]} at ${at.toFixed(0)} m`;
        expect(y, 'tread ' + where).not.toBeNull();
        expect(ground(x, z)! - y!, 'ground through the tread, ' + where).toBeLessThan(.03);
        if (previous && at - previous.s > 1)
          expect(Math.abs(y! - previous.y) / (at - previous.s), 'grade ' + where).toBeLessThanOrEqual(MAX_GRADE);
        previous = { s: at, y: y! };
      }
    }
    // The northern bridge's S7 part; in S8 both carriageways (eastbound in two, at the fork), the exit and the trail.
    expect([s7.decks.length, s8.decks.length]).toEqual([1, 5]);
  });

  it('lets no ground through the pavement, edge to edge', () => {
    for (const { row, ground, transport, decks } of rows) for (const run of decks) {
      const line = new Line(run.pts);
      for (let s = .2; s < line.length; s += 1) {
        const p = line.at(s);
        for (let off = -12; off <= 12; off += .5) {
          const x = p.x + off * p.nx, z = p.z + off * p.nz;
          const y = transport.deckAt(x, z, run);
          // Level with the ground is a landing; above it would show.
          if (y !== null) expect(ground(x, z)! - y, `${row} ${run.cls} at ${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(.01);
        }
      }
    }
  });

  it('lays overlapping carriageways level with each other', () => {
    const { transport, decks } = s8;
    const roads = decks.filter(r => r.cls !== 'cycleway');
    let shared = 0;
    for (const run of roads) {
      const line = new Line(run.pts);
      for (let s = .2; s < line.length; s += 1) {
        const p = line.at(s);
        for (let off = -12; off <= 12; off += .5) {
          const x = p.x + off * p.nx, z = p.z + off * p.nz;
          // At the seam itself the eastbound deck eases onto S7's painted road (8 cm).
          if (z < SEAM_Z + .5) continue;
          const mine = transport.deckAt(x, z, run);
          if (mine === null) continue;
          for (const other of roads) {
            const theirs = other === run ? null : transport.deckAt(x, z, other);
            if (theirs === null || Math.abs(theirs - mine) > 1) continue;
            shared++;
            // Westbound lies 4 cm under, so the two treads do not flicker.
            expect(Math.abs(theirs - mine), `step at ${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(.055);
          }
        }
      }
    }
    expect(shared).toBeGreaterThan(500);
  });

  it('keeps the exit from rising through the trail beside it', () => {
    const { transport, decks } = s8;
    const trail = decks.find(r => r.cls === 'cycleway')!;
    const line = new Line(trail.pts);
    let shared = 0;
    for (let s = .2; s < line.length; s += .5) {
      const p = line.at(s);
      for (let off = -4; off <= 4; off += .25) {
        const x = p.x + off * p.nx, z = p.z + off * p.nz;
        const y = transport.deckAt(x, z, trail);
        if (y === null) continue;
        for (const run of decks) {
          const under = run === trail ? null : transport.deckAt(x, z, run);
          if (under === null || under - y > 1) continue;
          shared++;
          expect(under - y, `${run.cls} through the trail at ${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(.005);
        }
      }
    }
    expect(shared).toBeGreaterThan(100);
  });

  it('keeps its lane lines on top of the pavement', () => {
    const yellow = new Color(PAL.lineYellow);
    for (const { row, transport, decks } of rows) {
      const { position, color } = (transport.group.getObjectByName('Decks and embedded rails') as Mesh).geometry.attributes;
      let painted = 0;
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(color.getX(i) - yellow.r) > .004 || Math.abs(color.getY(i) - yellow.g) > .004 ||
            Math.abs(color.getZ(i) - yellow.b) > .004) continue;
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        if (!inSite([x, z])) continue;
        const treads = decks.filter(r => r.cls !== 'cycleway').map(r => transport.deckAt(x, z, r)).filter(h => h !== null);
        if (!treads.length) continue;
        painted++;
        // Where two carriageways share pavement at the fork, the lower deck's line is meant to be
        // hidden by the upper's tread; every line stands over the tread it belongs to.
        expect(y - Math.min(...treads), `${row}: line under its tread at ${x.toFixed(1)},${z.toFixed(1)}`).toBeGreaterThan(.005);
      }
      expect(painted, row).toBeGreaterThan(4);
    }
  });

  it('hands every deck end over to the painted road across its whole width', () => {
    // The drawn ground of whichever row holds the point: an end beside the seam hands over to both.
    const earth = (x: number, z: number) => (z < SEAM_Z ? s7 : s8).ground(x, z)!;
    const nodes = rows.flatMap(r => r.decks.flatMap(run => [run.pts[0], run.pts.at(-1)!])).map(String);
    const off: string[] = [];
    let toes = 0;
    for (const { row, transport, decks } of rows) for (const run of decks) {
      const line = new Line(run.pts), half = deckWidthOf(run) / 2 - .05;
      for (const end of ['start', 'end'] as const) {
        const node = end === 'start' ? run.pts[0] : run.pts.at(-1)!;
        const where = `${row} ${run.cls} ${end} ${node}`;
        if (run.rampToe !== end && run.rampToe !== 'both') {
          // Any other end is a joint between two decks, never a handover.
          expect(nodes.filter(n => n === String(node)).length, where).toBeGreaterThan(1);
          continue;
        }
        toes++;
        const p = line.at(end === 'start' ? .05 : line.length - .05), out = end === 'start' ? -1 : 1;
        const middle = transport.deckAt(p.x, p.z, run)!;
        const surface = (x: number, z: number) => run.deckSurface!(x, z)!;
        let worst = 0, at = '';
        for (let i = 0; i <= 28; i++) {
          const o = -half + 2 * half * i / 28, x = p.x + o * p.nx, z = p.z + o * p.nz;
          // A skewed end beside the seam reaches past this row's tread: carry the surface across.
          const tread = transport.deckAt(x, z, run) ?? middle + surface(x, z) - surface(p.x, p.z);
          for (const past of [0, 1, 3, 5]) {
            const px = x + out * past * p.dx, pz = z + out * past * p.dz;
            // The road's own grade carried on past the end.
            const road = tread + surface(px, pz) - surface(x, z);
            // Just over what is drawn: 14 cm at a road's end, 20 at the trail's north landing,
            // 31 where S7's ground settles a few metres past the eastbound seam toe.
            const limit = past > 1 ? .35 : run.cls === 'cycleway' ? .22 : .15;
            const excess = Math.abs(road - earth(px, pz)) - limit;
            if (excess > worst) { worst = excess; at = `${o.toFixed(1)} m across, ${past} m past: ${(road - earth(px, pz)).toFixed(2)} m`; }
          }
        }
        if (worst > 0) off.push(`${where}: ${at}`);
      }
    }
    expect(off).toEqual([]);
    expect(toes).toBe(7);
  });

  it('carries the road paint across every handover', () => {
    // What a row's ground map paints (terrain/ground-map.ts): its ground ways and the toes' stubs.
    const painted = (x: number, z: number) => {
      const { city } = z < SEAM_Z ? s7 : s8;
      return [...city.roads.filter(r => !r.bridge && !r.tunnel), ...city.groundStubs ?? []].some(way => {
        const half = roadWidth(way) / 2;
        return way.pts.some((b, i) => {
          if (!i) return false;
          const a = way.pts[i - 1], dx = b[0] - a[0], dz = b[1] - a[1];
          const t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz);
          const joined = i < way.pts.length - 1 && Math.hypot(x - b[0], z - b[1]) <= half;
          return joined || (t >= 0 && t <= 1 && Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) <= half);
        });
      });
    };
    const decked = (x: number, z: number) => rows.some(r => r.decks.some(run => r.transport.deckAt(x, z, run) !== null));
    const bare: string[] = [];
    for (const { row, decks } of rows) for (const run of decks) {
      const line = new Line(run.pts), half = deckWidthOf(run) / 2 - .3;
      for (const end of ['start', 'end'] as const) {
        if (run.rampToe !== end && run.rampToe !== 'both') continue;
        const p = line.at(end === 'start' ? 0 : line.length), out = end === 'start' ? -1 : 1;
        const holes: number[][] = [];
        for (let o = -half; o <= half; o += half / 7) for (const past of [-4, -3, -2, -1, -.2, .2, 1, 3]) {
          const x = p.x + o * p.nx + out * past * p.dx, z = p.z + o * p.nz + out * past * p.dz;
          // From 1 m under the toe outward the ground is painted; further back the deck may cover it.
          if (!painted(x, z) && (past >= -1 || !decked(x, z))) holes.push([+o.toFixed(1), past]);
        }
        if (holes.length) bare.push(`${row} ${run.cls} ${end}: ${holes.length} bare, e.g. ${holes[0]} (across, past)`);
      }
    }
    expect(bare).toEqual([]);
  });

  it('walls in the retained stretch north of the bridge down to the ground', () => {
    const { ground, transport, decks } = s7;
    const run = decks.find(r => r.retains)!;
    const mesh = transport.group.getObjectByName('Decks and embedded rails') as Mesh;
    const line = new Line(run.pts), ray = new Raycaster();
    // The bridge's mapped north end, 18 m down the run from its toe.
    const bridge = 18;
    expect(line.at(bridge).x).toBeCloseTo(3033.54, 1);
    /** Whether anything stands within `far` m of the ray's start, at every quarter of a drop. */
    const solid = (x: number, z: number, from: Vector3, far: number, foot: number, top: number) => {
      for (const k of [.2, .4, .6, .8]) {
        ray.set(new Vector3(x, foot + (top - foot) * k, z), from);
        ray.far = far;
        if (!ray.intersectObject(mesh).length) return false;
      }
      return true;
    };
    let drops = 0;
    // The west side: the run heads south, so west lies against its normal.
    for (let s = 1; s < bridge; s += 1) {
      const p = line.at(s), x = p.x - 6.9 * p.nx, z = p.z - 6.9 * p.nz;
      const tread = transport.deckAt(x, z, run)!, foot = ground(x, z)!;
      if (tread - foot < 1.2) continue;
      drops++;
      const outside = [p.x - 10 * p.nx, p.z - 10 * p.nz] as const;
      expect(solid(...outside, new Vector3(p.nx, 0, p.nz), 4, foot, tread - .9), `open side at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
    }
    // The face at the bridge end, seen from under the span.
    for (const off of [-6, -4, -2]) {
      const p = line.at(bridge), x = p.x + off * p.nx, z = p.z + off * p.nz;
      const tread = transport.deckAt(x, z, run)!, foot = ground(x, z)!;
      if (tread - foot < 1.2) continue;
      drops++;
      const under = line.at(bridge + 3);
      expect(solid(under.x + off * under.nx, under.z + off * under.nz, new Vector3(-under.dx, 0, -under.dz), 3.6, foot, tread - .9),
        `open end at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
    }
    expect(drops).toBeGreaterThan(8);
    // No underside inside the walls: the mesh's depth offset drew it through their top edge.
    for (let s = 6; s < bridge - 1; s += 1) for (const off of [-4, 0, 4]) {
      const p = line.at(s), x = p.x + off * p.nx, z = p.z + off * p.nz, tread = transport.deckAt(x, z, run)!;
      ray.set(new Vector3(x, tread - 1.5, z), new Vector3(0, 1, 0));
      ray.far = 1.3;
      expect(ray.intersectObject(mesh), `underside at ${x.toFixed(1)},${z.toFixed(1)}`).toEqual([]);
    }
  });

  it('runs each deck edge straight into the row seam it crosses askew', () => {
    // Both carriageways cross z = -1300 about 27° off square.
    let checked = 0;
    for (const [node, next] of [[[3029.64, SEAM_Z], [3023.71, -1288.51]], [[3043.97, SEAM_Z], [3040.3366666666666, -1293.1066666666668]]]) {
      const length = Math.hypot(next[0] - node[0], next[1] - node[1]);
      const nx = -(next[1] - node[1]) / length, nz = (next[0] - node[0]) / length;
      for (const { row, transport } of rows) {
        const position = (transport.group.getObjectByName('Decks and embedded rails') as Mesh).geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i), z = position.getZ(i);
          const out = Math.abs((x - node[0]) * nx + (z - node[1]) * nz);
          if (Math.abs(z - SEAM_Z) > .2 || out < 6.5 || out > 7.6 || Math.hypot(x - node[0], z - node[1]) > 9) continue;
          checked++;
          // The paved edge, or the parapet's outer face 0.28 m beyond it.
          expect(Math.min(Math.abs(out - 7), Math.abs(out - 7.27)), `${row} edge folded at ${x.toFixed(2)},${z.toFixed(2)}`).toBeLessThan(.05);
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('joins the decks level at way splits, the fork and the row seam', () => {
    const level = (row: typeof s7, p: P2, run: TransportRun, toward: P2) => {
      // A few centimetres inside the run's end, where its tread certainly lies.
      const d = Math.hypot(toward[0] - p[0], toward[1] - p[1]);
      return row.transport.deckAt(p[0] + (toward[0] - p[0]) * .03 / d, p[1] + (toward[1] - p[1]) * .03 / d, run);
    };
    const ends = rows.flatMap(row => row.decks.flatMap(run => [
      { row, run, p: run.pts[0], toward: run.pts[1] },
      { row, run, p: run.pts.at(-1)!, toward: run.pts.at(-2)! },
    ]));
    for (const node of [FREEDOM_FORK, [3029.64, SEAM_Z] as P2]) {
      const levels = ends.filter(e => e.p[0] === node[0] && e.p[1] === node[1])
        .map(e => level(e.row, e.p, e.run, e.toward));
      expect(levels.length, 'decks meeting at ' + node).toBeGreaterThanOrEqual(2);
      expect(levels, 'treads at ' + node).not.toContain(null);
      expect(Math.max(...levels as number[]) - Math.min(...levels as number[]), 'step at ' + node).toBeLessThan(.06);
    }
  });

  it('runs the loop ramp under the northern bridge with no step at the seam', () => {
    // OSM way 9234734 between the two rows.
    const ramp = new Line([[3018.13, -1328.41], [3017.93, -1320.45], [3017.89, -1312.64], [3018.83, -1303.05],
      [3019.35, SEAM_Z], [3020.22, -1294.83], [3024.85, -1278.2], [3030.79, -1262.6], [3033.31, -1257.51], [3037.92, -1249.58]]);
    let previous: number | undefined;
    for (let s = 0; s < ramp.length; s += 2) {
      const p = ramp.at(s);
      // Both edges of the painted carriageway, and its middle.
      for (const off of [-3, 0, 3]) {
        const x = p.x + off * p.nx, z = p.z + off * p.nz;
        expect((z < SEAM_Z ? s7 : s8).ground(x, z)! + 323.8, `ramp ${off} m off at z ${z.toFixed(0)}`).toBeLessThan(295.2);
      }
      const y = (p.z < SEAM_Z ? s7 : s8).ground(p.x, p.z)!;
      if (previous !== undefined) expect(Math.abs(y - previous) / 2, `ramp grade at z ${p.z.toFixed(0)}`).toBeLessThan(MAX_GRADE);
      previous = y;
    }
  });

  it('keeps the ramp open at the seam when one row is in its far form', () => {
    // A far row's data as placeholder.node.ts encodes it: the built ground every 40 m, just inside the row.
    const farRow = (row: typeof s7, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): PlaceholderAreaData => {
      const step = 40, cols = Math.ceil((bounds.maxX - bounds.minX) / step) + 1, rowCount = Math.ceil((bounds.maxZ - bounds.minZ) / step) + 1;
      const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
      const ground = Int16Array.from({ length: cols * rowCount }, (_, i) => {
        const x = clamp(bounds.minX + (i % cols) * step, bounds.minX + .5, bounds.maxX - .5);
        const z = clamp(bounds.minZ + Math.floor(i / cols) * step, bounds.minZ + .5, bounds.maxZ - .5);
        return Math.round(row.ground(x, z)! * 10);
      });
      return {
        area: { id: row.row, ox: 2650, oz: SEAM_Z, bottomY: -60, bounds, ground: { cols, rows: rowCount, step } },
        ground, ringN: new Uint8Array(), y: new Int16Array(), xz: new Int16Array(), roof: new Uint8Array(),
      } as unknown as PlaceholderAreaData;
    };
    const cases = [
      { far: farRow(s7, { minX: 1800, maxX: 3500, minZ: -1930, maxZ: SEAM_Z }), built: s8, inward: .01 },
      { far: farRow(s8, { minX: 1800, maxX: 3500, minZ: SEAM_Z, maxZ: -520 }), built: s7, inward: -.01 },
    ];
    for (const { far, built, inward } of cases) {
      // Highest far ground or skirt on the seam at each x, against the built row's ground beside it.
      const tops = new Map<number, number>();
      const read = (geometry: ReturnType<typeof farGround>, scale: number, ox: number, oz: number) => {
        const position = geometry.getAttribute('position');
        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i) / scale + ox, z = position.getZ(i) / scale + oz, y = position.getY(i) / scale;
          if (Math.abs(z - SEAM_Z) < .1 && x >= 3000 && x <= 3080) tops.set(x, Math.max(y, tops.get(x) ?? -Infinity));
        }
        geometry.dispose();
      };
      read(farGround(far), 1, 0, 0);
      read(farMasses(far, new Uint8Array()), 10, far.area.ox, far.area.oz);
      const xs = [...tops.keys()].sort((a, b) => a - b);
      const top = (x: number) => {
        const i = Math.max(1, xs.findIndex(v => v >= x)), [a, b] = [xs[i - 1], xs[i]];
        return tops.get(a)! + (tops.get(b)! - tops.get(a)!) * (x - a) / (b - a);
      };
      for (let x = 3000; x <= 3080; x += 5)
        expect(Math.abs(top(x) - built.ground(Math.min(x, 3079.9), SEAM_Z + inward)!), `far ${far.area.id} at x ${x}`).toBeLessThan(.45);
    }
  });

  it('leaves no slit at the foot of a parapet', () => {
    // The trail: pale pavement, where a slit's ink dots showed.
    const { transport, decks } = s8;
    const trail = decks.find(r => r.cls === 'cycleway')!;
    const mesh = transport.group.getObjectByName('Decks and embedded rails') as Mesh;
    const color = mesh.geometry.getAttribute('color'), concrete = new Color(PAL.concrete);
    const line = new Line(trail.pts), ray = new Raycaster();
    let walled = 0;
    for (let s = 2; s < line.length - 2; s += 2) for (const side of [-1, 1]) {
      const p = line.at(s), out = new Vector3(side * p.nx, 0, side * p.nz);
      const at = (off: number) => [p.x + off * out.x, p.z + off * out.z] as const;
      let edge = 0, beyond = 6;
      for (let i = 0; i < 16; i++) {
        const mid = (edge + beyond) / 2;
        if (transport.deckAt(...at(mid), trail) === null) beyond = mid; else edge = mid;
      }
      const y = transport.deckAt(...at(edge), trail)!;
      // Whether concrete stands at the edge, looking out from over the pavement at this height.
      const wall = (height: number) => {
        const [x, z] = at(edge - .2);
        ray.set(new Vector3(x, height, z), out);
        ray.far = .25;
        return ray.intersectObject(mesh).some(hit => Math.abs(color.getX(hit.face!.a) - concrete.r) < .004);
      };
      if (!wall(y + .4)) continue;
      walled++;
      expect(wall(y - .01), `gap under the parapet at ${at(edge).map(v => v.toFixed(1))}`).toBe(true);
    }
    expect(walled).toBeGreaterThan(40);
  });

  it('stands no stub of parapet in the median between the carriageways', () => {
    const concrete = new Color(PAL.concrete);
    for (const { row, transport } of rows) {
      const { position, color } = (transport.group.getObjectByName('Decks and embedded rails') as Mesh).geometry.attributes;
      for (let i = 0; i < position.count; i += 3) {
        if (Math.abs(color.getX(i) - concrete.r) > .004 || Math.abs(color.getY(i) - concrete.g) > .004 ||
            Math.abs(color.getZ(i) - concrete.b) > .004) continue;
        const corners = [0, 1, 2].map(n => [position.getX(i + n), position.getZ(i + n)] as P2);
        if (!corners.every(inSite)) continue;
        const inMedian = corners.every(p => Math.abs(freedomOffset(...p)) < 2.5);
        expect(inMedian, `${row}: wall in the median at ${corners[0].map(v => v.toFixed(1))}`).toBe(false);
      }
    }
  });

  it('stands no parapet on any of its pavement', () => {
    const concrete = new Color(PAL.concrete);
    for (const { row, transport, decks } of rows) {
      const mesh = transport.group.getObjectByName('Decks and embedded rails') as Mesh;
      const { position, color } = mesh.geometry.attributes;
      let sampled = 0;
      for (let i = 0; i < position.count; i += 3) {
        if (Math.abs(color.getX(i) - concrete.r) > .004 || Math.abs(color.getY(i) - concrete.g) > .004 ||
            Math.abs(color.getZ(i) - concrete.b) > .004) continue;
        if (!inSite([position.getX(i), position.getZ(i)])) continue;
        const step = 6;
        for (let j = 0; j <= step; j++) for (let k = 0; k <= step - j; k++) {
          const w = [1 - (j + k) / step, j / step, k / step];
          const at = (get: (n: number) => number) => w.reduce((sum, weight, n) => sum + weight * get(i + n), 0);
          const x = at(n => position.getX(n)), y = at(n => position.getY(n)), z = at(n => position.getZ(n));
          sampled++;
          for (const run of decks) {
            // The edge itself is valid. Demand pavement on all sides of the sample
            // to allow for the packed mesh's boundary precision, and only a wall that
            // stands up through that pavement (not one on a lower deck's edge).
            const under = [[-.015, 0], [.015, 0], [0, -.015], [0, .015]].map(([dx, dz]) => transport.deckAt(x + dx, z + dz, run));
            const through = under.every(h => h !== null && y - h > .08 && y - h < 1.2);
            expect(through, `${row}: parapet on the ${run.cls} pavement at (${x.toFixed(2)}, ${z.toFixed(2)})`).toBe(false);
          }
        }
      }
      expect(sampled, row).toBeGreaterThan(100);
    }
  });
});
