import { gores, ribbons, stripePoint, sectionAt, taperedJoints, type Ribbon, type Section } from './connector-corridor';
import { expect, it } from 'vitest';
import { pointInRing, type P2 } from '../vignette/geom';
import { connectorLanes, connectorPoint } from './connector-lanes';
import { inConnectorLanes, paintConnector, paintedGores, paintedStrips } from './connector-paint';

const city = { name: 'downtown', roads: [], buildings: [], rail: [],
  bounds: { minX: -1000, maxX: 1000, minZ: -1300, maxZ: 700 } };

function recording() {
  type Gradient = { axis: number[]; colors: [number, string][] };
  const strokes: { points: P2[]; dash: number[]; width: number; alpha: number; style: string | Gradient }[] = [];
  const dividers: P2[][] = [], fillAlpha: number[] = [];
  const fills: P2[][] = [], stops: [number, string][][] = [];
  let points: P2[] = [], dash: number[] = [];
  const ctx = {
    globalAlpha: 1, strokeStyle: '' as string | Gradient, fillStyle: '', lineWidth: 0, save() {}, restore() {}, closePath() {}, clip() {},
    beginPath() { points = []; }, moveTo(x: number, z: number) { points.push([x,z]); },
    lineTo(x: number, z: number) { points.push([x,z]); },
    setLineDash(value: number[]) { dash = value; },
    stroke() { strokes.push({ points, dash, width: this.lineWidth, alpha: this.globalAlpha, style: this.strokeStyle }); }, fill() {
      fills.push(points);
      fillAlpha.push(this.globalAlpha);
      if (this.fillStyle === '#aaa596') dividers.push(points);
    },
    createLinearGradient(...axis: number[]) {
      const colors: [number, string][] = [];
      stops.push(colors);
      return { axis, colors, addColorStop(at: number, color: string) { colors.push([at, color]); } };
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, strokes, fills, stops, dividers, fillAlpha };
}

it.each([.48828125, .9765625])('paints every shared boundary at both sections at %s m per texel', texel => {
  const { ctx, strokes } = recording();
  paintConnector(ctx, city, texel);
  for (const dir of ['southbound', 'northbound'] as const) {
    const a = connectorLanes(dir, -76)!, b = connectorLanes(dir, 77)!;
    for (let i = 0; i < a.edges.length; i++) {
      const stroke = strokes.find(s => s.points.length === 2 &&
        s.points.every((p,k) => Math.hypot(p[0]-[a,b][k].edges[i][0],p[1]-[a,b][k].edges[i][1]) < 1e-8));
      expect(stroke).toBeDefined();
      expect(stroke!.width).toBeGreaterThanOrEqual(texel * .65);
      expect(stroke!.dash.length === 0).toBe(i === 0 || i === 7);
    }
  }
});

it('keeps the S1062 feeder and I-20 gore free of travel lanes', () => {
  expect(inConnectorLanes(497,690)).toBe(true);
  expect(inConnectorLanes(503.15,699.65)).toBe(false);
  expect(inConnectorLanes(475.5,657.55)).toBe(false);
  expect(inConnectorLanes(472.2,652.5)).toBe(true);
});

it('skips East Portal and legacy unnamed scenes before accessing the canvas', () => {
  const { ctx, strokes, fills, stops } = recording();
  for (const name of ['east-portal', undefined]) paintConnector(ctx, { ...city, name } as typeof city, 1);
  expect([strokes, fills, stops]).toEqual([[], [], []]);
});

it('clears the old shoulder posts from both carriageways and retains the median', () => {
  expect(inConnectorLanes(750.4, 555.9)).toBe(true);
  expect(inConnectorLanes(797, 501.3)).toBe(true);
  expect(inConnectorLanes(...connectorPoint(-76, -13.2))).toBe(false);
  expect(inConnectorLanes(...connectorPoint(0, -8))).toBe(false);
  expect(inConnectorLanes(...connectorPoint(0, -8), 1.8)).toBe(true);
  expect(inConnectorLanes(0, 0)).toBe(false);
});

it('paints all eight edges of the seven-lane Midtown approach from its stationed sections', () => {
  const approach = ribbons.find(r => r.id === 337901411)!;
  const tile = { ...city, name: 'midtown-south', bounds: { minX: -1000, maxX: 1800, minZ: -2500, maxZ: -1700 } };
  const { ctx, strokes } = recording();
  paintConnector(ctx, tile, 1);
  for (let edge = 1; edge < 7; edge++) {
    const points = approach.rows.map(row => stripePoint(row, edge / 7));
    expect(strokes.some(stroke => stroke.points.length === points.length &&
      stroke.points.every(([x,z], i) => x === points[i][0] && z === points[i][1]))).toBe(true);
  }
  // The two edges may be split where a merge or diverge shares them (one surface owner):
  // every row is still painted unless a sibling owns that edge there.
  for (const [edge, side] of [[0, 'inner'], [7, 'outer']] as const) {
    const painted = new Set(strokes.flatMap(stroke => stroke.points.map(([x, z]) => `${x},${z}`)));
    approach.rows.forEach((row, i) => {
      const own = row.joined?.[side] !== 'none' || approach.rows[i + 1]?.joined?.[side] !== 'none';
      if (own) expect(painted.has(stripePoint(row, edge / 7).join(','))).toBe(true);
    });
  }
});

it('draws a merge or diverge edge once: dashed by its owner, not by the other branch', () => {
  const { ctx, strokes } = recording();
  paintConnector(ctx, { ...city, name: 'midtown-south', bounds: { minX: -1000, maxX: 1800, minZ: -2500, maxZ: -1700 } } as typeof city, 1);
  const shared = ribbons.filter(r => r.rows.some(row => row.joined?.inner === 'dash' || row.joined?.outer === 'dash'));
  expect(shared.length).toBeGreaterThan(0);
  const dashed = strokes.filter(s => s.dash.length);
  for (const r of shared) for (const side of ['inner', 'outer'] as const) {
    const rows = r.rows.filter(row => row.joined?.[side] === 'dash' && row.inner[1] < -1700 && row.inner[1] > -2500);
    for (const row of rows) {
      const p = stripePoint(row, side === 'inner' ? 0 : 1);
      expect(dashed.some(s => s.points.some(q => q[0] === p[0] && q[1] === p[1]))).toBe(true);
    }
  }
});

it('paints row 1 south of I-20 as Connector pavement, with every gore on the board', () => {
  const { ctx, strokes } = recording();
  paintConnector(ctx, { ...city, name: 'summerhill-north', bounds: { minX: -1000, maxX: 1800, minZ: 1100, maxZ: 1500 } } as typeof city, .5);
  const painted = paintedGores.get('summerhill-north')!;
  // Each painted gore has its chevron bars: solid 24 m strokes (clipped to the wedge) along it.
  const bars = strokes.filter(s => !s.dash.length && s.points.length === 2 &&
    Math.abs(Math.hypot(s.points[1][0] - s.points[0][0], s.points[1][1] - s.points[0][1]) - 24) < 1e-6)
    .map(s => [(s.points[0][0] + s.points[1][0]) / 2, (s.points[0][1] + s.points[1][1]) / 2]);
  expect(painted.size).toBeGreaterThanOrEqual(12);
  for (const g of gores.filter(g => painted.has(g.joint))) {
    const a = g.ring[0], b = g.ring[g.ring.length / 2 - 1];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], reach = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 8;
    expect(bars.some(p => Math.hypot(p[0] - mid[0], p[1] - mid[1]) <= reach), g.joint).toBe(true);
  }
  const unpainted = gores.filter(g => {
    const [x, z] = g.joint.split(',').map(Number);
    return x >= -1000 && x < 1800 && z >= 1100 && z < 1500 && !painted.has(g.joint);
  }).map(g => g.joint);
  // These two wedges open east of the row's edge (x 1893 to 1974): the next row paints them.
  expect(unpainted.sort()).toEqual(['1770.24,1154.96', '1772.9,1184.27']);
});

// A board clip is not an OSM joint. Check what paintConnector actually emitted
// on both sides, including the links that depart just west of x=1800.
it.each([.5, 1])('highwaySectionStep keeps the same I-20 pavement through both clips at %s m/texel', texel => {
  const boards = [
    {name: 'summerhill-north', bounds: {minX: -1000, maxX: 1800, minZ: 1100, maxZ: 1500}},
    {name: 'east-s11', bounds: {minX: 1800, maxX: 3500, minZ: 1100, maxZ: 1500}},
    {name: 'east-s10', bounds: {minX: 1800, maxX: 3500, minZ: 280, maxZ: 1100}},
  ];
  for (const board of boards) {
    paintedStrips.delete(board.name);
    paintConnector(recording().ctx, {...city,...board} as typeof city, texel);
  }
  for (const joint of ['1770.24,1154.96', '1772.9,1184.27'])
    expect(paintedGores.get('east-s11')?.has(joint), joint).toBe(true);
  const strip = (index: number, id: number, axis: number, clip: number) =>
    paintedStrips.get(boards[index].name)?.find(({r}) => r.id === id &&
      r.pts.some(p => p[axis] < clip) && r.pts.some(p => p[axis] > clip));
  for (const [i,axis,clip,ways] of [
    [0,0,1800,[[9186247,5],[877766395,5],[9236169,1],[883793717,1]]],
    [1,1,1100,[[877517249,6],[877766396,6],[9235719,1]]],
  ] as const) {
    for (const [id, lanes] of ways) {
      const a = strip(i,id,axis,clip), b = strip(i+1,id,axis,clip);
      expect(a?.r.lanes, String(id)).toBe(lanes);
      expect(b?.r, String(id)).toBe(a!.r);
      expect(b?.rows).toEqual(a!.rows);
    }
  }
});

const sectionWidth = (p: Section) => Math.hypot(p.outer[0]-p.inner[0],p.outer[1]-p.inner[1]);

it('highwaySectionStep checks lane and width changes at isolated motorway joints', () => {
  const joints = new Map<string, {into: Ribbon[]; from: Ribbon[]}>();
  for (const r of ribbons) {
    for (const [p,side] of [[r.pts[0],'from'],[r.pts.at(-1)!,'into']] as const) {
      const key = p.join(',');
      const joint = joints.get(key) ?? {into: [],from: []};
      joint[side].push(r);
      joints.set(key,joint);
    }
  }
  const warnings: string[] = [], checked: number[] = [];
  for (const [key, {into,from}] of joints) {
    if (into.length !== 1 || from.length !== 1) continue; // a fork shares one stripe grid
    const a = into[0], b = from[0];
    if (a.kind === 'tunnel' || b.kind === 'tunnel') continue;
    const delta = Math.abs(sectionWidth(a.rows.at(-1)!)-sectionWidth(b.rows[0]));
    const changed = a.lanes !== b.lanes;
    if (a.road !== 'I-20' || a.pts.at(-1)![0] <= 1800) {
      if (delta > .5 || (changed && !taperedJoints.has(key))) warnings.push(key);
      continue;
    }
    expect(delta,key).toBeLessThanOrEqual(.5);
    if (!changed) continue;
    expect(taperedJoints.has(key),key).toBe(true);
    const adding = a.lanes < b.lanes, narrow = adding ? a : b;
    const length = narrow.id === 883793717 ? 40 : narrow.id === 181273015 ? 50 : adding ? 60 : 90;
    checked.push(narrow.id);
    const at = (s: number) => sectionWidth(sectionAt(narrow,adding ? narrow.line.length-s : s));
    const gain = Math.abs(b.lanes-a.lanes)*3.55;
    expect(at(0)-at(length),key).toBeCloseTo(gain,1);
    for (let s=1; s<=length; s++) expect(Math.abs(at(s)-at(s-1)), key).toBeLessThanOrEqual(1.1*gain/length);
  }
  expect(checked.sort()).toEqual([9236169,181272988,181272994,181273015,883793717,957186067].sort());
  if (warnings.length) console.warn('highwaySectionStep pending owner checks', warnings.join(' '));
});

it('continues the I-20 median across both Cherokee clips', () => {
  for (const [name, minX, maxX] of [['summerhill-north', -1000, 1800], ['east-s11', 1800, 3500]] as const) {
    const { ctx, dividers } = recording();
    const board = { ...city, name, bounds: { minX, maxX, minZ: 1100, maxZ: 1500 } };
    paintConnector(ctx, board, 1);
    for (let x = Math.max(1790, minX); x <= Math.min(1910, maxX); x++) {
      expect(dividers.some(ring => [1169, 1169.5, 1170, 1170.5, 1171].some(z => pointInRing(x, z, ring))),
        `${name} at x=${x}`).toBe(true);
    }
  }
});

const eastRows = [
  { name: 'r16', bounds: { minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 } },
  { name: 'east-s10', bounds: { minX: 1800, maxX: 3500, minZ: 280, maxZ: 1100 } },
  { name: 'east-s11', bounds: { minX: 1800, maxX: 3500, minZ: 1100, maxZ: 1500 } },
];

it.each(eastRows)('preserves stripe coverage through detail swaps on $name', row => {
  for (const texel of [.2, 2800 / 2028, 1.99, 2, 4]) {
    const { ctx, strokes, fillAlpha } = recording();
    ctx.globalAlpha = .8;
    paintConnector(ctx, { ...city, ...row }, texel);
    expect(new Set(fillAlpha)).toEqual(new Set([.8]));
    expect(strokes.some(s => s.dash.length)).toBe(true);
    expect(strokes.some(s => !s.dash.length)).toBe(true);
    const widths = new Set(strokes.map(s => Math.round(s.width * s.alpha / .8 * 100)));
    expect([...widths].sort()).toEqual(paintedGores.get(row.name)?.size ? [24, 35, 45] : [24, 35]);
  }
});

it.each(eastRows)('keeps native High marks opaque on $name', row => {
  const { ctx, strokes } = recording();
  paintConnector(ctx, { ...city, ...row }, 2000 / 4096, true);
  expect(new Set(strokes.map(s => s.alpha))).toEqual(new Set([1]));
});

it.each([
  { name: 'summerhill-north', bounds: { minX: -1000, maxX: 1800, minZ: 1100, maxZ: 1500 },
    next: 'east-s11', axis: 0, cut: 1800, fade: [1600, 0, 1760, 0] },
  { name: 'brookwood-station', bounds: { minX: -1000, maxX: 1800, minZ: -5700, maxZ: -4900 },
    next: 'r16', axis: 1, cut: -5700, fade: [0, -5500, 0, -5660] },
])('matches Low edge and dash opacity across $name into $next', ({ name, bounds, next, axis, cut, fade }) => {
  const texel = 2800 / 2028;
  function crossingOpacity(row: typeof eastRows[number], dashed: boolean) {
    const { ctx, strokes } = recording();
    paintConnector(ctx, { ...city, ...row }, texel);
    const crossing = strokes.filter(s => !!s.dash.length === dashed &&
      s.points.some(p => p[axis] <= cut) && s.points.some(p => p[axis] >= cut));
    expect(crossing.length).toBeGreaterThan(0);
    return crossing.map(({ style, alpha }) => {
      if (typeof style === 'string') return alpha;
      expect(style.axis).toEqual(fade);
      expect(style.colors[1][0]).toBe(1);
      return alpha * parseInt(style.colors[1][1].slice(-2), 16) / 255;
    });
  }
  const neighbor = eastRows.find(row => row.name === next)!;
  for (const dashed of [false, true]) {
    const near = crossingOpacity({ name, bounds }, dashed);
    const across = crossingOpacity(neighbor, dashed);
    for (const alpha of [...near, ...across]) expect(alpha).toBeCloseTo(across[0]);
  }
});
