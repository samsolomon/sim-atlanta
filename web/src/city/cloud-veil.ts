/**
 * How much of the reported cloud cover City takes out of the daytime sun and its colour.
 *
 * Cloud cover is the share of sky with any cloud in it, not the share of sunlight lost: a
 * "mostly clear" 40% (often thin high cloud) still reads as a sunny day. Taking it linearly greyed
 * that morning about as much as the sky was covered, and made 65% cover darker than full overcast,
 * whose extra sky fill starts later (Sam, 2026-11-30). So in dry daylight the sun's share follows
 * the square of the cover: 0 and 1 are unchanged, and the middle stays sunnier.
 *
 * Rain, snow, fog, low sun, twilight and night keep the linear cover.
 */
const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** `cloud`, `rain`, `snow` and `fog` are 0..1; `sunElev` is in degrees. */
export function cloudVeil(cloud: number, sunElev: number, rain: number, snow: number, fog: number): number {
  const dry = 1 - sm(0, 0.4, Math.max(rain, snow));
  const daylight = sm(6, 18, sunElev) * dry * (1 - sm(0.35, 0.85, fog));
  return cloud * (1 - daylight * (1 - cloud));
}
