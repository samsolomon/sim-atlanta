import { MathUtils } from 'three';

/**
 * The vertical field of view a preset gets on a stage of `aspect`. The standalone sidebar can narrow
 * the stage; a preset with a `minAspect` widens so it keeps the width it has at that aspect.
 */
export function widenedFov(fov: number, minAspect: number | undefined, aspect: number) {
  if (!minAspect) return fov;
  return MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov / 2)) * Math.max(1, minAspect / aspect)));
}
