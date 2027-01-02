/**
 * City's opening view (Sam, 2026-11-28): a curated landmark shot, not the full board, so nobody
 * starts beyond the far switch (city/far-board.ts FAR_BUILDINGS_M), where buildings draw as the
 * white study model. "Show full board" still frames the whole board.
 *
 * Adding a shot is one line. `cam` is the URL's `cam=` value: target x and z (scene metres from
 * Five Points), bearing clockwise from north and tilt from vertical (degrees), orbit distance (m).
 */
export interface OpeningShot {
  id: string; name: string; cam: readonly [x: number, z: number, bearing: number, tilt: number, dist: number];
  /** The nearest the shot opens at, per tier: keeps a heavy neighbourhood's near houses inside the
   * tier's geometry ceiling. */
  minDist?: Partial<Record<'low' | 'high', number>>;
  /** Only in the rotation for wide windows, not a phone held upright (`?open=<id>` still pins it). */
  wideOnly?: boolean;
}

export const OPENING_SHOTS: readonly OpeningShot[] = [
  { id: 'bofa', name: 'Midtown, Bank of America Plaza', cam: [328, -2322, -40, 67, 1287] },
  // Wide windows only (coordinator, 2026-11-29: on a phone it read as a small, dim skyline). High
  // opens it at 1287 m (283 MB with 2c, ceiling 300); Low keeps 2400 m (its near houses at 1287 m).
  { id: 'ansley', name: 'Midtown from Ansley Park', cam: [610, -3703, -135, 70, 1287], minDist: { low: 2400 }, wideOnly: true },
  { id: 'centennial', name: 'Downtown from Centennial Olympic Park', cam: [286, -335, 143, 70, 1287] },
];

// Low paper may keep warming programs briefly once colour is ready. Midtown
// can reveal sooner without spending the full Downtown allowance (#1645).
export const paperWarmAllowanceMs = (shot: OpeningShot | null) =>
  shot?.id === 'bofa' || shot?.id === 'ansley' ? 150 : 420;

/** The aspect (width / height) the shots were framed at: a desktop window. */
export const SHOT_ASPECT = 1.6;
/**
 * The orbit distance for a shot at a viewport's aspect: a narrower view (a phone held upright)
 * backs off so it covers about the width the shot was framed for, up to 3 times farther (still
 * far inside the far switch). Wider views keep the shot's distance.
 */
export const shotDistance = (shot: OpeningShot, aspect: number, quality: 'low' | 'high' = 'low') =>
  Math.max(shot.minDist?.[quality] ?? 0, shot.cam[4] * Math.min(3, Math.max(1, SHOT_ASPECT / Math.max(0.1, aspect))));
/** A window narrower than it is tall: a phone held upright. */
export const isPortrait = (aspect: number) => aspect < 1;

/** One fresh visit keeps its shot across reloads (the tab's session storage). */
const SESSION_KEY = 'city-opening-shot';

/**
 * The shot City opens on, or null for the full-board frame.
 * - `?open=board`: the full board, as before (for comparison).
 * - `?open=<id>`: that shot.
 * - `?perf` runs without `open`: the first shot, so budgets and device runs are repeatable.
 * - Otherwise a random shot per fresh visit, kept on reload within the session; a portrait window
 *   (`aspect` < 1) leaves out the wide-only shots.
 * Links with their own camera (cam=, share URLs, profile cameras) are the caller's to exclude.
 */
export function pickOpeningShot(query: URLSearchParams, shots: readonly OpeningShot[] = OPENING_SHOTS, random = Math.random, aspect = SHOT_ASPECT): OpeningShot | null {
  const open = query.get('open');
  if (open === 'board' || !shots.length) return null;
  const named = open ? shots.find(s => s.id === open) : undefined;
  if (named) return named;
  const perf = query.get('perf');
  if (perf !== null && perf !== '0' && perf !== 'off') return shots[0];
  let kept: string | null = null;
  try { kept = sessionStorage.getItem(SESSION_KEY); } catch { /* storage blocked: pick afresh */ }
  const pool = isPortrait(aspect) ? shots.filter(s => !s.wideOnly) : shots;
  if (!pool.length) return null;
  const again = pool.find(s => s.id === kept);
  if (again) return again;
  const shot = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  try { sessionStorage.setItem(SESSION_KEY, shot.id); } catch { /* not kept: fine */ }
  return shot;
}
