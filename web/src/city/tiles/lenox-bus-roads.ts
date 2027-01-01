import type { BusRun } from '../buses';

// 6c8d4ea5-4fba-44bd-a3b3-8bd3d03f1390, from East Paces Ferry.
const westConnection: BusRun['pts'] = [
  [2909.78, -10079.37], [2915.95, -10073.61], [2919.03, -10070.73],
  [2922.59, -10067.57], [2927.45, -10061.93], [2931.54, -10058.55],
  [2936.63, -10056.09], [2943.64, -10055.63], [2949.36, -10057.03],
  [2953.07, -10060.19], [2956.69, -10064.27], [2961.69, -10071.47],
];

// The two bus-only links at the east end allow travel in either direction.
// e732f912-2bf8-43b3-a032-7aee73664493 and 9ee9e8df-b9dc-4786-9e85-b8741dadb002.
const eastConnection: BusRun['pts'] = [
  [3184.12, -10208.45], [3199.49, -10217.13], [3207.18, -10227.03],
  [3203.96, -10239.42], [3198, -10249.82], [3189.45, -10265.79], [3185.59, -10273.09],
];

/** Lenox station's bus access beside East Paces Ferry, Overture 2026-11-18.0.
 * Keep the mapped tunnel on the same directed run, without drawing on the plaza above. */
export const lenoxBusRoad: BusRun = {
  kind: 'ground', cls: 'service', name: 'Lenox station bus access', direction: 1,
  transitOnly: true, singleLane: true, timetableOnly: true, covered: [187.51, 256.78],
  pts: [
    ...westConnection,
    // 08daf240-f80d-4fce-8426-34a670f0d880, forward only.
    // Its level -1 interval is 38.3066–60.4710% of this source way.
    [2957.22, -10081.87], [2953.26, -10092.52], [2954.75, -10103.92],
    [2965.41, -10111.85], [3026.54, -10150.37], [3085.12, -10187.26],
    [3153.37, -10230.25], [3163.29, -10232.73], [3171.23, -10227.78],
    [3178.96, -10216.78], [3179.41, -10216.14], ...eastConnection,
  ],
};

/** The separate surface lane used by buses entering from the east. */
export const lenoxInboundBusRoad: BusRun = {
  kind: 'ground', cls: 'service', name: 'Lenox station inbound bus access', direction: 1,
  transitOnly: true, singleLane: true, timetableOnly: true,
  // c0a1bee0-4442-4e36-b6b9-3eede3797e34 is forward only.
  pts: [...eastConnection.slice().reverse(), ...westConnection.slice().reverse()],
};
