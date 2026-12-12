/**
 * MARTA rail realtime → normalized live train list.
 *
 * The REST API returns one row per (train, upcoming station) prediction. Each row
 * repeats the train's current GPS position, so we group by TRAIN_ID and keep the
 * soonest prediction as "next stop". Only rows marked realtime are used: the client shows every
 * train in this feed as live, so anything else is dropped here.
 */

export const MARTA_RAIL_URL =
  'https://developerservices.itsmarta.com/mcsmrail/itsmarta/railrealtimearrivals/developerservices/traindata';

export interface MartaRow {
  DESTINATION: string;
  DIRECTION: string;
  EVENT_TIME: string; // "11/20/2026 2:59:25 PM" (Eastern)
  IS_REALTIME: string | boolean; // "true" | "false"
  LINE: string; // RED | GOLD | BLUE | GREEN
  NEXT_ARR: string;
  STATION: string;
  TRAIN_ID: string;
  WAITING_SECONDS: string;
  WAITING_TIME?: string; // "1 min"; unused
  // The next three are absent on non-realtime rows, which also carry TRAIN_ID "".
  DELAY?: string;
  LATITUDE?: string;
  LONGITUDE?: string;
}

export interface LiveTrain {
  id: string; // "marta:train:409"
  line: string; // "RED"
  direction: string; // N | S | E | W
  destination: string;
  lat: number;
  lon: number;
  /** When MARTA recorded this position (ms since epoch); null if MARTA didn't say. */
  at: number | null;
  nextStation?: string;
  nextInSec?: number;
}

export interface LiveFeed {
  source: 'marta-rail-rt';
  fetched: number;
  trains: LiveTrain[];
}

const easternOffsetFormatter = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' });

/** Parse MARTA's Eastern-time "M/D/YYYY h:mm:ss AM" into epoch ms, DST-aware. */
export function parseEastern(s: string): number | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2}):(\d{2}) (AM|PM)$/.exec(s.trim());
  if (!m) return null;
  let h = Number(m[4]) % 12;
  if (m[7] === 'PM') h += 12;
  const wall = Date.UTC(Number(m[3]), Number(m[1]) - 1, Number(m[2]), h, Number(m[5]), Number(m[6]));
  // Find the New York offset at (approximately) that instant.
  const offsetMin = (at: number) => {
    const name = easternOffsetFormatter
      .formatToParts(new Date(at))
      .find((p) => p.type === 'timeZoneName')!.value; // "GMT-5"
    const o = /GMT([+-]\d+)(?::(\d+))?/.exec(name);
    return o ? Number(o[1]) * 60 + Math.sign(Number(o[1])) * Number(o[2] ?? 0) : 0;
  };
  const guess = wall - offsetMin(wall) * 60_000;
  return wall - offsetMin(guess) * 60_000;
}

/** Fails closed: a missing or unrecognised value is not realtime. */
const isRealtime = (v: unknown) => v === true || v === 'true' || v === 'True';

export function normalize(rows: MartaRow[], fetched: number): LiveFeed {
  const byTrain = new Map<string, MartaRow[]>();
  for (const r of rows) {
    // Before grouping, so no position, timestamp or destination comes from a non-realtime row.
    if (!isRealtime(r.IS_REALTIME) || !r.TRAIN_ID || !r.LATITUDE || !r.LONGITUDE) continue;
    const list = byTrain.get(r.TRAIN_ID) ?? [];
    list.push(r);
    byTrain.set(r.TRAIN_ID, list);
  }
  const trains: LiveTrain[] = [];
  for (const [id, list] of byTrain) {
    const lat = Number(list[0].LATITUDE);
    const lon = Number(list[0].LONGITUDE);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat === 0) continue;
    const times = list.map((r) => parseEastern(r.EVENT_TIME)).filter((x): x is number => x != null);
    const next = [...list].sort((a, b) => Number(a.WAITING_SECONDS) - Number(b.WAITING_SECONDS))[0];
    trains.push({
      id: `marta:train:${id}`,
      line: list[0].LINE.toUpperCase(),
      direction: list[0].DIRECTION,
      destination: list[0].DESTINATION,
      lat,
      lon,
      // Never substitute fetch time: that would make stale positions look fresh.
      at: times.length ? Math.max(...times) : null,
      nextStation: next.STATION,
      nextInSec: Number(next.WAITING_SECONDS),
    });
  }
  trains.sort((a, b) => a.id.localeCompare(b.id));
  return { source: 'marta-rail-rt', fetched, trains };
}
