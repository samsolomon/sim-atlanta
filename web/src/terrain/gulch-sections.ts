/**
 * Reviewed street topology for the district audit and shared decks.
 * Coordinates are City metres (east, south).
 *
 * Heights are evidence for a later fit, never automatic deck elevations.
 * Surface observations are 5 m cell p25s from the 2018 USGS GA_Statewide_B2
 * scan (pipeline/scripts/lost_deck.py). The arena tie already has a different
 * height on the built slab. Ted Turner was rebuilt after the scan.
 */
import type { P2 } from '../vignette/geom';
import type { TransportRun } from './transport-data';

type Junction = {
  at: P2;
  height: { navd88M: number; source: 'lidar cell' | 'inferred' | 'slab' };
};

export const gulchJunctions = {
  arena: { at: [-593.48, -175.44], height: { navd88M: 326.2, source: 'lidar cell' } },
  arenaDrive: { at: [-530.55, -232.83], height: { navd88M: 321.5, source: 'slab' } },
  mlkCentennial: { at: [-646.61, -71.42], height: { navd88M: 325.9, source: 'lidar cell' } },
  mlkRussell: { at: [-419.63, -40.94], height: { navd88M: 326.2, source: 'lidar cell' } },
  mitchellRussell: { at: [-483.7, 99], height: { navd88M: 323.3, source: 'lidar cell' } },
  mitchellTurner: { at: [-376.32, 167.89], height: { navd88M: 321.3, source: 'lidar cell' } },
  mlkTurner: { at: [-293.38, 39.77], height: { navd88M: 322.4, source: 'inferred' } },
} satisfies Record<string, Junction>;

/** D73, from the closed end back towards Russell. Positive setbacks are
 * on the courthouse side of the final straight (right on arrival). */
export function russellPad(back: number, right: number): P2 {
  const length = Math.hypot(14.44, 21.78);
  return [-429.88 + (21.78 * right - 14.44 * back) / length,
    29.21 + (14.44 * right + 21.78 * back) / length];
}

type Node = keyof typeof gulchJunctions;
type End = Node | P2;
type Section = {
  cls: string;
  /** Source order. A named end belongs to the shared upper junction.
   * A coordinate is an external tie, never a join by proximity. */
  from: End;
  to: End;
  /** Separate bridge and surface pieces of one street, in order. */
  via?: P2;
  /** Directed walk candidates for review. Only the overlapping intervals may attach. */
  walks: [P2, P2][];
  /** Mapped crossing vertex on this arm, if present. */
  crossing?: P2;
};

// Split the arena street and drive at their common interior vertex. The
// unnamed extension to MLK is held even though it shares both road nodes.
export const gulchSections = {
  andrewYoung: { cls: 'tertiary', from: [-705.04, -326.09], to: 'arena',
    walks: [[[-597.85, -194.55], [-646.09, -236.41]],
      [[-611.96, -178.06], [-654.81, -215.72]]], crossing: [-605.2, -186.01] },
  arenaEast: { cls: 'tertiary', from: [-191.31, -433.3], to: 'arenaDrive',
    walks: [[[-365.31, -311.89], [-525.92, -249.81]],
      [[-352.86, -296.99], [-580.72, -179.16]]] },
  arenaWest: { cls: 'tertiary', from: 'arenaDrive', to: 'arena',
    walks: [[[-539.2, -242.05], [-597.61, -195.63]],
      [[-352.86, -296.99], [-580.72, -179.16]]], crossing: [-586.3, -184.53] },
  driveNorth: { cls: 'service', from: [-529.57, -311.17], to: 'arenaDrive',
    walks: [[[-521.67, -317.31], [-523.59, -250.53]],
      [[-541.22, -240.98], [-540.86, -318.24]]] },
  centennialNorth: { cls: 'tertiary', from: 'arena', to: 'mlkCentennial',
    walks: [[[-660.6, -84.07], [-611.24, -178.6]],
      [[-611.24, -178.6], [-625.6, -83.27]],
      [[-581.21, -179.65], [-593.78, -163.67]]], crossing: [-643.15, -83.31] },
  centennialSouth: { cls: 'tertiary', from: 'mlkCentennial', via: [-659.23, 26.61], to: [-697.08, 174.78],
    walks: [[[-670.59, 25.28], [-663.69, -58.51]],
      [[-650.85, 27.6], [-635.71, -58.4]],
      [[-701.97, 158.24], [-670.59, 25.28]],
      [[-680.97, 167.19], [-650.85, 27.6]]], crossing: [-649.9, -58.26] },
  mlkWest: { cls: 'secondary', from: 'mlkCentennial', via: [-777.11, -36.84], to: [-801.71, -16.95],
    walks: [[[-783.07, -43.69], [-658.91, -82.85]],
      [[-664.82, -57.48], [-770.96, -29.74]],
      [[-799.12, -31.21], [-783.07, -43.69]],
      [[-770.96, -29.74], [-787.88, -15.66]]], crossing: [-662.17, -71.13] },
  mlkRail: { cls: 'secondary', from: 'mlkRussell', to: 'mlkCentennial',
    walks: [[[-636.33, -58.79], [-433.63, -34.03]],
      [[-624.79, -84.15], [-311.21, 45.35]]], crossing: [-630.65, -72.03] },
  mlkPlaza: { cls: 'secondary', from: 'mlkTurner', to: 'mlkRussell', walks: [[[-624.79, -84.15], [-311.21, 45.35]]] },
  mlkEast: { cls: 'secondary', from: [-170.04, 119.5], via: [-191.7, 103.48], to: 'mlkTurner',
    walks: [[[-280.4, 34.01], [-187.97, 97.16]],
      [[-289.28, 48.04], [-193.72, 107.16]]], crossing: [-285.42, 41.92] },
  russell: { cls: 'secondary', from: 'mlkRussell', to: 'mitchellRussell', walks: [[[-475.01, 93.6], [-421.5, -26.36]]] },
  mitchellRail: { cls: 'secondary', from: [-589.75, 30.91], via: [-571.53, 42.57], to: 'mitchellRussell',
    walks: [[[-490.94, 85.89], [-626.48, 6.54]],
      [[-584.63, 47.02], [-499.77, 99.81]]] },
  mitchellEast: { cls: 'secondary', from: 'mitchellRussell', via: [-390.16, 159.07], to: 'mitchellTurner',
    walks: [[[-490.94, 85.89], [-387.77, 169.37]]] },
  turnerSouth: { cls: 'tertiary', from: 'mitchellTurner', via: [-300.01, 50.45], to: 'mlkTurner',
    walks: [[[-294.61, 56.45], [-289.28, 48.04]]] },
  turnerNorth: { cls: 'tertiary', from: 'mlkTurner', via: [-138.3, -312.93], to: [-99.33, -343.3],
    walks: [[[-294.34, 25.19], [-209.62, -137.07]],
      [[-280.4, 34.01], [-194.57, -132.27]],
      [[-209.62, -137.07], [-158.74, -301.66]], [[-194.57, -132.27], [-149.51, -290.07]],
      [[-158.74, -301.66], [-113.12, -341.82]], [[-149.51, -290.07], [-102.9, -329.27]]], crossing: [-286.89, 30.1] },
} satisfies Record<string, Section>;

export const gulchHolds = {
  driveSouth: { cls: 'service', from: 'arenaDrive', to: [-526.28, -70.74] },
  garageLanding: { cls: 'footway', from: [-339.01, -293.1], to: [-338.73, -297.69] },
  turnerSpur: { cls: 'service', from: [-216.36, -158.3], to: [-180.75, -206.71] },
} satisfies Record<string, Pick<Section, 'cls' | 'from' | 'to'>>;

// NBI 12103590 carries Centennial over Mitchell here. The measured
// difference includes the structure itself, not just usable clearance.
export const mitchellUnderpass = {
  upper: 'centennialSouth', lower: 'Mitchell Street Southwest',
  at: [-657.73, 10.9] as P2, surfaceNavd88M: 325.6, groundNavd88M: 319.1,
} as const;

export const lowerStreets: { name: string; at: P2 }[] = [
  { name: 'Elliott Street', at: [-626.58, -197.05] },
  { name: 'Mangum Street Southwest', at: [-709.26, -314.88] },
];

// The six service bridges meet the arena street in plan only. D72 also
// terminates at the MLK/Russell node. Never infer an upper arm from it.
export const garageLinks: [P2, P2][] = [
  [[-453.63, -264.22], [-419.63, -40.94]],
  [[-226.32, -401.85], [-213.7, -386.66]],
  [[-363.9, -300.52], [-331.15, -249.79]],
  [[-338.77, -257.35], [-369.51, -297.96]],
  [[-252.99, -285.6], [-280.27, -353.41]],
  [[-246.83, -288.3], [-276.02, -356.64]],
];

const point = (end: End): P2 => typeof end === 'string' ? gulchJunctions[end].at : end;

// Match both pins on one directed run. No nearest-road fallback on missing
// or ambiguous inputs. Keep indices into the source so a held tail stays out.
export function gulchInterval(roads: TransportRun[], cls: string, from: End, to: End) {
  const start = point(from), end = point(to);
  const matches = roads.flatMap(run => {
    if (run.cls !== cls) return [];
    const intervals = [];
    const starts: number[] = [];
    for (const [j, [x, z]] of run.pts.entries()) {
      if (x === end[0] && z === end[1]) {
        for (const i of starts) intervals.push({ run, i, j });
      }
      if (x === start[0] && z === start[1]) starts.push(j);
    }
    return intervals;
  });
  if (matches.length !== 1) throw Error(`Gulch ${cls} ${start} to ${end}: ${matches.length} matches`);
  return matches[0];
}

export function gulchPieces(roads: TransportRun[], section: Section) {
  const { cls, from, via, to } = section;
  return via
    ? [gulchInterval(roads, cls, from, via), gulchInterval(roads, cls, via, to)]
    : [gulchInterval(roads, cls, from, to)];
}
