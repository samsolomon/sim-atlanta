import type * as THREE from 'three';
import { afterBlueHour, sm } from './twilight';

/**
 * City's weather ladder: clear brightest, overcast dimmest (Sam, 2026-11-30). `applyCloud` puts the
 * sky's cloud on City's lights. `cloudVeil` is how much of the reported cover it takes out of the
 * daytime sun and its colour, and `overcastShare` how much of full cloud's extra sky fill applies at
 * a sun height.
 *
 * Cloud cover is the share of sky with any cloud in it, not the share of sunlight lost: a
 * "mostly clear" 40% (often thin high cloud) still reads as a sunny day. Taken linearly, it cut that
 * morning's sun by a third, and 65% cover drew darker than full overcast, whose extra sky fill only
 * starts above 55%. So in dry daylight the sun's share follows the square of the cover: 0 and 1 are
 * unchanged, and the middle stays sunnier. Rain, snow, fog, low sun and night keep the linear cover.
 */
/**
 * The share of overcast's extra, brighter sky fill (City's `diffuse` term) that applies at this sun
 * height. The full fill made an overcast noon brighter than a mostly clear one, and an overcast
 * golden hour brighter than a clear one (2026-11-30 stills). It is 0.6 at a high sun and falls to
 * 0.2 toward the horizon, where there is little daylight for cloud to scatter. Blue hour and night
 * keep the whole fill (their daylight is nearly nothing), so they draw as before.
 */
export const overcastShare = (sunElev: number) => 1 + (0.2 + 0.4 * sm(4, 30, sunElev) - 1) * afterBlueHour(sunElev);

/** `cloud`, `rain`, `snow` and `fog` are 0..1; `sunElev` is in degrees. */
export function cloudVeil(cloud: number, sunElev: number, rain: number, snow: number, fog: number): number {
  const dry = 1 - sm(0, 0.4, Math.max(rain, snow));
  const daylight = sm(6, 18, sunElev) * dry * (1 - sm(0.35, 0.85, fog));
  return cloud * (1 - daylight * (1 - cloud));
}

export interface CloudLights { sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; bg: THREE.Color }
export interface CloudPalette {
  greySun: THREE.Color; greySky: THREE.Color; greyBg: THREE.Color; greyBgNight: THREE.Color;
  overcastSky: THREE.Color; overcastGround: THREE.Color; overcastHaze: THREE.Color;
}

/**
 * Dim and grey this frame's clear-sky lights for the cloud overhead. `day` is City's 0..1 daylight.
 * Returns how dry the sky is (0 in rain or snow), which City's low-sun colours also use.
 */
export function applyCloud(l: CloudLights, pal: CloudPalette, w: { cloud: number; rain: number; snow: number; fog: number }, sunElev: number, day: number): number {
  const cl = w.cloud;
  // What the cover takes from the sun and colour: less than linear in dry daylight.
  const veil = cloudVeil(cl, sunElev, w.rain, w.snow, w.fog);
  l.sun.intensity *= 1 - 0.85 * veil;
  l.sun.color.lerp(pal.greySun, veil * 0.6);
  l.hemi.color.lerp(pal.greySky, veil * 0.6 * day);
  l.hemi.intensity += 0.25 * cl * day;
  l.bg.lerp(day > 0.5 ? pal.greyBg : pal.greyBgNight, veil * 0.75);
  // Dry cloud scatters daylight onto shaded walls and the ground. Keep the sun soft.
  const dry = 1 - sm(0, 0.4, Math.max(w.rain, w.snow));
  const diffuse = sm(0.55, 1, cl) * dry * (1 - sm(0.35, 0.85, w.fog)) * day * overcastShare(sunElev);
  l.hemi.color.lerp(pal.overcastSky, diffuse);
  l.hemi.groundColor.lerp(pal.overcastGround, diffuse);
  l.hemi.intensity += 0.4 * diffuse;
  l.bg.lerp(pal.overcastHaze, diffuse);
  return dry;
}
