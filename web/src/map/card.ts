import type { TimetableFile, BusState, CrossingProps, Route, Stop, Tier, TrackArcProps, TrainState, VehicleType } from '../model/types';
import { MODE_COLOR, routeColor } from './layers';
import { RESERVE_DELAY_MS } from '../live/motion';
import { projectionText } from '../ui/status';
import { PUBLIC_TERMINAL_ID_MARKER, type Turnback } from '../sched/turnback';

declare const __CITY_STRIP__: boolean;

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const TIER_LABEL: Record<Tier, string> = {
  live: 'Live',
  scheduled: 'Scheduled · not live',
  reported: 'Reported average',
  inferred: 'Inferred',
  illustrative: 'Illustrative',
};

export const chip = (t: Tier, text = TIER_LABEL[t]) => `<span class="chip ${t}">${esc(text)}</span>`;

const titleCase = (s: string) =>
  s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Ns|Csx|Csxt|Rr|Sr|Us)\b/g, (m) => m.toUpperCase());

const OWNERS: Record<string, string> = { NS: 'Norfolk Southern', CSXT: 'CSX', GFRR: 'Georgia & Florida', GC: 'Georgia Central', GSWR: 'Georgia Southwestern', HOG: 'Heart of Georgia', GNRR: 'Georgia Northeastern', AMTK: 'Amtrak' };

/** "RED SOUTHBOUND TO AIRPORT STATION" → "Airport"; "Lakewood-Ft Mcpherson Station" → "Lakewood-Ft Mcpherson". */
export const place = (s: string) => titleCase(s.replace(/^.*\bto\s+/i, '').replace(/\s+station\b.*$/i, ''));

export function stationLabel(stop: Stop) {
  return place(stop.name) + (stop.id.startsWith('amtrak:') ? ' (Amtrak)' : '');
}

/** Search keeps one result per name. Include the other platforms at this station, even
 * when separate directions and lines use different stop IDs (four at Five Points). */
export function stationCard(hit: Pick<Stop, 'name' | 'lon' | 'lat'>, stops: Stop[], routes: Route[], timetable: TimetableFile) {
  const platforms = new Set(stops.filter(s => stationLabel(s) === hit.name &&
    Math.hypot((s.lon - hit.lon) * 92600, (s.lat - hit.lat) * 111200) < 250).map(s => s.id));
  const served = new Set<string>();
  for (const table of timetable.timetables) {
    for (const pattern of table.patterns) {
      if (pattern.stops.some(id => platforms.has(id))) served.add(pattern.routeId);
    }
  }
  const riderOrder = ['RED', 'GOLD', 'BLUE', 'GREEN'];
  const rank = (route: Route) => {
    const i = riderOrder.indexOf(route.shortName.toUpperCase());
    return i < 0 ? riderOrder.length : i;
  };
  const lines = routes.filter(r => served.has(r.id))
    .sort((a, b) => rank(a) - rank(b))
    .map(r => titleCase(r.longName || r.shortName));
  return `<h2>${esc(hit.name)}</h2>
    <p class="sub">${lines.length ? esc(lines.join(' · ')) : 'Station'}</p>`;
}

const turnbackTitle = (station: string) => `Turning back at ${place(station)}`;
const turnbackEstimate = 'Estimated movement between timetable trips';
export const turnbackWaitingCard = (station: string, message: string) =>
  `<h2>${esc(turnbackTitle(station))}</h2>
   <p class="sub">${esc(message)}</p>
   <dl class="a2-facts">
     <div class="a2-row-fact"><dt>Position</dt><dd>${turnbackEstimate} ${chip('inferred')}</dd></div>
   </dl>`;

export function pendingTurnbackCard(turn: Turnback, stops: ReadonlyMap<string, Stop>, message: string) {
  const station = turn.arrival.stopId && stops.get(turn.arrival.stopId)?.name;
  if (station && turn.departure) return turnbackWaitingCard(station, message);
}

const ago = (ms: number, now = Date.now()) => {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  return s < 90 ? `${s} s ago` : `${Math.round(s / 60)} min ago`;
};

const TIER_WORD: Record<Tier, string> = { live: 'Live', scheduled: 'Scheduled', reported: 'Reported', inferred: 'Inferred', illustrative: 'Illustrative' };
const SERVICE: Record<string, string> = { heavy_rail: 'City rail', light_rail: 'City rail', streetcar: 'City rail', intercity: 'Intercity', freight: 'Freight', bus: 'Bus' };

/** "RED SOUTHBOUND TO AIRPORT STATION" → "Southbound to Airport"; no direction → "To Airport". */
export const destination = (headsign: string, lastStopName?: string) => {
  const text = headsign.trim();
  const dir = text.match(/\b(north|south|east|west)bound\b/i)?.[0];
  const noDestination = /\bto$/i.test(text) || (dir && text.endsWith(dir) && !/\bto\s/i.test(text));
  const name = (noDestination ? '' : place(text).trim()) || place(lastStopName ?? '').trim();
  if (!name) return 'Destination unavailable';
  return `${dir ? `${dir.charAt(0).toUpperCase()}${dir.slice(1).toLowerCase()} to` : 'To'} ${name}`;
};

/** City can infer the tapped car's track alignment or its berth at Brookwood.
 * Tier words live on cards, never as ambient scene notes (#231). */
export interface DrawnAt { inferredTrack?: boolean; inferredBerth?: boolean }
// These rows sit under Position and describe City's drawing, not where the train was reported or
// timetabled to be, so their inferred chips don't contradict a Scheduled Position.
const drawnRows = (city: boolean, drawn: DrawnAt, row: (k: string, v: string) => string) =>
  (city && drawn.inferredBerth ? row('Drawn berth', `Brookwood Main 1 beside the island; the timetable names no track ${chip('inferred', 'inferred berth')}`) : '') +
  (city && drawn.inferredTrack ? row('Drawn track', `Estimated alignment ${chip('inferred', 'inferred track')}`) : '');

/** The chip for a crossing, freight or bus fact, worded as on train cards.
 * No tier in the data, no chip: the view never guesses one. */
const tierChip = (t: Tier | null | undefined) => (t ? ` ${chip(t, TIER_WORD[t])}` : '');
/** A row in those cards' two-column list, which a phone's half sheet shows in full. */
const fact = (k: string, v: string, tier?: Tier | null, cls = '') => {
  const c = cls && ` class="${cls}"`;
  return `<dt${c}>${esc(k)}</dt><dd${c}>${v}${tierChip(tier)}</dd>`;
};

export function crossingCard(p: CrossingProps) {
  // MapLibre drops null properties from a clicked feature, so test for absent as well as null.
  const counts = p.dayTrains == null || p.nightTrains == null
    ? fact('Trains / day', 'Not reported')
    : fact('Trains / day', `<b>~${p.dayTrains + p.nightTrains}</b>`, p.trainsTier) + fact('Day · night', `${p.dayTrains} · ${p.nightTrains}`, p.trainsTier);
  const kind = p.position === 'At Grade' ? 'Street-level crossing' : p.position === 'RR Under' ? 'Rail passes under the road' : 'Rail passes over the road';
  return `
    <h2>${esc(titleCase(p.street || 'Crossing'))}</h2>
    <p class="sub">${esc(titleCase(p.city))} · ${esc(kind)}</p>
    <dl>
      ${counts}
      ${p.passengerTrains ? fact('Passenger', `${p.passengerTrains} / day`, p.passengerTier) : ''}
      ${p.maxSpeedMph ? fact('Track speed', `up to ${p.maxSpeedMph} mph`, p.maxSpeedTier) : ''}
      ${fact('Railroad', esc(p.railroad), p.railroadTier)}
      ${fact('FRA ID', esc(p.id.split(':').pop()))}
    </dl>
    <p class="tip">${p.dayTrains == null ? 'No daily train count is on file.' : 'A railroad-reported daily average, not a live count.'} Watch from a safe public spot, well back from the tracks.</p>`;
}

const NET: Record<string, string> = {
  M: 'Main line',
  S: 'Passing siding',
  I: 'Industrial lead',
  O: 'Minor industrial track',
  Y: 'Yard track',
  F: 'Ferry connection',
};

export function freightCard(p: TrackArcProps) {
  const owner = OWNERS[p.owner] ?? p.owner ?? 'Unknown';
  const rights = p.rights.map((r) => OWNERS[r] ?? r).join(', ');
  const tpd =
    p.tpd == null
      ? fact('Trains / day', 'Unknown: no reported crossing on this track')
      : fact('Trains / day', `<b>~${p.tpd}</b>${p.tpdTier === 'inferred' ? ' from nearby track' : ''}`, p.tpdTier);
  return `
    <h2>${esc(owner)}</h2>
    <p class="sub">${esc([NET[p.net] ?? 'Freight track', p.subdiv && titleCase(p.subdiv)].filter(Boolean).join(' · '))}</p>
    <dl>
      ${tpd}
      ${p.tracks ? fact('Tracks', String(p.tracks), p.tracksTier) : ''}
      ${rights ? fact('Also runs here', esc(rights), p.rightsTier) : ''}
    </dl>
    <p class="tip">No free live feed exists for freight trains, so this shows how busy the line usually is.</p>`;
}

function seeModel(id: string) {
  return `<a class="a2-allstops" data-see-model="${esc(id)}" href="?view=models&amp;model=${encodeURIComponent(id)}">See the model <span aria-hidden="true">›</span></a>`;
}

export function busCard(bus: BusState, now: number, model?: string, outage = false) {
  if (bus.timetable) {
    const name = bus.routeId?.value.slice('marta:route:'.length);
    const table = bus.timetable;
    const tier = bus.position.tier;
    const label = tier === 'inferred' ? 'Inferred' : 'Timetable';
    const badge = outage && table.inferredLayover && !table.projectedFrom ? chip('scheduled', 'Timetable') + ' ' + chip(tier, label) : chip(tier, label);
    const timing = table.inferredLayover ? 'Estimated layover between trips in the published block' : 'From the published timetable';
    const destination = table.destination ? fact('Destination', esc(table.destination.value), table.destination.tier) : '';
    const next = table.nextStop ? fact('Next stop', esc(table.nextStop.value), table.nextStop.tier) : '';
    return `<h2><span class="dot" style="background:${MODE_COLOR.bus}"></span>MARTA bus${name ? ' · Route ' + esc(name) : ''}</h2>
      <p class="sub">${badge}</p><dl>
      ${fact('Position', table.projectedFrom ? esc(projectionText(table.projectedFrom)) : timing)}
      ${destination}${next}
      ${model ? fact('City model', esc(model), 'illustrative') : ''}</dl>${model ? seeModel('xn40') : ''}`;
  }
  const name = bus.routeId?.value.slice('marta:route:'.length);
  return `<h2><span class="dot" style="background:${MODE_COLOR.bus}"></span>MARTA bus ${esc(bus.id.slice('marta:bus:'.length))}</h2>
    <p class="sub">${name ? 'Route ' + esc(name) + tierChip(bus.routeId?.tier) : 'Route unavailable'}</p>
    <dl>
      ${fact('Position', bus.at === null ? 'report time unknown' : 'reported ' + ago(bus.at, now), bus.position.tier, 'position-report')}
      ${model ? fact('City model', esc(model), 'illustrative') : ''}</dl>${model ? seeModel('xn40') : ''}`;
}

/** Lab entries for each look-alike lead unit, for "See the model". */
const LEAD_MODEL: Record<string, string> = {
  locomotive: 'cm44ac', locomotiveNs: 'cm44acNs', es44acNs: 'es44acNs', es44ah: 'es44ah', sd70ace: 'sd70ace', gp382: 'gp382',
};
const LEAD_NAME: Record<string, string> = {
  locomotive: 'GE/Wabtec CM44AC', locomotiveNs: 'GE AC44-type', es44acNs: 'GE ES44AC', es44ah: 'GE ES44AH', sd70ace: 'EMD SD70ACe', gp382: 'EMD GP38-2',
};

/** City freight: an illustrative passage. Railroad, consist and lead come from the passage record. */
export function cityFreightCard(hit: { line?: string; railroad?: 'csx' | 'ns'; consist?: string; lead?: string } = {}) {
  const line = hit.line ?? 'Atlanta Terminal Subdivision';
  const scheme = hit.railroad === 'ns' ? 'an NS-like scheme' : 'a CSX-like scheme';
  const lead = hit.lead && LEAD_NAME[hit.lead] ? `${LEAD_NAME[hit.lead]} lead in ${scheme}` : `Look-alike power in ${scheme}`;
  const consist = hit.consist ? `${hit.consist}. ${lead}` : lead;
  const row = (k: string, v: string) => `<div class="a2-row-fact"><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
  return `<p class="a2-kicker"><span class="a2-svc" style="background:${MODE_COLOR.freight}"></span>Freight · ${esc(line)}</p>
    <h2>Freight train</h2>
    <dl class="a2-facts">
      ${row('Position', `Simulated on the mapped track ${chip('illustrative')}`)}
      ${row('Timing', `A typical pattern, not a timetable ${chip('illustrative')}`)}
      ${row('Consist', `${esc(consist)}. Modelled for this passage ${chip('illustrative')}`)}
    </dl>${seeModel(LEAD_MODEL[hit.lead ?? ''] ?? (hit.railroad === 'ns' ? 'cm44acNs' : 'cm44ac'))}`;
}

export function armourYardCard(moving: boolean, cars: number) {
  const position = moving ? 'Shunting in the yard' : 'Parked in the yard';
  return `<h2>Armour Yard stock</h2>
    <dl class="a2-facts">
      ${fact('Position',position,'illustrative')}
      ${fact('Timing','Example yard activity','illustrative')}
      ${fact('Consist',cars+' CQ400 cars','illustrative')}
    </dl>${seeModel('cq400')}`;
}

/** The tier of a train's position: the card's Position row and the follow line both show this
 * chip, so they cannot disagree. It is not the source's tier: a live train on track is drawn
 * between reports, which is inferred. */
export function positionChip(t: TrainState): string {
  if (t.s.tier === 'live') {
    if (t.pathId) return chip('inferred', 'Inferred');
    return t.observedAt == null ? chip('reported', 'Reported') : chip('live', 'Live');
  }
  return t.projectedFrom ? chip('inferred', 'Inferred') : chip(t.s.tier, TIER_WORD[t.s.tier]);
}

/** The A2c detail panel's train card: service and line, destination, then one row per fact,
 * each with its own truth tier. */
export function trainCard(t: TrainState, route: Route | undefined, next: Stop | undefined, vt: VehicleType | undefined, city = false, drawn: DrawnAt = {}, lastStopName?: string) {
  const turnback = __CITY_STRIP__ || import.meta.env.MODE === 'test' || t.id.includes(PUBLIC_TERMINAL_ID_MARKER)
    ? t.turnback : undefined;
  const line = route?.mode === 'heavy_rail' ? `${route.operator ?? 'MARTA'} ${titleCase(route.shortName)} Line` : route?.longName ?? 'Train';
  const service = route ? SERVICE[route.mode] ?? 'Rail' : 'Rail';
  const swatch = route ? MODE_COLOR[route.mode] : '#495057';
  const live = t.s.tier === 'live';
  let title = destination(t.headsign, lastStopName);
  if (turnback === 'matched') title = route?.mode === 'streetcar' ? `Waiting at ${place(t.headsign)}` : turnbackTitle(t.headsign);
  if (turnback === 'exit' && route?.mode === 'streetcar') title = `Leaving ${place(t.headsign)}`;
  const report = [route?.operator, t.observedAt == null ? 'report time unknown' : `reported ${ago(t.observedAt)}`].filter(Boolean).join(' · ');
  const name = t.nextStopName ?? next?.name;
  const eta = t.nextInSec != null ? ` · ${t.nextInSec < 60 ? 'arriving' : `${Math.round(t.nextInSec / 60)} min`}` : '';
  let units = '';
  if (city && t.routeId === 'amtrak:route:Crescent') units = 'Two locomotives, three coaches, café, diner, sleeper and baggage-dorm';
  else if (vt) units = route?.mode === 'heavy_rail' ? `${vt.typicalUnits}` : `${vt.typicalUnits} × ${vt.name}`;
  const row = (k: string, v: string) => `<div class="a2-row-fact"><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
  const model = ({ 'marta:vt:heavy-rail': 'cq400', 'marta:vt:streetcar': 's70', 'amtrak:vt:long-distance': 'crescent' } as Record<string, string>)[t.vehicleType];
  return `
    <p class="a2-kicker"><span class="a2-svc" style="background:${esc(swatch)}"></span>${esc(service)} · ${esc(line)}${route ? `<span class="dot" style="background:${esc(routeColor(route))}"></span>` : ''}</p>
    <h2>${esc(title)}</h2>
    <dl class="a2-facts">
      ${name ? row(live && t.nextInSec != null ? 'Next arrival' : 'Next stop', `<strong>${esc(place(name))}${eta}</strong> ${chip(t.s.tier, TIER_WORD[t.s.tier])}`) : ''}
      ${units ? row(route?.mode === 'heavy_rail' ? 'Cars' : 'Consist', `${esc(units)} ${chip('illustrative')}`) : ''}
      ${live
        ? row('Position', t.pathId
          // Playback runs RESERVE_DELAY_MS behind the newest fix (live/motion.ts): the report age is the newest one's.
          ? `Placed between reports, about ${Math.round(RESERVE_DELAY_MS / 1000)} s behind the latest · ${esc(report)} ${positionChip(t)}`
          : `Last reported location · ${esc(report)} ${positionChip(t)}`)
        : turnback
          ? row('Position', `${turnback === 'matched' ? turnbackEstimate : 'Estimated exit after the last scheduled stop'} ${positionChip(t)}${t.projectedFrom ? `<br>${esc(projectionText(t.projectedFrom))}` : ''}`)
          : t.projectedFrom
            ? row('Position', `${esc(projectionText(t.projectedFrom))} ${positionChip(t)}`)
            : row('Position', `Timetable; delays not shown ${positionChip(t)}`)}
      ${drawnRows(city, drawn, row)}
    </dl>
    ${t.nextStop || t.nextStopName ? `<button type="button" class="a2-allstops" data-all-stops>All stops<span aria-hidden="true">›</span></button>` : ''}
    ${model ? seeModel(model) : ''}`;
}

/** The A2c "All stops" list. Its times come from the same source as the Next stop row they
 * repeat, so the note's chip is that row's. A live train's later stops have no prediction: the
 * list is timetable order only, untimed and unchipped. */
export function allStopsHTML(t: TrainState, stops: readonly { name: string; inSec: number | null }[]): string {
  const timed = stops.some((s) => s.inSec != null);
  const note = timed
    ? `${chip(t.s.tier, TIER_WORD[t.s.tier])} ${t.s.tier === 'inferred'
      ? 'Times repeat the last published timetable; service may have changed since.'
      : 'Times from the published timetable; a delayed train will be later.'}`
    : 'The live feed predicts only the next stop; the rest follow in timetable order, without times.';
  const rows = stops.map((s) => `<li><span>${esc(s.name)}</span>${s.inSec == null ? '' : `<span>${s.inSec < 60 ? 'arriving' : `${Math.round(s.inSec / 60)} min`}</span>`}</li>`).join('');
  return `<p class="a2-stops-note">${note}</p><ol class="a2-stops">${rows}</ol>`;
}
