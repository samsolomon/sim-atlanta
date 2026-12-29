import { Color, Int8BufferAttribute } from 'three';
import { SURFACE_KINDS } from '../../materials/glsl';
import { OFFICE_BOX } from '../../materials/facade';
import { createFinancialCenter, FINANCIAL_CENTER_ZERO, LAWN } from '../../models/landmarks/financial-center';
import { createFinancialCenterFar } from '../../models/landmarks/financial-center/far';
import { cost, type Tier } from './selection';
import { mergeForm, type StripForm, type StripLandmarkSpec } from './strip-landmark';
import { landOriginY } from './upload';

/** Near the middle of the towers. The model is in scene metres, and distances are measured from here. */
const CENTRE = [2270, -10320] as const;

/** City level of the lid, where the towers' lowest storey starts. */
const STOREY = Math.round(303 - FINANCIAL_CENTER_ZERO);

/** Mark the glass walls for the strip buildings' office windows: their pattern, share and brightness after dark, and
 * the wall's own colour. Everything else, the lit panes included, is marked plain and looks as it does without this. */
function windows({ geometry, lit }: StripForm) {
  const { aSurface: surface, normal, position } = geometry.attributes, n = position.count;
  const style = new Int8Array(n).fill(-1), base = new Int8Array(n).fill(1), lamp = new Uint8Array(n);
  for (let i = 0; i < lit.length; i++) lamp[lit[i]] = 1;
  for (let i = 0; i < n; i++)
    if (!lamp[i] && Math.round(surface.getX(i)) === SURFACE_KINDS.indexOf('curtain-glass') && Math.abs(normal.getY(i)) < .1) {
      style[i] = OFFICE_BOX;
      base[i] = STOREY;
    }
  geometry.setAttribute('aStyle', new Int8BufferAttribute(style, 1)).setAttribute('aBase', new Int8BufferAttribute(base, 1));
}

/** The hedges' vertices, by their paint. */
function lawn({ geometry }: StripForm) {
  const colour = geometry.attributes.color, paint = new Color(LAWN).toArray(), out: number[] = [];
  for (let i = 0; i < colour.count; i++)
    if ([colour.getX(i), colour.getY(i), colour.getZ(i)].every((v, k) => Math.abs(v - paint[k]) < 1e-3)) out.push(i);
  return out;
}

export function financialCenterForm(tier: Tier, near: boolean): StripForm {
  const form = mergeForm(near ? createFinancialCenter({ tier, finish: 'city' }).building : createFinancialCenterFar());
  windows(form);
  form.lawn = lawn(form);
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
    farCost: cost(19 * 1024, 104, 1),
    nearCost: tier === 'low' ? cost(590 * 1024, 3300) : cost(690 * 1024, 3900),
    build: near => financialCenterForm(tier, near),
  };
}
