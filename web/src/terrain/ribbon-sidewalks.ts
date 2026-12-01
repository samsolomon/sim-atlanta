/**
 * Sidewalks beside Connector ribbon decks (road kit, Sam's east sidewalk, 2026-11-30). OSM maps the
 * Spring Techwood Connector bridge's east sidewalk (way 1047515161) as its own bridge way beside the
 * one-lane link 9236719, which the corridor draws as a ribbon deck. Drawn as a deck of its own it stood
 * as a thin parapeted deck beside the link. sidewalk-decks.ts merges such sidewalks into city road
 * decks; this does the same for ribbon decks: a sidewalk that runs beside one side of a ribbon deck for
 * (almost) its whole length becomes a band of that deck, widening smoothly as the sidewalk diverges
 * (0.7 to 4.3 m beyond the link's edge here), with the parapet on the band's outer edge.
 */
import { Line, type P2 } from '../vignette/geom';
import { alongOn, sectionAt, type Ribbon } from './connector-corridor';
import type { TransportRun } from './transport-data';

/** Sample spacing along a sidewalk (m). */
const STEP_M = 2;
/** A sidewalk's centreline lies at most this far beyond the deck's edge (m), and at least this far inside it. */
const MAX_OUT_M = 6, MIN_OUT_M = -0.5;
/** Share of a sidewalk's samples that must lie beside one side of one ribbon deck. */
const COVERED = 0.9;
/** A shorter sidewalk way (a stub at a joint) keeps its own deck: a band over it would be a flap. */
const MIN_LENGTH_M = 10;
/** Its heading within this of the ribbon's (cosine): parallel, not crossing above or below. */
const PARALLEL = Math.cos(15 * Math.PI / 180);
/** The band reaches this far past the sidewalk's centreline, and is never narrower than BAND_MIN_M. */
const BEYOND_CENTRE_M = 1, BAND_MIN_M = 1.5;
/** A band runs on past its sidewalk to the deck's end only if that end is this near (m). */
const EXTEND_M = 30;
/** A deck station this near a handed band end counts as on it (the run's line against the ribbon's). */
const HAND_TOLERANCE_M = 0.25;
/** Band widths are averaged over this many samples either side: the band widens without steps. */
const SMOOTH = 3;

export interface RibbonWalk {
  /** +1: the ribbon's inner side (a deck's positive lateral offsets); -1: its outer side. */
  side: 1 | -1;
  walk: TransportRun;
  /** The band's width beyond the deck's edge at ribbon station s (m), or null where it doesn't run. */
  at(s: number): number | null;
  /** Ends of the sidewalk where a footway bridge of its own walks off the deck: the band stops
   * there. */
  handsTo: P2[];
}

/**
 * The sidewalk bridges that run beside a ribbon deck, as bands of those ribbons. `half` is a ribbon
 * deck's half width (its lanes and shoulders, as transport.ts draws it).
 */
export function ribbonSidewalks(roads: readonly TransportRun[], decks: readonly Ribbon[], half: (r: Ribbon) => number,
  /** Whether ribbon r's deck is drawn on this board at station s (a board draws only its deck runs). */
  drawn: (r: Ribbon, s: number) => boolean = () => true) {
  const byRibbon = new Map<Ribbon, RibbonWalk[]>();
  const absorbed = new Set<TransportRun>();
  const footways = roads.filter(r => r.kind === 'bridge' && r.cls === 'footway' && r.pts.length > 1);
  const joins: { band: RibbonWalk; end: P2; s: number; end01: 0 | 1; by: TransportRun[] }[] = [];
  const flags = new Map<RibbonWalk, (number | null)[]>();
  /** Per band, its sampled widths before and after smoothing. */
  const widths = new Map<RibbonWalk, Record<'raw' | 'smooth', { s: number; w: number }[]>>();
  // Each deck's box, grown by its half width and the reach: only those meeting a sidewalk's box can
  // hold it (boot cost: every sample against every deck was ~8 ms at 1x downtown).
  const boxes = decks.map(r => { const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]), g = half(r) + MAX_OUT_M + 1;
    return [Math.min(...xs) - g, Math.max(...xs) + g, Math.min(...zs) - g, Math.max(...zs) + g]; });
  for (const walk of roads) {
    if (walk.kind !== 'bridge' || walk.cls !== 'footway' || walk.sub !== 'sidewalk' || walk.pts.length < 2) continue;
    const line = new Line(walk.pts as P2[]);
    if (line.length < MIN_LENGTH_M) continue;
    const wx = walk.pts.map(p => p[0]), wz = walk.pts.map(p => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...wx), Math.max(...wx), Math.min(...wz), Math.max(...wz)];
    const near = decks.filter((_, k) => boxes[k][0] <= x1 && boxes[k][1] >= x0 && boxes[k][2] <= z1 && boxes[k][3] >= z0);
    if (!near.length) continue;
    const samples: number[] = [];
    for (let s = 0; s < line.length; s += STEP_M) samples.push(s);
    samples.push(line.length);
    const hits = samples.map(s => {
      const p = line.at(s);
      let best: { ribbon: Ribbon; side: 1 | -1; s: number; out: number } | null = null;
      for (const r of near) {
        const a = alongOn(r, [p.x, p.z]);
        if (a.s <= 0.5 || a.s >= r.line.length - 0.5 || !drawn(r, a.s)) continue;
        const row = sectionAt(r, a.s), w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]) || 1;
        const ux = (row.outer[0] - row.inner[0]) / w, uz = (row.outer[1] - row.inner[1]) / w;
        // Across the ribbon: its heading is square to the row.
        if (Math.abs(p.dx * -uz + p.dz * ux) < PARALLEL) continue;
        const cx = (row.inner[0] + row.outer[0]) / 2, cz = (row.inner[1] + row.outer[1]) / 2;
        const lat = (p.x - cx) * ux + (p.z - cz) * uz, out = Math.abs(lat) - half(r);
        if (out < MIN_OUT_M || out > MAX_OUT_M) continue;
        if (!best || out < best.out) best = { ribbon: r, side: lat > 0 ? -1 : 1, s: a.s, out };
      }
      return best;
    });
    const first = hits.find(Boolean);
    if (!first || hits.filter(h => h && h.ribbon === first.ribbon && h.side === first.side).length / hits.length < COVERED) continue;
    // Its band along the ribbon: the width out to a metre past the sidewalk, smoothed.
    const pts = hits.filter((h): h is NonNullable<typeof h> => !!h && h.ribbon === first.ribbon && h.side === first.side)
      .map(h => ({ s: h.s, w: Math.max(BAND_MIN_M, h.out + BEYOND_CENTRE_M) })).sort((a, b) => a.s - b.s);
    const smooth = pts.map((p, i) => { const near = pts.slice(Math.max(0, i - SMOOTH), i + SMOOTH + 1); return { s: p.s, w: near.reduce((a, q) => a + q.w, 0) / near.length }; });
    const s0 = smooth[0].s, s1 = smooth[smooth.length - 1].s;
    // The band runs on to the deck's end where that is near (it lands there, on grade or on the next
    // deck), not stopping over the trench, where it floated (Sam, #776); beyond the sidewalk it keeps
    // its end width. A deck end farther off: the band ends with the sidewalk (on its abutment), or a
    // short sidewalk would draw along a whole long deck. Where the walk leaves the deck on a footway
    // bridge of its own (handsTo), the band ends there exactly.
    const toStart = s0 <= EXTEND_M, toEnd = first.ribbon.line.length - s1 <= EXTEND_M;
    /** Per end handed to a footway, the ribbon station the band stops at (the walk's own end, which
     * may lie past its last sample beside the deck). */
    const hands: (number | null)[] = [null, null];
    const at = (s: number) => {
      const [from, to] = hands;
      if ((from !== null && s < from - HAND_TOLERANCE_M) || (to !== null && s > to + HAND_TOLERANCE_M)) return null;
      if (s <= s0) return from !== null || toStart || s >= s0 - STEP_M ? smooth[0].w : null;
      if (s >= s1) return to !== null || toEnd || s <= s1 + STEP_M ? smooth[smooth.length - 1].w : null;
      let i = 1;
      while (smooth[i].s < s) i++;
      const a = smooth[i - 1], b = smooth[i], f = (s - a.s) / (b.s - a.s || 1);
      return a.w + f * (b.w - a.w);
    };
    absorbed.add(walk);
    const list = byRibbon.get(first.ribbon) ?? [];
    const band: RibbonWalk = { side: first.side, walk, at, handsTo: [] };
    list.push(band);
    byRibbon.set(first.ribbon, list);
    for (const end of [walk.pts[0], walk.pts[walk.pts.length - 1]] as P2[]) {
      const by = footways.filter(o => o !== walk && [o.pts[0], o.pts[o.pts.length - 1]].some(q => Math.hypot(q[0] - end[0], q[1] - end[1]) < .05));
      const s = alongOn(first.ribbon, end).s;
      if (by.length) joins.push({ band, end, s, end01: Math.abs(s - s0) < Math.abs(s - s1) ? 0 : 1, by });
    }
    flags.set(band, hands);
    widths.set(band, { raw: pts, smooth });
  }
  // A walk hands over only to a footway that isn't itself a band: two bands join end to end.
  for (const j of joins) if (j.by.every(o => !absorbed.has(o))) {
    flags.get(j.band)![j.end01] = j.s;
    j.band.handsTo.push(j.end);
    // At a handed end the band comes back from its smoothed width to the sidewalk's own, so its
    // parapet runs straight on into the footway's.
    const { raw, smooth } = widths.get(j.band)!;
    for (let k = 0; k < SMOOTH && k < smooth.length; k++) {
      const i = j.end01 ? smooth.length - 1 - k : k;
      smooth[i].w = raw[i].w + (smooth[i].w - raw[i].w) * k / SMOOTH;
    }
  }
  return { byRibbon, absorbed };
}
