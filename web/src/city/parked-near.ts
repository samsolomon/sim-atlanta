import type { BufferGeometry } from 'three';
import { ROAD_CARS, type RoadCar, type RoadCarId } from '../vignette/road-catalogue';
import { lampsOff } from './parked-forms';

/** A road model with its lamps off, for close views in the Lab or a review. City's strip draws the light form alone
 * (Refs #1393), so nothing there may import this file. */
export function nearParkedGeometry(body: RoadCarId, quality: 'low' | 'high'): BufferGeometry {
  const car: RoadCar = ROAD_CARS[body];
  return lampsOff(car.build(quality === 'high' ? { near: true } : { near: false, lean: true }));
}
