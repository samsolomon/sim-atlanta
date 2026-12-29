import { financialCenterSpec } from './financial-center';
import { lenoxSpec } from './lenox-square';
import { phippsSpec } from './phipps';
import type { Tier } from './selection';
import type { StripLandmarkSpec } from './strip-landmark';

/** Modelled landmarks standing on the strip. Each one's generic shells are listed in
 * pipeline/scripts/tile_strip_skip.json. */
export function stripLandmarks(tier: Tier): StripLandmarkSpec[] {
  return [lenoxSpec(tier), phippsSpec(tier), financialCenterSpec(tier)];
}
