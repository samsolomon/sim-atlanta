import { financialCenterSpec } from './financial-center';
import { lenoxSpec } from './lenox-square';
import type { Tier } from './selection';
import type { StripLandmarkSpec } from './strip-landmark';

/** Modelled landmarks standing on the strip. Each one's generic shells are listed in
 * pipeline/scripts/tile_strip_skip.json. */
export function stripLandmarks(tier: Tier): StripLandmarkSpec[] {
  return [lenoxSpec(tier), financialCenterSpec(tier)];
}
