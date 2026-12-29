import { createFinancialCenter, FINANCIAL_CENTER_ZERO } from '../../models/landmarks/financial-center';
import { createFinancialCenterFar } from '../../models/landmarks/financial-center/far';
import { cost, type Tier } from './selection';
import { mergeForm, type StripForm, type StripLandmarkSpec } from './strip-landmark';
import { landOriginY } from './upload';

/** Near the middle of the towers. The model is in scene metres, and distances are measured from here. */
const CENTRE = [2270, -10320] as const;

export function financialCenterForm(tier: Tier, near: boolean): StripForm {
  const form = mergeForm(near ? createFinancialCenter({ tier, finish: 'city' }).building : createFinancialCenterFar());
  form.geometry.translate(-CENTRE[0], 0, -CENTRE[1]);
  form.geometry.computeBoundingSphere();
  return form;
}

/** Atlanta Financial Center over GA 400 and the Red Line. Its five generic shells are in tile_strip_skip.json. */
export function financialCenterSpec(tier: Tier): StripLandmarkSpec {
  return {
    id: 'financial-center',
    origin: [CENTRE[0], landOriginY + FINANCIAL_CENTER_ZERO, CENTRE[1]],
    turn: 0,
    enter: 1500, leave: 1800,
    // Reservations; the test holds the built forms under them.
    farCost: cost(18 * 1024, 104, 1),
    nearCost: tier === 'low' ? cost(560 * 1024, 3300) : cost(660 * 1024, 3900),
    build: near => financialCenterForm(tier, near),
  };
}
