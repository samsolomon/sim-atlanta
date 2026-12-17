/**
 * When Storm's lightning flashes and how bright it is (Sam, 2026-12-16). Wall-clock time, never the
 * scene clock, so a sped-up clock cannot turn it into a strobe. No Three.js, so tests can count it.
 */

/** Seconds from one flash to the next. */
export const MIN_GAP_S = 8, MAX_GAP_S = 20;
/** A flash is one pulse, or a second, weaker one this much later: at most 2 in any second. */
export const RESTRIKE_S = 0.6;
const PULSE_S = 0.35, DECAY_S = 0.09;
/** The longest step taken at once, so a hidden tab coming back cannot skip into a burst. */
const MAX_STEP_S = 0.1;

const RESTRIKE_SHARE = 0.3, BOLT_SHARE = 0.35;

export interface Flash {
  /** 0 (none) to 1. */
  level: number;
  /** Counts flashes from 1, so a new bolt can be drawn once per flash. */
  strike: number;
  /** This flash shows a bolt, now. */
  bolt: boolean;
}

export function createLightning(random: () => number = Math.random) {
  // The first flash comes a little sooner, so a chosen storm shows itself.
  let wait = 3 + 5 * random(), age = Infinity, restrike = false, bolt = false, strike = 0;
  const out: Flash = { level: 0, strike: 0, bolt: false };
  return (dt: number, storm: boolean): Flash => {
    const step = Math.min(MAX_STEP_S, Math.max(0, dt));
    if (!storm) {
      // Ends at once. The wait is kept, so switching Storm off and on cannot flash any sooner.
      age = Infinity;
    } else {
      age += step;
      wait -= step;
      if (wait <= 0) {
        wait = MIN_GAP_S + (MAX_GAP_S - MIN_GAP_S) * random();
        age = 0;
        restrike = random() < RESTRIKE_SHARE;
        bolt = random() < BOLT_SHARE;
        strike++;
      }
    }
    let level = age < PULSE_S ? Math.exp(-age / DECAY_S) : 0;
    if (restrike && age >= RESTRIKE_S && age < RESTRIKE_S + PULSE_S) level = 0.5 * Math.exp(-(age - RESTRIKE_S) / DECAY_S);
    out.level = level;
    out.strike = strike;
    out.bolt = bolt && age < PULSE_S / 2;
    return out;
  };
}
