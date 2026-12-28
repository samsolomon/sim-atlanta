/**
 * The Lab's five camera angles, scaled to the tower's height. `¾ front`, the opening view, is matched
 * by eye to the daytime reference named in the tower's handoff. `bearing` is degrees clockwise from north to
 * the camera, `tilt` its height and `range` its distance, both as fractions of the tower's height.
 */
export function towerViews(height: number, photo: { bearing: number; tilt: number; range: number }) {
  const at = (x: number, y: number, z: number): [number, number, number] => [x * height, y * height, z * height];
  const target = at(0, .48, 0);
  const a = photo.bearing * Math.PI / 180;
  return {
    '¾ front': { pos: at(Math.sin(a) * photo.range, photo.tilt, -Math.cos(a) * photo.range), target, fov: 30 },
    Front: { pos: at(-2.3, .5, .12), target, fov: 30 },
    Side: { pos: at(.1, .55, 2.3), target, fov: 30 },
    Rear: { pos: at(2.1, .8, -.9), target, fov: 30 },
    Top: { pos: at(.02, 2.6, .001), target: at(0, .3, 0), fov: 32 },
  };
}
