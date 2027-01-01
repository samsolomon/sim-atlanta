/**
 * The A2c detail panel: one slot on the right (a bottom sheet on phones) holding the selected
 * train or building, the Controls, the Key, or About & credits. The newer content replaces the older one, and a
 * back row ("‹ Northbound to North Springs") returns to it.
 *
 * The selection is the page's existing #card: main.ts still fills it and toggles its `hidden`
 * attribute, and the panel adopts it, so the Follow wiring stays where it is.
 */
import { eastRowsOn } from '../../city/stream/mode';
declare const __CITY_STRIP__: boolean;
declare const __CITY_STRIP_TEST__: boolean;

function buckheadTrafficNote() {
  if (typeof __CITY_STRIP__ === 'undefined' || !__CITY_STRIP__ ||
      typeof __CITY_STRIP_TEST__ === 'undefined' || !__CITY_STRIP_TEST__ ||
      new URLSearchParams(location.search).get('groundTraffic') !== '1') return '';
  return '<p class="a2-k-note">In Buckhead, cars, turns and signal timing are illustrative. Signal locations come from OpenStreetMap. Reported road counts guide traffic density.</p>';
}

/**
 * The east strip's Key and About text, only when the strip is on (the same condition City loads it
 * under), so a default visitor isn't told about places they can't see. Sources: docs/data-model.md,
 * the east rows' inputs.json and ground.json, and the landmark notes in docs/landmarks/.
 */
export function eastCopy(query: URLSearchParams) {
  if (!eastRowsOn(query)) return { key: '', about: '', credits: '' };
  const credit = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;
  return {
    key: `<p class="a2-k-note">On the eastern strip, in City view: outlines of streets and buildings are from OpenStreetMap. The ground and most building heights are inferred. Trail lamps, parked rail cars, containers and most night windows are illustrative. Parts not built in full draw as a coarser coloured version, or stay white until loaded.</p>`,
    about: `<p class="a2-h">The eastern strip</p>
      <p>In City view, the eastern strip takes its building outlines, streets, the Eastside Trail, rail lines and park water from OpenStreetMap. The ground, the height of the drawn track, and tree crowns’ places and sizes are inferred. Where OpenStreetMap gives a building’s height we use it; where it gives only a floor count, the height is inferred from that. Most others take an Overture Maps estimate from USGS lidar or Microsoft ML Buildings (inferred), and the rest a default height (illustrative).</p>
      <p>Places such as Ponce City Market and the Inman Park Village blocks are modelled from mapped outlines and photographs, so sizes not mapped or documented are estimates and most night lighting is illustrative. The trail’s lamps and painted panels, and the parked rail cars and containers in Hulsey yard, are illustrative. Parts not built in full draw as a coarser coloured version of the same data, or stay white until loaded.</p>`,
    credits: `${credit('OpenStreetMap, eastern strip', '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>: building outlines, streets, the trail, rail lines and water')}
        ${credit('Overture Maps, eastern strip', 'Building height estimates, release 2026-11-18.0')}
        ${credit('USGS', '3DEP 1 m elevation, the eastern strip’s ground (tiles <a href="https://prd-tnm.s3.us-west-2.amazonaws.com/StagedProducts/Elevation/1m/Projects/GA_Statewide_2018_B18_DRRA/metadata/USGS_1M_16_x74y374_GA_Statewide_2018_B18_DRRA.xml">x74y374</a> and <a href="https://prd-tnm.s3.us-west-2.amazonaws.com/StagedProducts/Elevation/1m/Projects/GA_Statewide_2018_B18_DRRA/metadata/USGS_1M_16_x74y375_GA_Statewide_2018_B18_DRRA.xml">x74y375</a>)')}
        ${credit('National Park Service', 'The <a href="https://npgallery.nps.gov/GetAsset/e6ea8468-be89-4793-905c-317118b0e59e">National Register nomination</a> for Ponce City Market')}`,
  };
}

const SVG = (body: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const X = SVG('<path d="M6 6l12 12M18 6L6 18"/>');
const BACK = SVG('<path d="M15 6l-6 6 6 6"/>');
const OUT = SVG('<path d="M7 17L17 7M9 7h8v8"/>');

type Id = 'selection' | 'controls' | 'key' | 'about' | 'stops';
interface Entry { id: Id; node: HTMLElement; title(): string; full?: boolean }

const head = (title: string) =>
  `<div class="a2-panel-head"><h2>${title}</h2><button type="button" class="a2-x" data-close aria-label="Close">${X}</button></div>`;

// The Map's train capsule (map/trains.ts), turned to point right.
const CAPSULE = 'M12 1Q22 6 22 16V55Q22 62 15 62H9Q2 62 2 55V16Q2 6 12 1Z';
const trainSwatch = (body: string) =>
  `<svg class="a2-train" viewBox="-2 -2 68 28" aria-hidden="true"><g transform="translate(64 0) rotate(90)">${body}</g></svg>`;

/** What solid and outlined trains mean on the 2D Map. Only MARTA rail has a live train feed
 * (core/trains.ts); the City view draws outlines for something else, so the rows name the Map. */
export function trainRows(): string {
  const row = (swatch: string, name: string, small: string) =>
    `<div class="a2-k">${swatch}<span>${name}<small>${small}</small></span></div>`;
  const solid = trainSwatch(`<path d="${CAPSULE}" fill="var(--city-rail)"/>`);
  const outlined = trainSwatch(`<clipPath id="a2-capsule"><path d="${CAPSULE}"/></clipPath>
    <path d="${CAPSULE}" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
    <path d="${CAPSULE}" fill="none" stroke="var(--city-rail)" stroke-width="10" stroke-linejoin="round" clip-path="url(#a2-capsule)"/>`);
  return `<p class="a2-h">Trains on the Map</p>
    ${row(solid, 'Solid: live feed', 'MARTA rail only, at the present time, drawn from its recent reports')}
    ${row(outlined, 'Outlined: timetable', 'The streetcar and Crescent always, and MARTA rail on a changed clock or without the live feed. Past a timetable’s last date, its last week repeats (inferred)')}`;
}

const ROBOTAXI_NOTE = '<p class="a2-k-note">Illustrative robotaxi · simulated vehicle and route.</p>';

function keyNode(): HTMLElement {
  const east = eastCopy(new URLSearchParams(location.search));
  const n = document.createElement('div');
  n.className = 'a2-key-body';
  const swatch = (c: string, name: string, small: string) =>
    `<div class="a2-k"><span class="a2-sw" style="background:var(${c})"></span><span>${name}<small>${small}</small></span></div>`;
  const tier = (t: string, d: string) => `<div class="a2-k"><span class="a2-tier-label">${t}</span><span>${d}</span></div>`;
  n.innerHTML = `${head('Key')}
    <p class="a2-h">Colour means the kind of service</p>
    ${swatch('--city-rail', 'City rail', 'MARTA trains and the streetcar')}
    ${swatch('--intercity', 'Intercity', 'Amtrak’s Crescent')}
    ${swatch('--freight', 'Freight', 'Freight railroads, simulated')}
    ${swatch('--bus', 'Bus', 'MARTA live locations and timetable positions')}
    <div class="a2-sep a2-k-sep"></div>
    ${trainRows()}
    <div class="a2-sep a2-k-sep"></div>
    <p class="a2-h">Confidence</p>
    ${tier('Live', 'Real-time feed, moments ago')}
    ${tier('Scheduled', 'From a published timetable, including assigned bus stops and times')}
    <p class="a2-k-note">Lindbergh bus bay positions come from MARTA stop coordinates. City estimates the bus alignment on the drawn loop.</p>
    ${tier('Reported', 'Filed by an operator or agency, such as a crossing’s daily trains')}
    ${tier('Inferred', 'Filled in from nearby reports, modelled current conditions, or an expired timetable repeated')}
    ${tier('Illustrative', 'Typical, not observed')}
    <p class="a2-k-note">Labels appear on what you select and in the corner (Live, Timetable, or Inferred once a timetable has expired). The sky and temperature at the present are modelled current conditions from Open-Meteo, not a station reading; they show only at the real present and vanish if the feed is down or old. Scenery carries none: the sky away from the present, trees, building heights, crowds and road traffic are drawn to look right, not measured. Under ground, the depth of a train's tunnel and the layout of its station platforms are estimated.</p>
    <p class="a2-k-note">In City view, trees, lawns and light follow the season of the date on the clock, or the one picked in Time &amp; weather, which leaves the clock, weather and trains alone. Season dates are estimates. Which trees blossom in spring is illustrative. Holiday lights and yard decorations, from late November to 31 December, are invented (illustrative).</p>${ROBOTAXI_NOTE}${buckheadTrafficNote()}${east.key}`;
  return n;
}

/** "Built by Sam Solomon ↗" with X and Instagram, shared by About and the menu. */
export const BYLINE = `<a class="a2-by" href="https://solomon.io">Built by Sam Solomon${OUT}</a>
      <a class="a2-social" href="https://x.com/samuelrsolomon" aria-label="Sam Solomon on X"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.59l5.24 6.93zM17.61 20.64h2.04L6.49 3.24H4.3z"/></svg></a>
      <a class="a2-social" href="https://www.instagram.com/samuelrsolomon" aria-label="Sam Solomon on Instagram"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.5"/><circle cx="16.8" cy="7.2" r=".6" fill="currentColor"/></svg></a>`;

function aboutNode(): HTMLElement {
  const east = eastCopy(new URLSearchParams(location.search));
  const n = document.createElement('div');
  n.className = 'a2-about';
  const credit = (k: string, v: string) => `<dt>${k}</dt><dd>${v}</dd>`;
  n.innerHTML = `${head('About Sim Atlanta')}
    <div class="a2-about-body">
      <p class="a2-lede">A miniature city you can watch: MARTA trains and buses where they really are, traffic as it usually runs at this hour, and the sky Atlanta has right now.</p>
      <p class="a2-h">What you’re looking at</p>
      <p>The City view is a hand-built model of downtown, drawn like a tabletop diorama. The Map view zooms out to the region’s rail: subway, streetcar, Amtrak and the freight lines that cross the state. Both show the same moment, Atlanta time.</p>
      <p class="a2-quiet">Nothing here is for planning a trip. It’s a window, not a timetable.</p>
      <p class="a2-h">How true is it?</p>
      <p>Select a train, bus or freight train and every fact on its card carries a label for how much we know: live, scheduled, reported, inferred or illustrative. The corner says Live only when the clock shows the real present and MARTA’s feed is up. Otherwise it says Timetable while a published timetable covers the moment, and Inferred past a timetable’s last date, when we repeat its last published week.</p>
      <p>The sky and temperature at the present are modelled current conditions from Open-Meteo, not a station reading (inferred); they show only at the real present and vanish if the feed is down or an hour old. Scenery carries no label. The sky away from the present, trees and their species, building heights, landscaping, street and park lamps, walkers, road traffic and the timing of traffic signals are illustrative or inferred: drawn to look right, not measured. Lightning in a storm flashes at invented times and places. People in parks come and go on an invented pattern by hour, day, season and the sky on screen. Freight train movements are simulated. A train out of sight under ground draws as an outline from its live or timetable position; while it calls at a station, a timetable train is drawn along that station's platform. How deep its tunnel runs and how the platforms lie are estimated from MARTA and OpenStreetMap sources.</p>
      <p>In City view, trees, lawns and light follow the season of the date on the clock, or the one picked in Time &amp; weather, which leaves the clock, weather and trains alone. Season dates are estimates. Which trees blossom in spring is illustrative. Holiday lights and yard decorations, from late November to 31 December, are invented (illustrative).</p>${ROBOTAXI_NOTE}${buckheadTrafficNote()}${east.about && `
      ${east.about}`}
      <p class="a2-h">Credits</p>
      <dl class="a2-credits">
        ${credit('MARTA', 'Live rail and bus positions, and the rail timetable (GTFS)')}
        ${credit('Amtrak', 'Intercity timetable (GTFS)')}
        ${credit('FRA &amp; BTS', 'The national rail network and grade crossings')}
        ${credit('Overture Maps', 'Building footprints and heights, streets and track for the City view')}
        ${credit('OpenStreetMap', '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. City uses directed motorway ways for the Downtown Connector.')}
        ${credit('OpenFreeMap', 'Basemap tiles, <a href="https://openmaptiles.org/">OpenMapTiles</a> schema')}
        ${credit('Open-Meteo', 'Modelled current conditions for Atlanta: the sky and temperature at the present')}
        ${credit('City of Atlanta &amp; Georgia Tech', 'The <a href="https://geospatial.gatech.edu/AtlantaUTC/">2023 urban tree canopy study</a>')}
        ${credit('Meta &amp; WRI', 'The <a href="https://registry.opendata.aws/dataforgood-fb-forests/">1 m canopy height map</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>')}
        ${credit('FHWA', 'HPMS road volumes and TMAS hourly counts')}
        ${credit('City of Atlanta', 'Neighbourhood boundaries, for the place name in the corner')}${east.credits && `
        ${east.credits}`}
      </dl>
      <p class="a2-quiet">An unofficial project, not affiliated with MARTA, Amtrak or the City of Atlanta. Vehicles use real livery colours but no operator logos. Free to use, no ads, no tracking.</p>
    </div>
    <div class="a2-about-foot">${BYLINE}</div>`;
  return n;
}

export interface PanelHooks {
  /** The selected train's stops ahead, as HTML, or null when there's no list. */
  allStops?(): string | null;
  /** Open the share panel (the card's Share button). */
  share?(): void;
  /** The controls list for the view and input on screen, as HTML. */
  controls?(): string;
}

export function createDetailPanel(hooks: PanelHooks = {}) {
  const host = document.createElement('aside');
  host.className = 'a2-panel a2-g a2-long';
  host.hidden = true;
  host.setAttribute('aria-label', 'Details');
  const grab = document.createElement('span');
  grab.className = 'a2-grab';
  grab.setAttribute('aria-hidden', 'true');
  const backRow = document.createElement('button');
  backRow.type = 'button';
  backRow.className = 'a2-backrow';
  backRow.hidden = true;
  const body = document.createElement('div');
  body.className = 'a2-panel-body';
  host.append(grab, backRow, body);

  const card = document.getElementById('card')!;
  const cardClose = card.querySelector<HTMLButtonElement>('.close')!;
  cardClose.innerHTML = X;
  cardClose.classList.add('a2-x');
  const entries: Record<Id, Entry> = {
    selection: { id: 'selection', node: card, title: () => card.querySelector('h2')?.textContent?.trim() || 'Selection' },
    controls: { id: 'controls', node: document.createElement('div'), title: () => 'Controls' },
    key: { id: 'key', node: keyNode(), title: () => 'Key' },
    about: { id: 'about', node: aboutNode(), title: () => 'About & credits', full: true },
    stops: { id: 'stops', node: document.createElement('div'), title: () => 'All stops' },
  };
  entries.stops.node.className = 'a2-stops-body';
  entries.controls.node.className = 'a2-controls-body';
  entries.controls.node.innerHTML = `${head('Controls')}<div></div>`;
  const renderControls = () => { entries.controls.node.lastElementChild!.innerHTML = hooks.controls?.() ?? ''; };
  // Share sits beside Follow (or alone when Follow isn't offered), as on the A2c-desktop board.
  const actions = document.createElement('div');
  actions.className = 'a2-card-actions';
  actions.innerHTML = '<button type="button" class="a2-btn" data-card-share>Share</button>';
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'a2-btn a2-more';
  more.textContent = 'More ⌃';
  more.setAttribute('aria-controls', 'card-content');
  actions.append(more);
  card.append(actions);
  const setExpanded = (expanded: boolean) => {
    host.classList.toggle('a2-expanded', expanded);
    more.setAttribute('aria-expanded', String(expanded));
    more.textContent = expanded ? 'Less ⌄' : 'More ⌃';
  };
  more.onclick = () => setExpanded(!host.classList.contains('a2-expanded'));
  let swipe: { x: number; y: number } | null = null;
  host.addEventListener('touchstart', event => {
    const content = card.querySelector('#card-content');
    const item = event.touches[0];
    swipe = event.touches.length === 1 && host.classList.contains('a2-selection')
      && (!(content?.contains(event.target as Node)) || content.scrollTop <= 0)
      ? { x: item.clientX, y: item.clientY } : null;
  }, { passive: true });
  host.addEventListener('touchcancel', () => { swipe = null; });
  host.addEventListener('touchend', event => {
    if (!swipe) return;
    const touch = event.changedTouches[0];
    const dy = touch.clientY - swipe.y;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(touch.clientX - swipe.x)) setExpanded(dy < 0);
    swipe = null;
  }, { passive: true });
  actions.querySelector('[data-card-share]')!.addEventListener('click', (e) => {
    e.stopPropagation(); // the share panel it opens would otherwise see an outside click
    hooks.share?.();
  });
  const renderStops = () => {
    const html = hooks.allStops?.();
    if (!html) return false;
    const scroll = body.scrollTop;
    entries.stops.node.innerHTML = `${head('All stops')}${html}`;
    entries.stops.node.querySelector('[data-close]')?.addEventListener('click', () => close());
    body.scrollTop = scroll;
    return true;
  };
  card.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('[data-all-stops]') || !renderStops()) return;
    show('stops');
    entries.stops.node.querySelector<HTMLElement>('[data-close]')?.focus();
  });
  // The list counts down like the card it came from.
  setInterval(() => { if (current() === entries.stops && !renderStops()) back(); }, 1000);
  /** All stops belongs to the selection it was opened from. */
  const dropStops = () => {
    const at = stack.indexOf(entries.stops);
    if (at >= 0) stack.splice(at, 1);
  };
  for (const e of Object.values(entries)) {
    e.node.classList.add('a2-entry');
    body.append(e.node);
    e.node.querySelector('[data-close]')?.addEventListener('click', () => close());
  }
  const stack: Entry[] = [];
  const current = () => stack[stack.length - 1];

  function render() {
    const cur = current();
    host.hidden = !cur;
    host.classList.toggle('a2-selection', cur?.id === 'selection');
    for (const e of Object.values(entries)) e.node.classList.toggle('a2-shown', e === cur);
    host.classList.toggle('a2-full', !!cur?.full);
    host.setAttribute('aria-label', cur ? cur.title() : 'Details');
    const prev = stack[stack.length - 2];
    backRow.hidden = !prev;
    if (prev) {
      // The title comes from feed text (a headsign): set it as text, never as markup.
      const accent = prev.id === 'selection' ? card.querySelector<HTMLElement>('.a2-svc')?.style.background : '';
      const swatch = document.createElement('span');
      swatch.className = 'a2-back-swatch';
      swatch.style.background = accent ?? '';
      const label = document.createElement('span');
      label.textContent = prev.title();
      backRow.innerHTML = BACK;
      backRow.append(...(accent ? [swatch] : []), label);
      backRow.setAttribute('aria-label', `Back to ${prev.title()}`);
    }
    if (cur) body.scrollTop = 0;
  }
  function show(id: Id) {
    const e = entries[id];
    const at = stack.indexOf(e);
    if (at >= 0) stack.splice(at, 1);
    stack.push(e);
    render();
  }
  function back() {
    stack.pop();
    render();
    backRow.hidden ? (host.querySelector<HTMLElement>('[data-close], .close') ?? host).focus() : backRow.focus();
  }
  /** Close everything; a selection underneath is released through the page's own close. */
  function close() {
    const hadSelection = stack.includes(entries.selection);
    stack.length = 0;
    render();
    if (hadSelection && !card.hidden) cardClose.click();
  }
  backRow.addEventListener('click', back);

  // Follow the page's card: a new selection becomes the newest content; hidden → it leaves the stack.
  card.addEventListener('a2-select', () => {
    dropStops();
    setExpanded(false);
    show('selection');
  });
  // The selection's own text changes under Key or About (a train ends its trip): keep the back row true.
  new MutationObserver(() => {
    if (!backRow.hidden && stack[stack.length - 2] === entries.selection) render();
  }).observe(card.querySelector('#card-content') ?? card, { childList: true, subtree: true, characterData: true });
  new MutationObserver(() => {
    if (!card.hidden) {
      if (!stack.includes(entries.selection)) show('selection');
    } else {
      const at = stack.indexOf(entries.selection);
      if (at >= 0) {
        stack.splice(at, 1);
        dropStops();
        render();
      }
    }
  }).observe(card, { attributes: true, attributeFilter: ['hidden'] });
  if (!card.hidden) show('selection');

  return {
    host,
    show(id: 'controls' | 'key' | 'about') {
      if (id === 'controls') renderControls();
      show(id);
      host.querySelector<HTMLElement>('.a2-shown [data-close]')?.focus();
    },
    /** Escape: step back from Key or About; a selection is left to the page's own handler. */
    escape(): boolean {
      const cur = current();
      if (!cur || cur.id === 'selection') return false;
      if (stack.length > 1) back();
      else close();
      return true;
    },
    /** The view changed: an open or stacked Controls list follows it. */
    refresh: renderControls,
    get open() {
      return !host.hidden;
    },
  };
}
