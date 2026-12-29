import { fileURLToPath } from 'node:url';
import { ROAD_CARS, type RoadCar } from '../vignette/road-catalogue';
import { OUTLINES, type Outline } from './parked-forms';
import { lowBody, measure, strays } from './parked-measure';

export const outlinesPath = fileURLToPath(new URL('./parked-outlines.json', import.meta.url));
/** A car's measured outline, or why it keeps its road body. A shape the measuring cannot read is a reason too: one odd car must not stop the bake. */
function outlineFor(car: RoadCar): { outline: Outline } | { why: string[] } {
  const road = lowBody(car);
  try {
    const outline = measure(road), why = strays(outline, road);
    return why.length ? { why: why.slice(0, 4) } : { outline };
  } catch (error) {
    return { why: [`cannot be measured: ${(error as Error).message}`] };
  }
}
/** What parked-outlines.json should hold: a measured outline for each catalogue car without a hand-drawn one, or why it has none. */
export function outlinesFile(cars: Record<string, RoadCar> = ROAD_CARS) {
  const notes: string[] = [], rows: string[] = [];
  for (const [id, car] of Object.entries(cars)) {
    if (id in OUTLINES || car.kind === 'truck') continue;
    const result = outlineFor(car);
    notes.push(`${id}: ${'why' in result ? 'keeps its road body, ' + result.why.join('; ') : 'light body'}`);
    rows.push(`  ${JSON.stringify(id)}: ${JSON.stringify(result)}`);
  }
  return { text: `{\n${rows.join(',\n')}\n}\n`, notes };
}
