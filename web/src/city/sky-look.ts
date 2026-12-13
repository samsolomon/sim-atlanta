/**
 * City's low sun, sky fill, backdrop and grade by sun height and weather (Sam, 2026-11-30: colours
 * felt flat; a clear noon should read bluer, sunrise and sunset amber), with a lift for wide views at
 * low sun. Applied after the clear-sky and cloud lighting each frame. Constants and uniforms only: no
 * shader program is added.
 */
import * as THREE from 'three';
import { afterBlueHour, sm } from './twilight';
import { COOL_LIGHT, seasonLooks } from '../landscape/season-looks';

const C = (x: string) => new THREE.Color(x);
const SNOW_SKY = C('#eef0f2'), AMBER = C('#ff9a4a'), WARM_SKY = C('#ffc4a2'), WARM_GROUND = C('#b98262'), COOL_FILL = C('#bfd4ff'), NOON_FILL = C('#bcd6ff'), WINTER_KEY = C('#d6e4ff');

/** Backdrop colour stops by sun elevation (degrees). `am`/`pm` differ only near the horizon. Calm
 * on purpose: far out the table fills the screen (Sam, 2026-11-30: tone it down). */
type Stops = readonly (readonly [number, THREE.Color])[];
const clearStops = (rose: string, low: string): Stops => [[-9, C('#3b3c42')], [-4.5, C('#40434f')], [-0.5, C(rose)], [5, C(low)], [13, C('#c5c2bf')], [24, C('#b4c0c9')], [34, C('#b1bdc5')]];
const CLEAR_AM = clearStops('#947f80', '#b5a39d'), CLEAR_PM = clearStops('#987f77', '#b8a195');
const DULL: Stops = [[-9, C('#393b42')], [-4.5, C('#414857')], [-0.5, C('#6e6d72')], [5, C('#98959a')], [13, C('#adb0b2')], [24, C('#b9bcbd')], [34, C('#bcbfc0')]];

function ramp(out: THREE.Color, stops: Stops, x: number): THREE.Color {
  let i = 0;
  while (i < stops.length - 2 && x > stops[i + 1][0]) i++;
  const [a, ca] = stops[i], [b, cb] = stops[i + 1];
  return out.copy(ca).lerp(cb, Math.min(1, Math.max(0, (x - a) / (b - a))));
}

export interface SkyWeather { cloud: number; rain: number; snow: number; fog: number }
export interface SkyLights {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  bg: THREE.Color;
  /** The studio table under the model: the backdrop City's cameras see. */
  table: THREE.MeshLambertMaterial;
}

/** How much of the grade's extra saturation and mid contrast applies: daylight only. */
export const gradeLift = (sunElev: number) => sm(-2, 4, sunElev);

/** How much of the wide-view lift applies at this orbit distance (metres): none within 4 km, so
 * every opening shot draws as before (a phone held upright opens up to 3.86 km out), and all of it
 * from 6.5 km (Sam, 2026-11-30). */
export const wideView = (orbitM: number) => sm(4000, 6500, orbitM);

const sky = new THREE.Color(), dull = new THREE.Color();

/**
 * Adjust this frame's lights and backdrop. City resets `table.color` and every light before calling,
 * so nothing accumulates. `sunElev` and `sunAz` are degrees (azimuth clockwise from north);
 * `orbitM` is the camera's distance to its target.
 */
export function applySkyLook(l: SkyLights, w: SkyWeather, sunElev: number, sunAz: number, orbitM = 0): void {
  const on = afterBlueHour(sunElev);
  /** The backdrop alone starts earlier, so it keeps a tint through blue hour; none at night. */
  const dusk = sm(-9, -5, sunElev);
  const wet = Math.max(w.rain, w.snow);
  /** The open sky left for the sun to colour: less with cloud, so mostly clear is a step softer. */
  const open = (1 - w.cloud) * (1 - sm(0, 0.4, wet)) * (1 - w.fog);
  // Amber low sun and its warm bounce, still there as the disc touches the horizon: 70% of the
  // study's amber (Sam, 2026-11-30).
  const amber = on * (1 - sm(4, 18, sunElev)) * open;
  l.sun.color.lerp(AMBER, 0.385 * amber);
  l.sun.intensity += 0.77 * amber * sm(-3, 1, sunElev);
  l.hemi.color.lerp(WARM_SKY, 0.32 * amber);
  l.hemi.groundColor.lerp(WARM_GROUND, 0.32 * amber);
  l.hemi.intensity += 0.35 * amber;
  // Then a cooler sky fill, so shaded sides stand against the warm key. Only while the sun is low:
  // noon keeps its brightness.
  l.hemi.color.lerp(COOL_FILL, 0.15 * on * (1 - sm(6, 20, sunElev)) * open);
  // From far out the board is mostly roofs and ground, which a grazing sun barely reaches, so it
  // read dim and muddy beside the peach table. On wide views only, lift its warm sky fill (and take
  // the table down a notch, below). Like the amber, it scales with the open sky, and it leaves with
  // the sun, so twilight keeps its own balance.
  const lift = amber * sm(-3, 3, sunElev) * wideView(orbitM);
  l.hemi.color.lerp(WARM_SKY, 0.3 * lift);
  l.hemi.groundColor.lerp(WARM_GROUND, 0.3 * lift);
  l.hemi.intensity += 0.8 * lift;
  // The backdrop: pale to saturated blue by sun height, rose or amber by the horizon, grey with cloud.
  const grey = Math.min(1, Math.max(Math.pow(w.cloud, 1.5), w.rain * 1.4, w.fog, w.snow));
  ramp(sky, Math.sin(sunAz * Math.PI / 180) > 0 ? CLEAR_AM : CLEAR_PM, sunElev)
    .lerp(ramp(dull, DULL, sunElev), grey)
    .multiplyScalar(1 - 0.3 * Math.min(1, w.rain))
    // Snow pales the sky and the haze, as City's snow sky did before this backdrop.
    .lerp(SNOW_SKY, 0.4 * Math.min(1, w.snow) * on);
  sky.multiplyScalar(1 - 0.08 * lift);
  // The table shows exactly this colour, whatever lights it: its lit colour gives way to emission.
  l.table.color.multiplyScalar(1 - dusk);
  l.table.emissive.copy(sky).multiplyScalar(dusk);
  l.bg.lerp(sky, on);
  // A clear high sun fills from a bluer sky.
  l.hemi.color.lerp(NOON_FILL, 0.5 * on * sm(14, 32, sunElev) * (1 - grey));
  // Design round: a cooler, flatter winter key. The sun stays where it really is.
  const cool = seasonLooks.light ? COOL_LIGHT[seasonLooks.light] * on : 0;
  if (cool) {
    l.sun.color.lerp(WINTER_KEY, 0.6 * cool);
    l.sun.intensity *= 1 - 0.14 * cool;
    l.hemi.color.lerp(COOL_FILL, 0.45 * cool);
    l.hemi.groundColor.lerp(COOL_FILL, 0.2 * cool);
  }
}
