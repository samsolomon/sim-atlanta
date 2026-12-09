import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { northFreeway } from '../../../pipeline/prototypes/north-freeway/carrier';
import { eastHighwayApproaches } from '../../../pipeline/prototypes/highway-four/east';
import midtownRows from '../../../pipeline/prototypes/square-board/midtown-rows.json';
import { brookwoodGrid } from '../city/brookwood';
import { seventeenthAccess, seventeenthPortals } from '../city/seventeenth-street';
import { auburnGround, auburnTransport } from '../city/sweet-auburn-transport';
import { northConnectorGround, northConnectorTransport } from '../square-board/connector-ground';
import { southConnectorTransport } from '../square-board/south-connector-decks';
import { Line, type P2 } from '../vignette/geom';
import { siteCutYields } from './bank-breaklines';
import { bridgeApproaches } from './bridge-approaches';
import { capitolTunnelGround, capitolTunnelSlots } from './capitol-tunnel';
import { alongOn, matchRibbon, ribbons, sectionAt, stripePoint, type Ribbon } from './connector-corridor';
import { GroundGrid } from './grid';
import { junctionPortals } from './junction-decks';
import { applyLids } from './lids';
import { midtownConnectorDecks } from './midtown-connector-decks';
import { midtownConnectorGround } from './midtown-connector-ground';
import { terrainOpenings } from './model';
import { northAvenue } from './north-ave';
import { applyRampDecks } from './ramp-decks';

import { findRampToe } from './ramp-landing-profile';
import { applyRampLandings, type RampLandingPiece, type RampLandingPlan } from './ramp-landings';
import compiledLandings from './ramp-landings.json';
import { streetPortals } from './street-bridges';
import { GroundSurface } from './surface';
import { createSurfaceTransport, landingPortals } from './transport';
import { DECK_LIFT, type TerrainCity, type TransportRun } from './transport-data';
import { underpassGround } from './underpass';

const boards = ['downtown', 'north-band', 'south-band', 'south-corner', 'north-corner',
  'summerhill-north', 'sweet-auburn', ...Object.keys(midtownRows), 'r16'];
const radius = .08;
const limitM = 300;
const survey = process.env.RAMP_SURVEY === '1' ? it : it.skip;
const directory = new URL('../../public/data/scene/', import.meta.url);
const round = (n: number, digits = 5) => Number(n.toFixed(digits));
const distance = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const same = (a: P2, b: P2) => distance(a, b) < radius;
const xy = ({ x, z }: { x: number; z: number }): P2 => [x, z];
const vertexXZ = ([x, , z]: number[]): P2 => [x, z];

function prepare(id: string, quality: 'low' | 'high' = 'high') {
  const dir = new URL((id === 'downtown' || id === 'sweet-auburn' ? id : 'square-board/' + id) + '/', directory);
  const read = (file: string) => readFileSync(new URL(file, dir));
  const manifest = JSON.parse(read('ground.json').toString());
  const bytes = Uint8Array.from(read('ground.i16')).buffer;
  const corrected = midtownConnectorGround(manifest, bytes);
  const grid = id === 'north-band' ? northConnectorGround(manifest, bytes)
    : id === 'sweet-auburn' ? auburnGround(manifest, bytes)
    : id.startsWith('brookwood') ? brookwoodGrid(manifest, corrected)
    : new GroundGrid(manifest, id === 'south-band' ? capitolTunnelGround(manifest, bytes)
      : id === 'midtown-south' ? underpassGround(northAvenue, manifest, corrected) : corrected);
  const source: TerrainCity = JSON.parse(read(id === 'downtown' ? 'vignette.json' : 'context.json').toString());
  let city = id === 'downtown' ? applyLids(applyRampDecks(source))
    : id === 'north-band' ? northConnectorTransport(source)
    : id === 'south-band' ? southConnectorTransport(source) : auburnTransport(source);
  if (id === 'brookwood-south' || id === 'midtown-upper') city = seventeenthAccess(city);
  if (id in midtownRows || id === 'r16') city = northFreeway(midtownConnectorDecks(city));
  if (id === 'r16') city = eastHighwayApproaches(city);
  const zero = grid.manifest.vertical.sceneZeroNavd88M;
  const mesh = new GroundSurface(grid, quality, terrainOpenings(grid, {
    underpass: id === 'midtown-south' ? northAvenue : undefined,
    openings: id === 'south-band' ? capitolTunnelSlots() : undefined,
  }));
  mesh.carve(siteCutYields(id, (x, z) => {
    const y = grid.sample(x, z);
    return y === null ? null : y - zero;
  }, city.bounds, manifest.stepM, city));
  const bare = mesh.sampleScene.bind(mesh);
  const approach = bridgeApproaches([...streetPortals(city), ...junctionPortals(city), ...seventeenthPortals(city),
    ...landingPortals(city, bare, zero)], zero, bare, city.bounds, city.roads);
  return { id, city, grid, zero, mesh, approach };
}

interface End {
  board: string;
  ribbon: Ribbon;
  run: TransportRun;
  end: 0 | 1;
  p: P2;
  direction: P2;
  y: number;
  drop: number;
  grade: number;
  supported: boolean;
}

interface Leg {
  ribbon: Ribbon;
  from: number;
  to: number;
  start: number;
}

function traceStart(tip: End, spans: Map<Ribbon, [number, number][]>) {
  const { p, direction } = tip;
  const dot = (r: Ribbon, s: number, sign: number) => {
    const point = r.line.at(s);
    return (point.dx * direction[0] + point.dz * direction[1]) * sign;
  };
  const sign = tip.end === 1 ? 1 : -1;
  const own = alongOn(tip.ribbon, p).s;
  const eligible = (r: Ribbon, at: number, facing: number) => {
    const ahead = at + facing * .2;
    return r.kind === 'ground' && ahead >= 0 && ahead <= r.line.length
      && !spans.get(r)?.some(([a, b]) => a <= ahead && ahead <= b);
  };
  if (eligible(tip.ribbon, own, sign)) return { ribbon: tip.ribbon, at: own, sign };
  const receivers = ribbons.flatMap(ribbon => {
    if (ribbon.link !== tip.ribbon.link) return [];
    const at = sign > 0 ? 0 : ribbon.line.length;
    return same(xy(ribbon.line.at(at)), p) && eligible(ribbon, at, sign) && dot(ribbon, at, sign) > .78
      ? [{ ribbon, at, sign, alignment: dot(ribbon, at, sign) }] : [];
  }).sort((a, b) => b.alignment - a.alignment);
  if (receivers.length > 1 && receivers[0].alignment - receivers[1].alignment < .08) return null;
  return receivers[0] ?? null;
}

function route(first: NonNullable<ReturnType<typeof traceStart>>, spans: Map<Ribbon, [number, number][]>) {
  const legs: Leg[] = [];
  const { sign } = first;
  let { ribbon, at } = first, start = 0;
  while (start < limitM && !legs.some(leg => leg.ribbon === ribbon)) {
    const edge = sign > 0 ? ribbon.line.length : 0;
    const stops = (spans.get(ribbon) ?? []).map(pair => pair[sign > 0 ? 0 : 1]);
    const length = Math.min(limitM - start, Math.abs(edge - at),
      ...stops.map(s => (s - at) * sign).filter(d => d > .1));
    if (length < .1) break;
    const to = at + length * sign;
    legs.push({ ribbon, from: at, to, start });
    start += length;
    if (Math.abs(to - edge) > .06) break;
    const p = xy(ribbon.line.at(edge));
    const next = ribbons.filter(r => r.kind === 'ground' && r.link === ribbon.link
      && same(sign > 0 ? r.pts[0] : r.pts.at(-1)!, p));
    if (next.length !== 1) break;
    ribbon = next[0];
    at = sign > 0 ? 0 : ribbon.line.length;
    if (spans.get(ribbon)?.some(([lo, hi]) => lo <= at + .2 * sign && hi >= at + .2 * sign)) break;
  }
  return { legs, length: start };
}

function verifyLandings(quality: 'high' | 'low', plan: RampLandingPlan) {
  const rows: { quality: string; board: string; start: string; runM: number; gradePct: number; dipM: number; toeError: number; gaps: number }[] = [];
  for (const id of Object.keys(plan)) {
    const b = prepare(id, quality);
    applyRampLandings(b.city, plan);
    const built = createSurfaceTransport(b.city, b.grid, Object.assign(b.approach.groundAt, { footingTerrain: b.mesh }));
    b.mesh.carve(built.cutting);

    for (const run of b.city.terrainTransport!.roads.filter(run => run.rampApproach)) {
      const line = new Line(run.pts);
      const count = Math.ceil(line.length / .5);
      let last: number | null = null, grade = 0, dip = 0, gaps = 0, toeError = 0;
      for (let i = 0; i <= count; i++) {
        const s = i * line.length / count;
        const p = line.at(s);
        const j = Math.min(Math.floor(line.vertexAt(s)), run.pts.length - 2);
        const r = matchRibbon(run.pts[j], run.pts[j + 1], run.sub === 'link');
        const center = r ? stripePoint(sectionAt(r, alongOn(r, [p.x, p.z]).s), .5) : [p.x, p.z] as P2;
        const y = built.deckAt(...center, run), ground = b.mesh.sampleScene(...center);
        const isToe = (i === 0 && run.rampToe === 'start') || (i === count && run.rampToe === 'end');
        if (y === null && !(isToe && ground !== null)) gaps++;
        if (y !== null && ground !== null) {
          dip = Math.max(dip, ground - y);
          if (isToe) toeError = Math.abs(y - ground);
          if (last !== null) grade = Math.max(grade, Math.abs(y - last) * count / line.length);
        }
        last = y;
      }
      rows.push({ quality, board: id, start: run.pts[0].join(','), runM: round(line.length, 2),
        gradePct: round(100 * grade, 2), dipM: round(dip, 3), toeError: round(toeError, 3), gaps });
    }
    built.dispose();
    b.approach.geometry.dispose();
    b.approach.walls.dispose();
    b.mesh.geometry.dispose();
  }
  console.table(rows);
  return rows;
}

survey('surveys and solves freeway landing curves using the staged City boards', () => {
  const built = boards.map(id => prepare(id));
  const spans = new Map<Ribbon, [number, number][]>();
  const terminalBands = new Map<string, End>();
  const groundAt = (p: P2) => {
    for (const b of built) {
      const { minX, maxX, minZ, maxZ } = b.city.bounds;
      if (p[0] >= minX && p[0] <= maxX && p[1] >= minZ && p[1] <= maxZ) {
        const y = b.mesh.sampleScene(...p);
        if (y !== null && Number.isFinite(y)) return { id: b.id, y, zero: b.zero };
      }
    }
    return null;
  };
  for (const b of built) {
    const roads = b.city.terrainTransport!.roads;
    for (const run of roads) if (run.kind === 'bridge' && run.cls === 'motorway') {
      for (let k = 1; k < run.pts.length; k++) {
        const p = run.pts[k - 1], q = run.pts[k];
        const r = matchRibbon(p, q, run.sub === 'link');
        if (!r) continue;
        const intervals = spans.get(r) ?? [];
        intervals.push([alongOn(r, p).s, alongOn(r, q).s]);
        spans.set(r, intervals);
      }
    }
    const result = createSurfaceTransport(b.city, b.grid, b.approach.groundAt, undefined, undefined, undefined, (ribbon, run, end, row) => {
      const line = new Line(run.pts);
      const p = end === 0 ? run.pts[0] : run.pts.at(-1)!;
      const at = line.at(end * line.length);
      const orientation = end === 0 ? -1 : 1;
      const direction: P2 = [at.dx * orientation, at.dz * orientation];
      const key = [b.id, ribbon.key, p, direction.map(n => round(n, 2))].join('/');
      const drop = Math.max(...row.map(v => {
        const g = b.mesh.sampleScene(...vertexXZ(v));
        return g === null ? -Infinity : v[1] - g;
      }));
      const index = end === 0 ? 0 : run.pts.length - 1;
      const y = run.deckNavd88M ? run.deckNavd88M[index] - b.zero + DECK_LIFT
        : (row[0][1] + row[1][1]) / 2;
      const center: P2 = [(row[0][0] + row[1][0]) / 2, (row[0][2] + row[1][2]) / 2];
      const bare = b.mesh.sampleScene(...center), placed = b.approach.groundAt(...center);
      const supported = bare !== null && placed !== null && placed - bare > .4 && Math.abs((row[0][1] + row[1][1])/2 - placed) < .5;
      const probe = Math.min(3, line.length / 2);
      const inside = line.vertexAt(end === 0 ? probe : line.length - probe);
      const i = Math.floor(inside);
      const profile = run.deckNavd88M;
      const grade = profile ? (profile[index] - (profile[i] + (profile[i + 1] - profile[i]) * (inside - i))) / probe : 0;
      if ((terminalBands.get(key)?.drop ?? -Infinity) < drop) terminalBands.set(key, {
        board: b.id, ribbon, run, end, p, direction, y, drop, grade, supported,
      });
    });
    result.dispose();
  }

  const tips = [...terminalBands.values()];
  const repairs: RampLandingPlan = {};
  const report: Record<string, unknown>[] = [];
  for (const tip of tips.sort((a, b) => b.drop - a.drop)) {
    if (tip.drop <= .5 || tip.supported) continue;
    if (tips.some(q => q !== tip && same(tip.p, q.p) && Math.abs(tip.y - q.y) < .5
      && tip.direction[0] * q.direction[0] + tip.direction[1] * q.direction[1] < -.55)) continue;
    const first = traceStart(tip, spans);
    if (!first) continue;
    const path = route(first, spans);
    if (!path.legs.length) continue;
    const describe = {
      way: tip.ribbon.id, board: tip.board, point: tip.p.map(n => round(n, 2)),
      dropM: round(tip.drop, 2), receiver: first.ribbon.id, entryPct: round(100 * tip.grade, 2),
      camera: [Math.round(tip.p[0]), Math.round(tip.p[1]),
        Math.round(Math.atan2(-tip.direction[0], tip.direction[1]) * 180 / Math.PI), 58, 170].join(','),
    };
    const points = (s: number) => {
      const leg = path.legs.filter(v => v.start <= s).at(-1)!;
      const station = leg.from + first.sign * (s - leg.start);
      return { leg, p: xy(leg.ribbon.line.at(station)), center: stripePoint(sectionAt(leg.ribbon, station), .5) };
    };
    const samples: { s: number; ground: number; grade: number }[] = [];
    for (let s = 0; s <= path.length; s++) {
      const g = groundAt(points(s).center);
      if (!g) break;
      samples.push({ s, ground: g.y, grade: 0 });
    }
    for (const [k, sample] of samples.entries()) {
      const a = samples[Math.max(0, k - 5)], b = samples[Math.min(k + 5, samples.length - 1)];
      sample.grade = (b.ground - a.ground) / Math.max(1, b.s - a.s);
    }
    const result = findRampToe(tip.y, tip.grade, samples);
    if (!result) {
      report.push({ ...describe, availableM: samples.at(-1)?.s ?? 0, status: 'no feasible toe' });
      continue;
    }
    const toe = samples[result.index].s;
    const stations = new Set([0, toe, toe - 1, toe - 2, toe - 4]);
    for (const leg of path.legs) {
      if (leg.start >= toe) break;
      const end = Math.min(toe, leg.start + Math.abs(leg.to - leg.from));
      stations.add(leg.start);
      stations.add(end);
      for (let s = leg.start + 3; s < end; s += 3) stations.add(s);
      for (const v of leg.ribbon.line.cum) {
        const s = (v - leg.from) * first.sign + leg.start;
        if (s > leg.start && s < end) stations.add(s);
      }
    }
    const ordered = [...stations].sort((a, b) => a - b);
    // Split a solved curve at exact board edges. Both boards sample the same elevation there.
    const all = new Set(ordered);
    for (let k = 1; k < ordered.length; k++) {
      const a = points(ordered[k - 1]).p, b = points(ordered[k]).p;
      for (const { city: { bounds } } of built) for (const [axis, value] of [
        [0, bounds.minX], [0, bounds.maxX], [1, bounds.minZ], [1, bounds.maxZ],
      ] as const) {
        const t = (value - a[axis]) / (b[axis] - a[axis]);
        if (t > 1e-6 && t < 1 - 1e-6) all.add(ordered[k - 1] + t * (ordered[k] - ordered[k - 1]));
      }
    }
    let piece: RampLandingPiece | null = null, pieceBoard = '', pieceRibbon: Ribbon | null = null;
    const additions: RampLandingPiece[] = [];
    const breaks = [...all].sort((a,b) => a-b);
    for (const [k, begin] of breaks.slice(0, -1).entries()) {
      const end = breaks[k + 1];
      const mid = points((begin + end) / 2), board = groundAt(mid.p);
      if (!board || end - begin < .001) continue;
      const row = (s: number): RampLandingPiece['rows'][number] => {
        const p = s === 0 ? tip.p : points(s).p;
        const f = Math.min(1, (toe - s) / 2), lift = f * f * (3 - 2 * f);
        return [round(p[0]), round(p[1]), round(board.zero + result.curve.at(s) - DECK_LIFT * lift)];
      };
      if (!piece || pieceBoard !== board.id || pieceRibbon !== mid.leg.ribbon) {
        piece = { rows: [row(begin)], link: mid.leg.ribbon.link };
        pieceBoard = board.id;
        pieceRibbon = mid.leg.ribbon;
        (repairs[board.id] ??= []).push(piece);
        additions.push(piece);
      }
      piece.rows.push(row(end));
      if (end === toe) piece.toe = first.sign > 0 ? 1 : 0;
    }
    report.push({ ...describe, runM: toe, gradePct: round(100 * result.curve.steepest, 2), status: 'planned' });
    if (first.sign < 0) for (const addition of additions) addition.rows.reverse();
  }
  for (const b of built) {
    b.approach.geometry.dispose();
    b.approach.walls.dispose();
    b.mesh.geometry.dispose();
  }
  console.table(report);
  const rendered = process.env.VERIFY_RAMP_LANDINGS === '1'
    ? [...verifyLandings('high', repairs), ...verifyLandings('low', repairs)] : [];
  expect(rendered.filter(row => row.gaps || row.dipM > .002 || row.toeError > .002 || row.gradePct > 6.1)).toEqual([]);
  if (process.env.RAMP_REPORT_PATH) writeFileSync(process.env.RAMP_REPORT_PATH, JSON.stringify({ report, rendered }, null, 2) + '\n');
  expect(report.filter(row => row.status !== 'planned')).toEqual([]);
  if (process.env.WRITE_RAMP_LANDINGS === '1') {
    const boardRows = Object.entries(repairs).map(([id, entries]) =>
      `  ${JSON.stringify(id)}: [\n${entries.map(entry => '    ' + JSON.stringify(entry)).join(',\n')}\n  ]`);
    writeFileSync(new URL('./ramp-landings.json', import.meta.url), '{\n' + boardRows.join(',\n') + '\n}\n');
  } else expect(repairs).toEqual(compiledLandings);
}, 120_000);
