/** 0..1, smoothly, as `x` goes from `a` to `b`. */
export const sm = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * The 2026-11-30 look's gate (Sam): 0 at blue hour and night, with the sun 4.5° or more below the
 * horizon, and 1 from half a degree below it. Everything the look changes is multiplied by this (or
 * starts higher), so blue hour and night draw as they did before it.
 */
export const afterBlueHour = (sunElev: number) => sm(-4.5, -0.5, sunElev);
