import type { BusRun } from '../buses';

// Existing at-grade strip paint, Overture 2026-11-18.0.
// The five GTFS berths A, C, D, E and F sit on the two sides of the north loop.
export const lindberghBusRoads: BusRun[] = [
  // Bus-only north loop, 219fd6ed-7b5b-41fd-9886-344a526817f5.
  { kind: 'ground', cls: 'service', name: 'Lindbergh Center bus loop', transitOnly: true, berths: true, direction: 1, pts: [
    [1995.1, -7770.97], [1994.81, -7759.66], [1994.41, -7739.66], [1992.11, -7714.08],
    [1990.44, -7690.1], [1993.17, -7683.16], [1998.38, -7678.45], [2014.75, -7676.96],
    [2021.19, -7678.45], [2026.4, -7684.15], [2032.79, -7715.64], [2036.74, -7735.16],
    [2040.34, -7752.91], [2042.27, -7762.45],
  ] },
  // Internal connector, bada3145-9608-4f41-8228-1d9bf28146f9.
  { kind: 'ground', cls: 'service', name: 'Lindbergh Center bus loop', transitOnly: true, direction: 1, pts: [
    [2036.74, -7735.16], [2029.63, -7744.11], [2024.67, -7747.58], [2009.3, -7749.81],
    [2001.85, -7746.09], [1994.41, -7739.66],
  ] },
  // Morosgo Drive at the loop's two street connections.
  { kind: 'ground', cls: 'residential', name: 'Morosgo Drive Northeast', pts: [
    [1891.04, -7779.15], [1896.99, -7778.69], [1900.85, -7778.38], [1973.3, -7772.69],
    [1985.67, -7771.71], [1995.1, -7770.97], [2008.01, -7769.68], [2028.47, -7763.86],
    [2042.27, -7762.45], [2067.54, -7759.95], [2074.56, -7758.67],
  ] },
];
