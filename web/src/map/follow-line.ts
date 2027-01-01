import type { LiveBus, TrainState } from '../model/types';
import { chip, positionChip } from './card';

/** The follow panel's status line: the drawing note, a handoff's inferred match, and the
 * position's tier. The position chip comes from the value the followed vehicle's card reads for
 * its Position row, never from `follow.tier` (the source's tier: a live train placed between
 * reports is inferred). A vehicle that can't be found gets none. It is labelled as the
 * position's: it does not vouch for the tunnel or cover note. */
export function followStatusHTML(
  text: string,
  follow: { active: boolean; matched: boolean; tier?: string; vehicle?: { kind: string; id: string } },
  find: { train(id: string): TrainState | undefined; bus(id: string): LiveBus | undefined },
): string {
  if (!text) return '';
  if (!follow.active) return text;
  const matched = follow.matched
    ? ` · matched to the nearest train in the ${follow.tier === 'live' ? 'live feed' : 'timetable'} ${chip('inferred')}` : '';
  const v = follow.vehicle;
  let position = '';
  if (v?.kind === 'freight' || v?.kind === 'yard') position = chip('illustrative');
  else if (v?.kind === 'bus') {
    const bus = find.bus(v.id);
    if (bus) position = bus.position.tier === 'scheduled' ? chip('scheduled', 'Timetable') : chip(bus.position.tier);
  } else if (v) {
    const train = find.train(v.id);
    if (train) position = positionChip(train);
  }
  return `${text}${matched}${position ? ' · position ' + position : ''}`;
}
