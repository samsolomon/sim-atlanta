import type { Terminal } from './turnback';

export const LINDBERGH: Terminal = {
  routeId: 'marta:route:RED',
  arrival: { stop: 'marta:stop:907823', bearing: 180 },
  departure: { stop: 'marta:stop:907775', bearing: 0 },
  minSeconds: 120,
};
