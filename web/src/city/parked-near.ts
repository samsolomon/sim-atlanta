import type { BufferGeometry } from 'three';
import { roadElectricSuvGeometry } from '../vignette/road-electric-suv';
import { roadF150Geometry } from '../vignette/road-f150';
import { bodyGeometry } from './traffic-bodies';
import { lampsOff, type LightBody } from './parked-forms';

/** A road model with its lamps off, for close views in the Lab or a review. City's strip draws the light form alone
 * (Refs #1393), so nothing there may import this file. */
export function nearParkedGeometry(body: LightBody, quality: 'low' | 'high'): BufferGeometry {
  const near = quality === 'high';
  if (body === 'pickup') return lampsOff(roadF150Geometry({ near, paint: '#ffffff' }));
  if (body === 'electricSuv') return lampsOff(roadElectricSuvGeometry(near ? { near } : { near, lean: true }));
  return lampsOff(bodyGeometry(body, quality));
}
