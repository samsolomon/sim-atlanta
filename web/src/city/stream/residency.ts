/**
 * Which tier each City area may rest at for a camera, and which to demote when over budget
 * (docs/streaming-plan.md §3). Pure apart from the clock the caller passes, so the rules and their
 * hysteresis are unit tested.
 *
 *   full:  today's build
 *   far:   mounted, building detail freed (Low's far form; on High only while invisible)
 *   white: unmounted, the baked placeholder only
 *
 * The rules give each area the tier it wants (promotions) and the lowest tier it may take
 * (demotions). A permitted demotion runs only while the resident set is over budget, the area has
 * been demotable for a dwell, and it is the least recently visible candidate. `eager` applies
 * every permitted demotion, to measure what a view can free.
 */

export type Tier = 'white' | 'far' | 'full';
const RANK: Record<Tier, number> = { white: 0, far: 1, full: 2 };
export const rank = (t: Tier) => RANK[t];
const lower = (a: Tier, b: Tier): Tier => (RANK[a] <= RANK[b] ? a : b);

export interface ResidencyConfig {
  /** Far switch, out and in (FAR_BUILDINGS_M and 0.9 of it), eye to box, metres. */
  farOutM: number;
  farInM: number;
  /** Low has a far form; High draws full detail at every distance. */
  farForm: boolean;
  /** Promote when the eye is inside this multiple of the fog edge (prefetch). */
  promoteFog: number;
  /** Count as visible for demotion while inside this multiple of the fog edge. */
  demoteFog: number;
  /** A demotion waits until the area has been demotable this long, ms. */
  dwellMs: number;
  /** D5 (Sam, 2026-11-29: yes): a white-floor area may unmount in view past this eye distance (null: never in view). */
  inViewUnmountM: number | null;
}

export const defaultConfig = (low: boolean, inViewUnmount = true): ResidencyConfig => ({
  farOutM: 15000, farInM: 13500, farForm: low, promoteFog: 1.25, demoteFog: 1.5, dwellMs: 5000,
  inViewUnmountM: inViewUnmount ? 5000 : null,
});

/** Cosine of the frustum-corner half-angle: the widest angle off the view axis anything in frame has. */
export function cornerCos(fovDeg: number, aspect: number) {
  const t = Math.tan((fovDeg * Math.PI) / 360);
  return Math.cos(Math.atan(t * Math.sqrt(1 + aspect * aspect)));
}

/**
 * The eye distance past which a box is at full fog in any direction the camera turns. Fog is by
 * view depth, and a point at distance r and angle θ off-axis has depth r cos θ, so full fog
 * everywhere in frame needs r cos θc ≥ fogFar.
 */
export const fogEdge = (fogFar: number, fovDeg: number, aspect: number) => fogFar / cornerCos(fovDeg, aspect);

export interface AreaView {
  /** Eye distance to the area's 3D box, metres. */
  eye: number;
  /** The area's box meets the shadow camera's box (a caster past the fog can shade the view). */
  shadow: boolean;
  /** A camera link, destination, followed vehicle or Show full board needs it now. */
  needed: boolean;
  /** White-floor areas: the camera looks at it within 5 km, a target or follow is inside, or the full board asks. */
  wanted: boolean;
  /** White-floor areas: an east row is about to build and this one must go first, however near (east plan §2). */
  evict?: boolean;
}

export interface AreaSpec {
  id: string;
  /** far: today's 12 areas, always mounted. white: R16 and new boards. */
  floor: 'far' | 'white';
  /** Downtown: full always. */
  pinned?: boolean;
}

export interface Decision { want: Tier; min: Tier }

/** The tier an area wants, and the lowest it may take, given its current tier (hysteresis). */
export function decide(spec: AreaSpec, view: AreaView, tier: Tier, edge: number, c: ResidencyConfig): Decision {
  if (spec.pinned || view.needed) return { want: 'full', min: 'full' };
  // Inside the promote margin, an area counts as coming into view; it stays counted until it
  // passes the wider demote margin.
  const visibleIn = view.shadow || view.eye < c.promoteFog * edge;
  const visibleOut = view.shadow || view.eye < c.demoteFog * edge;
  const visible = tier === 'full' ? visibleOut : visibleIn;
  // Past the far switch (with its own hysteresis), Low draws the far form today.
  const farOk = c.farForm && (tier === 'full' ? view.eye > c.farOutM : view.eye >= c.farInM);
  if (spec.floor === 'far') {
    if (!visible) return { want: tier, min: 'far' };
    const want: Tier = view.eye < c.farInM || !c.farForm ? 'full' : farOk ? (tier === 'full' ? 'full' : tier) : 'full';
    return { want, min: farOk ? 'far' : 'full' };
  }
  if (view.evict) return { want: tier, min: 'white' };
  if (view.wanted) return { want: 'full', min: 'full' };
  if (!visible) return { want: tier, min: 'white' };
  if (c.inViewUnmountM !== null && view.eye > c.inViewUnmountM) return { want: tier, min: 'white' };
  return { want: tier, min: farOk ? lower(tier, 'far') : tier };
}

export interface Budget { geometryMB: number; heapMB: number }
export interface Cost { geometryMB: number; heapMB: number }

export interface Demotion { id: string; from: Tier; to: Tier }

interface Track { tier: Tier; demotableSince: number | null; lastVisible: number }

/**
 * The resident set's tiers over time. `update` takes each area's view and returns promotions
 * (immediate) and demotions (budget-driven, one step each, least recently visible first).
 */
export class Residency {
  private readonly tracks = new Map<string, Track>();
  constructor(private readonly specs: readonly AreaSpec[], private readonly config: ResidencyConfig,
    initial: (spec: AreaSpec) => Tier = s => (s.floor === 'white' ? 'white' : 'full')) {
    for (const s of specs) this.tracks.set(s.id, { tier: initial(s), demotableSince: null, lastVisible: -Infinity });
  }

  tier(id: string) { return this.tracks.get(id)?.tier; }
  /** The caller confirms a transition once it has run (a mount finishing, an unmount). */
  set(id: string, tier: Tier) { const t = this.tracks.get(id); if (t) { t.tier = tier; t.demotableSince = null; } }

  update(now: number, views: ReadonlyMap<string, AreaView>, edge: number, budget: Budget,
    cost: (id: string, tier: Tier) => Cost, eager = false): { promote: { id: string; to: Tier }[]; demote: Demotion[]; over: boolean } {
    const promote: { id: string; to: Tier }[] = [];
    const forced = new Set<string>();
    const candidates: { id: string; to: Tier; lastVisible: number }[] = [];
    let geometry = 0, heap = 0;
    for (const spec of this.specs) {
      const t = this.tracks.get(spec.id)!, view = views.get(spec.id);
      const c = cost(spec.id, t.tier);
      geometry += c.geometryMB; heap += c.heapMB;
      if (!view) continue;
      const d = decide(spec, view, t.tier, edge, this.config);
      if (view.shadow || view.eye < this.config.demoteFog * edge) t.lastVisible = now;
      if (RANK[d.want] > RANK[t.tier]) { promote.push({ id: spec.id, to: d.want }); t.demotableSince = null; continue; }
      if (RANK[d.min] < RANK[t.tier]) {
        t.demotableSince ??= now;
        // An eviction for an east build doesn't wait out the dwell, and isn't weighed against a budget.
        if (view.evict || now - t.demotableSince >= this.config.dwellMs) {
          if (view.evict) forced.add(spec.id);
          // Far-floor areas step full → far; white-floor areas go straight to white when permitted.
          const to: Tier = d.min === 'white' ? 'white' : 'far';
          candidates.push({ id: spec.id, to, lastVisible: t.lastVisible });
        }
      } else t.demotableSince = null;
    }
    const over = () => geometry > budget.geometryMB || heap > budget.heapMB;
    const wasOver = over();
    const demote: Demotion[] = [];
    candidates.sort((a, b) => a.lastVisible - b.lastVisible || (a.id < b.id ? -1 : 1));
    for (const c of candidates) {
      if (!eager && !forced.has(c.id) && !over()) continue;
      const from = this.tracks.get(c.id)!.tier;
      const a = cost(c.id, from), b = cost(c.id, c.to);
      geometry += b.geometryMB - a.geometryMB; heap += b.heapMB - a.heapMB;
      demote.push({ id: c.id, from, to: c.to });
    }
    return { promote, demote, over: wasOver && over() };
  }
}

/** Edge margin for the east seam: the row already resident stays the one under the target within this distance of it, metres. */
export const eastSeamMarginM = 150;

/**
 * The one east row the target belongs to (east plan §2: one resident row, with hysteresis so a wobble
 * at a seam doesn't swap two rows). The nearest row wins; the current row keeps the choice while the
 * target stays within `marginM` of it. Null with no rows.
 */
export function eastRowUnder(rows: readonly { id: string; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }[],
  x: number, z: number, current: string | null, marginM = eastSeamMarginM): string | null {
  const dist = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
  const keep = rows.find(r => r.id === current);
  if (keep && dist(keep.bounds) <= marginM) return keep.id;
  let best: string | null = null, bestD = Infinity;
  for (const r of rows) { const d = dist(r.bounds); if (d < bestD) { best = r.id; bestD = d; } }
  return best;
}

/** How near a row's box the target must be for the mosaic to ask for it (square-mosaic.ts rowReachM), metres. */
export const eastReachM = 300;

/**
 * The two east rows either side of the row edge nearest the target (docs/plans/row-seams.md): the one
 * it belongs to (eastRowUnder, with `current`'s margin) and the next one within the mosaic's reach.
 * A row already built (`held`) stays within reach, and ahead of an unbuilt one, by `marginM` more, so
 * pacing the middle of a short row doesn't swap its partner. Empty when fewer than two are in reach.
 */
export function eastSeamPair(rows: Parameters<typeof eastRowUnder>[0], x: number, z: number, current: string | null,
  held: readonly string[] = [], marginM = eastSeamMarginM): string[] {
  const gap = ({ minX, maxX, minZ, maxZ }: (typeof rows)[number]['bounds']) => [Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ)];
  const extra = (id: string) => (held.includes(id) ? marginM : 0);
  // Each axis on its own, as the mosaic's reach is.
  const near = (r: (typeof rows)[number]) => Math.max(...gap(r.bounds)) <= eastReachM + extra(r.id);
  const rank = (r: (typeof rows)[number]) => Math.hypot(...gap(r.bounds)) - extra(r.id);
  const under = eastRowUnder(rows, x, z, current, marginM), first = rows.find(r => r.id === under);
  if (!first || !near(first)) return [];
  const second = rows.filter(r => r !== first && near(r)).sort((a, b) => rank(a) - rank(b))[0];
  return second ? [first.id, second.id] : [];
}
