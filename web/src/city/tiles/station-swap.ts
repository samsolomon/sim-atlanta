import { Color, type BufferAttribute } from 'three';
import { dormancy, dormantColour } from '../../landscape/dormancy';
import { dusting } from '../../materials/dusting';
import { frames, planting, sites, type SiteId } from './buckhead-stations';
import { stationForm } from './station-kit';

/** Swaps one station's far form, a run of indices in the North Line batch,
 * for a near form that comes and goes with the detail squares.
 *
 * Each frame, call `update` with the camera and whether the near form is
 * ready. It returns the form to aim for, so the caller knows when to build.
 * Attach the near form, then call `commit` in the same frame to hide the far
 * one. `update` puts the far one back as soon as the near form is lost or the
 * camera leaves, so take the near form off the scene after it, not before.
 *
 * Hiding collapses the far triangles in place. The draw range, the draw count
 * and the other indices stay as they are. */
export function stationSwap(id: SiteId, index: BufferAttribute, first: number, count: number) {
  const far = index.array.slice(first, first + count);
  const [x, y, z] = frames[id].at(0, 0, sites[id].level);
  let target = index;
  let form: 'near' | 'far' = 'far', near = false, available = false;
  function write(to: BufferAttribute, hidden: boolean) {
    if (hidden) to.array.fill(far[0], first, first + count);
    else to.array.set(far, first);
    // The other station may have a range waiting, so add to the list.
    if (!to.updateRanges.some(r => r.start <= first && r.start + r.count >= first + count))
      to.addUpdateRange(first, count);
    to.needsUpdate = true;
  }
  function show(next: boolean) {
    if (next === near) return;
    near = next;
    write(target, near);
  }
  return {
    /** The shared rail batch replaced its index. Its resident prefix may
     * have copied the collapsed range from the previous geometry. */
    rebind(next: BufferAttribute) {
      if (target === next) return;
      if (near) write(target, false);
      target = next;
      write(target, near);
    },
    update(camera: { x: number; y: number; z: number }, ready: boolean) {
      form = stationForm(Math.hypot(camera.x - x, camera.y - y, camera.z - z), form);
      available = ready;
      if (!ready || form === 'far') show(false);
      return form;
    },
    /** The near form is attached. Does nothing if `update` last asked for far. */
    commit() { if (form === 'near' && available) show(true); },
    restore() { show(false); },
    get near() { return near; },
  };
}

/** Turns a station's planting with City's lawns and snow, as #1412 does for a
 * landmark. Give it the near form's colours and call the result each frame. */
export function stationLawn(colour: BufferAttribute, first = 0, count = colour.count - first) {
  const paint = new Color(planting).toArray(), lawn: number[] = [];
  for (let i = first; i < first + count; i++)
    if ([colour.getX(i), colour.getY(i), colour.getZ(i)].every((v, k) => Math.abs(v - paint[k]) < 1e-3)) lawn.push(i);
  let season = '';
  return () => {
    // The colour comes from the rounded values too, so one key is always one colour.
    const [day, snow] = [dormancy, dusting].map(v => Math.round(v.value * 64) / 64), next = day + ' ' + snow;
    if (next === season || !lawn.length) return;
    season = next;
    const today = dormantColour(paint, day, snow);
    for (const i of lawn) colour.setXYZ(i, ...today);
    const start = 3 * lawn[0], end = 3 * (lawn[lawn.length - 1] + 1);
    if (!colour.updateRanges.some(r => r.start <= start && r.start + r.count >= end))
      colour.addUpdateRange(start, end - start);
    colour.needsUpdate = true;
  };
}
