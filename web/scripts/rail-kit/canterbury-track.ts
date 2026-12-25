import profile from '../../../pipeline/prototypes/canterbury/profile.json';
import survey from '../../../pipeline/prototypes/canterbury/ground.json';
import { Builder } from '../../src/vignette/geom';
import { canterbury } from './junction';
import { drawTurnout, gauge, trackPort, type Turnout } from './turnout';

/** How far past the split the lab runs, metres along the west outer track. Its deck clears the
 * last centre track just before 600. All four tracks stop on one line across it. */
export const LENGTH = 600;
/** ESTIMATED. Bed to girder underside, the K7 panel depth. */
export const GIRDER = 1.45;
/** Surveyed: the outer beds are classed as bridge deck from about these distances north. */
export const DECK_FROM = { '400-west': 152, '400-east': 268 } as const;

// K3's frame: the east toe at (2.4, 11.25), north along -z. Level 0 is the bed at that toe, 276.6 m.
const [E0, N0] = [2655.71, -8658.52];
const [ux, uz] = [100.22, -93.22].map(v => v / Math.hypot(100.22, 93.22));
const LEVEL = -47.234;
export type P3 = [number, number, number];
export function local(x: number, h: number, z: number): P3 {
  const [a, b] = [x - E0, z - N0];
  return [2.4 - a * uz + b * ux, h - LEVEL, 11.25 - a * ux - b * uz];
}

/** K3's two panels, tilted onto the surveyed 1% climb. Plan and switch geometry are unchanged. */
const CLIMB = .0103;
export const panels: readonly Turnout[] = canterbury.map(t =>
  ({ ...t, grade: CLIMB, railhead: t.railhead + CLIMB * (11.25 - t.z) }));

export type Name = '400-east' | '400-west' | 'north-east' | 'north-west';
export interface Way { name: Name; panel: Turnout; leg: '400' | 'north'; side: -1 | 1; points: P3[]; s: number[] }
type Table = [number, number, number, number][];
const tables = Object.fromEntries(profile.map(t => [t.track, t.rows as Table])) as Record<Name, Table>;

function along(points: readonly P3[]) {
  const s = [0];
  for (let i = 1; i < points.length; i++) s.push(s[i - 1] + Math.hypot(...points[i].map((v, k) => v - points[i - 1][k])));
  return s;
}
const mix = (a: P3, b: P3, f: number): P3 => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * f) as P3;
const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

function cutLine(length: number) {
  const rows = tables['400-west'], i = rows.findIndex(r => r[0] >= length);
  if (i < 1) throw Error('No surveyed height at ' + length);
  const [a, b] = [rows[i - 1], rows[i]], f = (length - a[0]) / (b[0] - a[0]);
  const p = mix(local(a[1], a[2], a[3]), local(b[1], b[2], b[3]), f);
  const c = local(a[1], a[2], a[3]), d = local(b[1], b[2], b[3]), l = Math.hypot(d[0] - c[0], d[2] - c[2]);
  const [dx, dz] = [(d[0] - c[0]) / l, (d[2] - c[2]) / l];
  return (q: P3) => (q[0] - p[0]) * dx + (q[2] - p[2]) * dz;
}

/** Longest chords within 5 cm of the table, sideways and in height. The deck, the piers and the
 * trains all use the result. `keep` marks points that must stay. */
function simplify(points: P3[], keep: Set<number>) {
  const out = [points[0]];
  for (let i = 0; i < points.length - 1;) {
    let j = i + 1;
    grow: while (j + 1 < points.length && !keep.has(j)) {
      const a = points[i], b = points[j + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      for (let k = i + 1; k <= j; k++) {
        const p = points[k], f = ((p[0] - a[0]) * (b[0] - a[0]) + (p[2] - a[2]) * (b[2] - a[2])) / l / l;
        const off = Math.abs((p[0] - a[0]) * (b[2] - a[2]) - (p[2] - a[2]) * (b[0] - a[0])) / l;
        if (off > .05 || Math.abs(a[1] + (b[1] - a[1]) * f - p[1]) > .05) break grow;
      }
      j++;
    }
    out.push(points[i = j]);
  }
  return out;
}

/** Bed centre lines from each panel exit to the cut. */
export function alignment(length = LENGTH): Way[] {
  const beyond = cutLine(length);
  return panels.flatMap((panel, i) => (['north', '400'] as const).map(leg => {
    const name = (leg === '400' ? ['400-east', '400-west'] : ['north-east', 'north-west'])[i] as Name;
    const port = trackPort(panel, leg), start: P3 = [port.x, port.railhead - .07, port.z];
    const rows = tables[name].map(r => ({ s: r[0], p: local(r[1], r[2], r[3]) }));
    const at = rows.findIndex(r => r.p[2] <= port.z);
    // K3 rounds the exits. Leave on the panel's own heading and run the difference out over 60 m.
    const [u, v] = [rows[at].p, rows[at + 8].p];
    const miss = start.map((h, k) => h - u[k] - (v[k] - u[k]) / (u[2] - v[2]) * (u[2] - port.z));
    const turn = [port.dx, port.grade].map((d, k) => d / -port.dz - (v[k] - u[k]) / (u[2] - v[2]));
    const points = [start], keep = new Set<number>();
    for (let k = at; k < rows.length; k++) {
      const { s, p } = rows[k];
      if (start[2] - p[2] < .5) continue;
      const f = Math.min(1, (start[2] - p[2]) / 60), rest = 1 - smooth(f), lead = 60 * f * (1 - f) ** 2;
      const q: P3 = [p[0] + miss[0] * rest + turn[0] * lead, p[1] + miss[1] * rest + turn[1] * lead, p[2]];
      const last = points.at(-1)!, over = beyond(q);
      if (over >= 0) { points.push(mix(last, q, beyond(last) / (beyond(last) - over))); break; }
      if (leg === '400' && s === DECK_FROM[name as keyof typeof DECK_FROM]) keep.add(points.length);
      points.push(q);
    }
    const fit = simplify(points, keep);
    return { name, panel, leg, side: (i ? -1 : 1) as -1 | 1, points: fit, s: along(fit) };
  }));
}

/** Rail line of a way from the south edge of the lab, for trains and the sweep. */
export function railLine(way: Way): P3[] {
  const { panel, points } = way, y = (z: number) => panel.railhead + (panel.z - z) * panel.grade;
  return [[panel.x, y(SOUTH), SOUTH], [panel.x, y(panel.z), panel.z], ...points.map(([x, h, z]): P3 => [x, h + .07, z])];
}
export const SOUTH = 47.25;

export function pointAt(points: readonly P3[], s: number): P3 {
  for (let i = 1; i < points.length; i++) {
    const l = Math.hypot(...points[i].map((v, k) => v - points[i - 1][k]));
    if (s <= l || i === points.length - 1) return mix(points[i - 1], points[i], s / l);
    s -= l;
  }
  return points[0];
}

/** Rail point on `points` nearest a plan position, with its distance along and to the right. */
export function nearest(points: readonly P3[], x: number, z: number) {
  let best = { off: Infinity, right: 0, s: 0, p: points[0], dx: 0, dz: -1 }, s = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], [dx, dz] = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(dx, dz);
    const f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / l / l));
    const p = mix(a, b, f), off = Math.hypot(x - p[0], z - p[2]);
    if (off < best.off) best = { off, right: ((z - a[2]) * dx - (x - a[0]) * dz) / l, s: s + f * l, p, dx: dx / l, dz: dz / l };
    s += Math.hypot(l, b[1] - a[1]);
  }
  return best;
}

// The ground grid follows the north-east track. South of the split it runs straight back.
const spine: P3[] = [[-48, 0], ...survey.stations.filter(s => s > -48 && s < 0).map(s => [s, 0])].map(([s]) =>
  local(E0 + ux * s, LEVEL, N0 + uz * s));
spine.push(...tables['north-east'].filter(r => r[0] <= survey.stations.at(-1)!).map(r => local(r[1], LEVEL, r[3])));
const level = (h: number) => h - LEVEL;

export const groundGrid = survey.stations.map((s, i) => {
  const p = pointAt(spine, s + 48), a = pointAt(spine, s + 44), b = pointAt(spine, s + 52), l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  return survey.offsets.map((o, k): P3 =>
    [p[0] - (b[2] - a[2]) / l * o, level(survey.rows[i][k]), p[2] + (b[0] - a[0]) / l * o]);
});

/** Ground at a plan position: surveyed, except 182 of the table's 1,254 cells that had no returns.
 * Of those, 112 are straight lines across a gap, most of them beside or under the decks, and 70 lie
 * past the outermost returns at the board's edge and repeat the nearest one. Off the table the edge value holds. */
export function ground(x: number, z: number) {
  const { s, right } = nearest(spine, x, z), { stations, offsets, rows } = survey;
  const find = (list: number[], v: number) => {
    const next = list.findIndex(u => u > v), i = next < 0 ? list.length - 2 : Math.max(0, next - 1);
    return [i, Math.min(1, Math.max(0, (v - list[i]) / (list[i + 1] - list[i])))];
  };
  const [i, f] = find(stations, s - 48), [k, g] = find(offsets, right);
  const row = (j: number) => rows[j][k] + (rows[j][k + 1] - rows[j][k]) * g;
  return level(row(i) + (row(i + 1) - row(i)) * f);
}

/** ESTIMATED. Cross-beams tie the two decks together at the crossing. The survey gives the first
 * two beam tops, the aerial their places: metres past the split on the west track, and beam top
 * below the bed. Legs stand clear of both centre tracks. */
export const FRAMES = [{ s: 543, top: .87, west: true }, { s: 579, top: .35, west: false }];
export const BEAM = 1;
const SPACING = 36, HALF = 3, WALL = .25, WING = 9;

const colour = {
  bed: '#898375', lowBed: '#786d5e', tie: '#65594f', rail: '#d4cebf', lowRail: '#c0b7a9',
  walk: '#aea99e', wall: '#a19d93', cap: '#d8d2bf', web: '#bab5a8', under: '#8f8b82', soffit: '#7f7c75',
  pier: '#a7a399', head: '#b3afa1', shoulder: '#80776a', bank: '#8a8568', retain: '#a09b8f',
};

type Cut = (u: number, y: number) => number[];
/** Sections across a line, widened through its bends so widths stay square to the track. */
function sections(points: readonly P3[]): Cut[] {
  const dir = (i: number) => {
    const [a, b] = [points[i], points[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
  };
  return points.map(([x, h, z], i) => {
    const p = dir(Math.max(0, i - 1)), q = dir(Math.min(points.length - 2, i));
    const l = Math.hypot(p[0] + q[0], p[1] + q[1]), dx = (p[0] + q[0]) / l, dz = (p[1] + q[1]) / l;
    const k = 1 / (dx * p[0] + dz * p[1]);
    return (u, y) => [x - dz * u * k, h + y, z + dx * u * k];
  });
}

/** Everything static: switches, beds, rails, bank, decks, piers and frames, in one mesh. */
export function drawCanterbury(low: boolean, { length = LENGTH, girder = GIRDER } = {}) {
  const b = new Builder(), parts: Record<string, number> = {};
  const part = (key: string, draw: () => void) => {
    const from = b.vertices;
    draw();
    parts[key] = (parts[key] ?? 0) + (b.vertices - from) / 3;
  };
  const ways = alignment(length), way = (name: Name) => ways.find(w => w.name === name)!;
  const [east, west, ne, nw] = (['400-east', '400-west', 'north-east', 'north-west'] as const).map(way);
  const floor = (p: number[], y = p[1]) => [p[0], Math.min(ground(p[0], p[2]), y) - .2, p[2]];

  function track(points: readonly P3[]) {
    const cuts = sections(points);
    for (let i = 1; i < cuts.length; i++) {
      const [p, q] = [cuts[i - 1], cuts[i]];
      const strip = (u: number, half: number, y: number, c: string) =>
        b.quad(p(u - half, y), p(u + half, y), q(u + half, y), q(u - half, y), c);
      strip(0, 1.6, 0, low ? colour.lowBed : colour.bed);
      if (!low) {
        const n = Math.round(Math.hypot(...points[i].map((v, k) => v - points[i - 1][k])));
        const tie = (u: number, t: number) => { const [a, c] = [p(u, .04), q(u, .04)]; return a.map((v, k) => v + (c[k] - v) * t); };
        for (let k = 0; k < n; k++)
          b.quad(tie(-1.28, (k + .39) / n), tie(1.28, (k + .39) / n), tie(1.28, (k + .61) / n), tie(-1.28, (k + .61) / n), colour.tie);
      }
      for (const side of [-1, 1]) strip(side * gauge / 2, .045, .07, low ? colour.lowRail : colour.rail);
    }
  }
  const box = (at: P3, dx: number, dz: number, across: number, run: number, top: number, bottom: number, c: string, open: boolean) => {
    const p = (u: number, v: number, y: number) => [at[0] - dz * u + dx * v, y, at[2] + dx * u + dz * v];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => (y: number) => p(u * across / 2, v * run / 2, y));
    ring.forEach((r, i) => { const n = ring[(i + 1) % 4]; b.quad(r(bottom), n(bottom), n(top), r(top), c); });
    if (!open) for (const y of [bottom, top]) b.quad(ring[0](y), ring[1](y), ring[2](y), ring[3](y), c);
  };

  part('switches', () => {
    for (const t of panels) drawTurnout(b, t, low);
    for (const t of panels) {
      const x = t.x + t.hand * 1.87, y = t.railhead - .07;
      b.box(.51, .32, 1.6, x, y + .16, t.z, '#514d45');
      b.box(.56, .09, 1.66, x, y + .365, t.z, '#adab9e');
      b.box(1.1, .035, .13, x - t.hand * .8, y + .025, t.z, '#57534c');
      if (!low) for (const dz of [-.6, .6]) b.box(.4, .025, .13, x, y + .4225, t.z + dz, '#807864');
    }
  });
  part('track', () => {
    // The west panel starts 22.5 m later. Carry its stem back level with the east one.
    const t = panels[1], line = railLine(west), y = line[0][1] - .07;
    track([[t.x, y, SOUTH], [t.x, t.railhead - .07 - 36 * t.grade, t.z + 36]]);
    for (const w of ways) track(w.points);
  });

  part('bank', () => {
    // One formation under the switches, as wide as its outer beds.
    const [e, w] = panels, stations = [SOUTH, e.z, w.z, e.z - 112, w.z - 112];
    const edge = (z: number, side: number): number[] => {
      const t = side > 0 ? e : w;
      return [t.x + side * (2.6 + Math.max(0, t.z - z) / 20), e.railhead - .13 + (e.z - z) * CLIMB, z];
    };
    for (let i = 1; i < stations.length; i++) {
      const [p, q] = [stations[i - 1], stations[i]];
      b.quad(edge(p, -1), edge(p, 1), edge(q, 1), edge(q, -1), colour.shoulder);
      for (const side of [-1, 1]) b.quad(edge(p, side), edge(q, side), floor(edge(q, side)), floor(edge(p, side)), colour.retain);
    }
    // Then the centre pair on its own bank. Walls stand where the ground drops away beside it.
    const first = ne.points.findIndex(p => p[2] < nw.points[0][2]);
    const join = nearest(ne.points, nw.points[0][0], nw.points[0][2]).p;
    const right = [join, ...ne.points.slice(first)], left = right.map(([x, , z]) => nearest(nw.points, x, z).p);
    const [P, Q] = [sections(right), sections(left)];
    const toe = (cut: Cut, side: number) => {
      // Surveyed nearly level across to the outer beds until their decks start.
      const outer = side > 0 ? east : west, here = cut(0, 0), beside = nearest(outer.points, here[0], here[2]);
      const wide = tableS(outer, beside.p) < DECK_FROM[outer.name as keyof typeof DECK_FROM] ? Math.max(2.6, beside.off - 2.5) : 2.6;
      const top = cut(side * wide, -.05), drop = Math.max(0, top[1] - ground(top[0], top[2]));
      const run = Math.min(1.5 * drop, 2.2), p = cut(side * (wide + run), -.05);
      return { top, bottom: floor(p, top[1]), wall: 1.5 * drop > 3.3 };
    };
    for (let i = 1; i < right.length; i++) {
      b.quad(Q[i - 1](1.6, -.05), P[i - 1](-1.6, -.05), P[i](-1.6, -.05), Q[i](1.6, -.05), colour.shoulder);
      for (const [cut, side] of [[P, 1], [Q, -1]] as const) {
        const [p, q] = [toe(cut[i - 1], side), toe(cut[i], side)];
        b.quad(cut[i - 1](side * 1.6, -.05), p.top, q.top, cut[i](side * 1.6, -.05), colour.shoulder);
        b.quad(p.top, q.top, q.bottom, p.bottom, p.wall && q.wall ? colour.retain : colour.bank);
      }
    }
    const [p, q] = [toe(P.at(-1)!, 1), toe(Q.at(-1)!, -1)];
    b.quad(q.top, p.top, p.bottom, q.bottom, colour.shoulder);
  });

  // Edge returns on both decks show a tall wall outside and a low one inside. The west inner wall
  // reads about 0.6 m up to 360 m past the split and 1.05 m from 440. The ramp between is ESTIMATED.
  const wallTop = (w: Way, side: number, i: number) => side === w.side ? 1.5
    : w === west ? .6 + .45 * smooth((tableS(w, w.points[i]) - 360) / 80) : .5;
  for (const w of [east, west]) {
    const cuts = sections(w.points);
    const from = w.points.findIndex((p, i) => i > 0 && tableS(w, p) >= DECK_FROM[w.name as keyof typeof DECK_FROM] - .5);
    part('fill', () => {
      for (let i = 1; i <= from; i++) for (const side of [-1, 1]) {
        const [p, q] = [cuts[i - 1], cuts[i]], [c, d] = [p(side * 2.6, -.03), q(side * 2.6, -.03)];
        b.quad(p(side * 1.6, -.03), c, d, q(side * 1.6, -.03), colour.shoulder);
        b.quad(c, d, floor(d), floor(c), colour.retain);
      }
    });
    part('abutments', () => {
      // ESTIMATED. The deck walls run back past the end of the span and ramp down into the grade.
      const end = cuts[from], [a, c] = [w.points[from - 1], w.points[from]], l = Math.hypot(...c.map((v, k) => v - a[k]));
      const t = Math.min(1, WING / l);
      const back: Cut = (u, y) => { const [p, q] = [end(u, y), cuts[from - 1](u, y)]; return p.map((v, k) => v + (q[k] - v) * t); };
      for (const side of [-1, 1]) {
        const h = wallTop(w, side, from), inner = side * (HALF - WALL);
        const [low0, top] = [back(side * HALF, -.03), end(side * HALF, h)], [in0, in1] = [back(inner, -.03), end(inner, h)];
        b.quad(low0, top, floor(end(side * HALF, 0)), floor(low0), colour.wall);
        b.quad(low0, top, in1, in0, colour.cap);
        b.tri(in0, in1, end(inner, -.03), colour.under);
        b.quad(back(side * 2.6, -.03), end(side * 2.6, -.03), end(inner, -.03), in0, colour.shoulder);
        b.quad(back(side * 2.6, -.03), low0, floor(low0), floor(back(side * 2.6, -.03)), colour.wall);
      }
      const [l0, r0] = [end(-HALF, -.03), end(HALF, -.03)];
      b.quad(l0, r0, floor(r0), floor(l0), colour.retain);
    });
    const outline = (i: number, side: number) => [[HALF, wallTop(w, side, i)], [HALF, -.35], [1.95, -.45], [1.55, -girder]]
      .map(([u, y]) => cuts[i](side * u, y));
    part('deck', () => {
      for (let i = from + 1; i < cuts.length; i++) {
        const [p, q] = [cuts[i - 1], cuts[i]];
        for (const side of [-1, 1]) {
          const [o, n] = [outline(i - 1, side), outline(i, side)], inner = side * (HALF - WALL);
          [colour.wall, colour.under, colour.web].forEach((c, k) => b.quad(o[k], n[k], n[k + 1], o[k + 1], c));
          const [a, c] = [p(inner, wallTop(w, side, i - 1)), q(inner, wallTop(w, side, i))];
          b.quad(o[0], n[0], c, a, colour.cap);
          b.quad(p(side * 1.6, 0), q(side * 1.6, 0), q(inner, 0), p(inner, 0), colour.walk);
          if (!low) b.quad(a, c, q(inner, 0), p(inner, 0), colour.under);
        }
        b.quad(p(-1.55, -girder), q(-1.55, -girder), q(1.55, -girder), p(1.55, -girder), colour.soffit);
      }
      // The plain cut end.
      const end = cuts.length - 1, [l, r] = [outline(end, -1), outline(end, 1)], cut = cuts[end];
      b.quad(l[2], r[2], r[3], l[3], colour.web);
      b.quad(cut(-HALF, 0), cut(HALF, 0), r[1], l[1], colour.web);
      b.quad(l[1], r[1], r[2], l[2], colour.web);
      for (const side of [-1, 1]) {
        const h = wallTop(w, side, end);
        b.quad(cut(side * HALF, h), cut(side * (HALF - WALL), h), cut(side * (HALF - WALL), 0), cut(side * HALF, 0), colour.web);
      }
    });
  }

  part('piers', () => {
    const table = (w: Way, s: number) => {
      const rows = tables[w.name], r = rows[rows.findIndex(q => q[0] >= s)], p = local(r[1], r[2], r[3]);
      return nearest(w.points, p[0], p[2]);
    };
    const pier = (w: Way, s: number) => {
      const { p, dx, dz } = table(w, s), top = p[1] - girder, base = ground(p[0], p[2]) - .3;
      if (top - base < 1) return;
      box(p, dx, dz, 3.4, 1.8, top + .02, top - .65, colour.head, false);
      if (top - .65 > base) box(p, dx, dz, 2, 1.5, top - .65, base, colour.pier, true);
    };
    const frames = FRAMES.filter(f => f.s < length - 5);
    for (let s = FRAMES[0].s - SPACING; s > DECK_FROM['400-west'] + 12; s -= SPACING) if (s < length - 5) pier(west, s);
    const o = table(west, FRAMES[0].s).p, e0 = tableS(east, o);
    for (let s = e0 - SPACING; s > DECK_FROM['400-east'] + 12; s -= SPACING) if (s < length - 5) pier(east, Math.round(s));
    for (const { s, top, west: outside } of frames) {
      const at = table(west, s), { dx, dz } = at;
      // Offsets to the right of the west track, along the beam.
      const cross = (w: Way) => {
        let u = 0;
        for (let k = 0; k < 4; k++) u += nearest(w.points, at.p[0] - dz * u, at.p[2] + dx * u).right * -1;
        return u;
      };
      const [a, c, d] = [cross(nw), cross(ne), cross(east)];
      const legs = [...(outside ? [Math.min(a, 0) - 3.3] : []), c + 3.3, d];
      const [l, r] = [outside ? legs[0] - .75 : -1.4, d + 1.4], y = at.p[1] - top;
      const on = (u: number): P3 => [at.p[0] - dz * u, 0, at.p[2] + dx * u];
      box(on((l + r) / 2), dx, dz, r - l, 1.9, y, y - BEAM, colour.head, false);
      for (const u of legs) box(on(u), dx, dz, 1.5, 1.5, y - BEAM, ground(on(u)[0], on(u)[2]) - .3, colour.pier, true);
    }
  });
  return { builder: b, parts, ways };
}

/** Distance past the split of a point on a way, from the survey table. */
function tableS(w: Way, p: readonly number[]) {
  let best = Infinity, s = 0;
  for (const r of tables[w.name]) {
    const q = local(r[1], r[2], r[3]), d = Math.hypot(q[0] - p[0], q[2] - p[2]);
    if (d < best) { best = d; s = r[0]; }
  }
  return s;
}

/** Distance along a way's rail line of a place given in metres past the split. */
export function railAt(way: Way, s: number) {
  const rows = tables[way.name], r = rows[rows.findIndex(q => q[0] >= s)], p = local(r[1], r[2], r[3]);
  return nearest(railLine(way), p[0], p[2]).s;
}
