/**
 * City's weather ladder: clear brightest, overcast dimmest (Sam, 2026-11-30).
 *
 * `cloudVeil` is how much of the reported cloud cover City takes out of the daytime sun and its
 * colour. `overcastShare` is how much of full cloud's extra sky fill applies at a sun height.
 *
 * Cloud cover is the share of sky with any cloud in it, not the share of sunlight lost: a
 * "mostly clear" 40% (often thin high cloud) still reads as a sunny day. Taken linearly, it cut that
 * morning's sun by a third, and 65% cover drew darker than full overcast, whose extra sky fill only
 * starts above 55%. So in dry daylight the sun's share follows the square of the cover: 0 and 1 are
 * unchanged, and the middle stays sunnier. Rain, snow, fog, low sun and night keep the linear cover.
 */
const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * The share of overcast's extra, brighter sky fill (City's `diffuse` term) that applies at this sun
 * height. The full fill made an overcast noon brighter than a mostly clear one, and an overcast
 * golden hour brighter than a clear one (2026-11-30 stills). It is 0.6 at a high sun and falls to
 * 0.2 toward the horizon, where there is little daylight for cloud to scatter.
 */
export const overcastShare = (sunElev: number) => 0.2 + 0.4 * sm(4, 30, sunElev);

/** `cloud`, `rain`, `snow` and `fog` are 0..1; `sunElev` is in degrees. */
export function cloudVeil(cloud: number, sunElev: number, rain: number, snow: number, fog: number): number {
  const dry = 1 - sm(0, 0.4, Math.max(rain, snow));
  const daylight = sm(6, 18, sunElev) * dry * (1 - sm(0.35, 0.85, fog));
  return cloud * (1 - daylight * (1 - cloud));
}
