import { fileURLToPath } from 'node:url';
import { ROAD_CARS, type RoadCar } from '../vignette/road-catalogue';
import { OUTLINES } from './parked-forms';
import { lowBody, measure, strays } from './parked-measure';

export const outlinesPath = fileURLToPath(new URL('./parked-outlines.json', import.meta.url));
/** What parked-outlines.json should hold: a measured outline for each catalogue car without a hand-drawn one, or why it has none. */
export function outlinesFile() {
  const notes: string[] = [], rows: string[] = [];
  for (const [id, car] of Object.entries<RoadCar>(ROAD_CARS)) {
    if (id in OUTLINES || car.kind === 'truck') continue;
    const road = lowBody(car), outline = measure(road), why = strays(outline, road);
    notes.push(`${id}: ${why.length ? 'keeps its road body, ' + why.join('; ') : 'light body'}`);
    rows.push(`  ${JSON.stringify(id)}: ${JSON.stringify(why.length ? { why: why.slice(0, 4) } : { outline })}`);
  }
  return { text: `{\n${rows.join(',\n')}\n}\n`, notes };
}
