import { COMPACT_SUV, roadCompactSuvGeometry } from './road-compact-suv';
import type { BufferGeometry } from 'three';
import { MIDSIZE_PICKUP, roadMidsizePickupGeometry } from './road-midsize-pickup';
import { HATCHBACK, roadHatchbackGeometry } from './road-hatchback';
import { MIDSIZE_SEDAN, roadMidsizeSedanGeometry } from './road-midsize-sedan';
import { roadTractorGeometry, roadTrailerGeometry, TRACTOR_LENGTH, TRAILER_LENGTH } from './road-semi';
import { BOX_TRUCK, roadBoxTruckGeometry } from './road-trucks';
import { WORK_VAN, roadWorkVanGeometry } from './road-work-van';

/** One shaped body per East Portal traffic batch. The atlas uses the same model entries. */
export type TrafficModel = 'sedan' | 'hatch' | 'suv' | 'pickup' | 'van' | 'box' | 'tractor' | 'trailer';
export const TRAFFIC_MODELS: Record<TrafficModel, {
  length: number;
  build(detail: { near: boolean; lean?: boolean }): BufferGeometry;
}> = {
  sedan: { length: MIDSIZE_SEDAN.length, build: roadMidsizeSedanGeometry },
  hatch: { length: HATCHBACK.length, build: roadHatchbackGeometry },
  suv: { length: COMPACT_SUV.length, build: roadCompactSuvGeometry },
  pickup: { length: MIDSIZE_PICKUP.length, build: roadMidsizePickupGeometry },
  van: { length: WORK_VAN.length, build: roadWorkVanGeometry },
  box: { length: BOX_TRUCK.length, build: roadBoxTruckGeometry },
  tractor: { length: TRACTOR_LENGTH, build: ({ near }: { near: boolean }) => roadTractorGeometry(near) },
  trailer: { length: TRAILER_LENGTH, build: ({ near }: { near: boolean }) => roadTrailerGeometry(near) },
};

