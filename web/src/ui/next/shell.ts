/**
 * The A2c shell (behind ?ui=next until it replaces ui/shell.ts). Four fixed glass places,
 * 8 px from the edges, the same in every view:
 *   - top-left: the subject card (place, time and weather, confidence line), notices under it
 *   - bottom-left: the app bar (menu, Map · City · Models)
 *   - right: the detail panel (#card, positioned by next.css)
 *   - bottom-right: the camera column (compass, zoom); on phones it moves top-right
 * Plus the OpenStreetMap credit line (persistent on Map, fading in City) and a controls flash on load. See docs/ui-controls-brief.md.
 */
import './next.css';
import type { AtmosphereOverride } from '../../core/atmosphere';
import { parseSeason, seasonChoice } from '../../landscape/season';
import { fetchLive, weatherFresh, type Weather } from '../../core/weather';
import { findPlaces, loadPlaces, cardPlaceAt } from '../../core/places';
import { search as searchAll, type Hit } from '../../core/search';
import { sunPosition } from '../../vignette/time';
import { ICON, weatherIcon } from '../icons';
import { parseWeather, WEATHER_CHOICES, WEATHER_SETTINGS, type WeatherChoice } from '../weather-choice';
import { cameraKey, createKeyboard } from '../keyboard';
import { createRadio, type Radio } from './radio';
import { createSearchKeys } from './search-keys';
import { closeOnOutsidePress } from './outside-press';
import type { StationsFile } from './radio-plan';
import { BYLINE, createDetailPanel } from './panel';
import { atlantaDate, confidence, confidenceWords, feedNotice, frozenTrains, sameTimeOnDate, timeOfDayOn, controlsHTML, placeLabel, SLIDER_MIN, sliderValue, skyLabel, type View } from '../status';
import { clock } from '../../core/clock';
import { shareUrl, sharePlace } from '../share';
import type { ShellApi, ShellOptions } from '../shell-api';

declare const __CITY_STRIP__: boolean;
const TZ = 'America/New_York';
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const hourFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
/** Fractional hour of a moment in Atlanta, e.g. 22.5 for 10:30 PM. */
function atlantaHour(d: Date): number {
  const p = hourFmt.formatToParts(d);
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return (n('hour') % 24) + n('minute') / 60;
}
const FLASH_HOLD_MS = 4000;
const FLASH_FADE_MS = 600; // matches .a2-flash in next.css
const SITE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const dayTimeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'short', day: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric' });
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

const SVG = (body: string, box = 24) =>
  `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const CARET = SVG('<path d="M6 9l6 6 6-6"/>');
// The ring stays put; the needle is its own SVG on its own compositor layer, turned by a CSS
// transform, so a turning camera never repaints or re-rasters the compass.
const COMPASS = `<span class="a2-needle" aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="1.2"/></svg><svg viewBox="0 0 32 32" class="a2-needle-turn"><text x="16" y="10" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor">N</text><path d="M16 11l3.2 11h-6.4z" class="a2-north"/><path d="M16 27l3.2-11h-6.4z" fill="currentColor" opacity=".55"/></svg></span>`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.innerHTML = html;
  return e;
}

/** Set text only when it differs, so a periodic refresh doesn't invalidate style for nothing. */
function setText(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}


const WEATHER_GLYPH: Record<WeatherChoice, string> = {
  Auto: '<span class="a2-wx-auto" aria-hidden="true">A</span>', Clear: ICON.sun, Overcast: ICON.cloud,
  Rain: ICON.cloudRain, Fog: ICON.cloudFog, Storm: ICON.cloudLightning, Snow: ICON.cloudSnow,
};

export function createShellNext(o: ShellOptions): ShellApi {
  let view = o.view;
  let mapMode: View = new URL(location.href).searchParams.get('view') === 'models' ? 'city' : view;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');

  // ---- subject card (top-left) ------------------------------------------------------------
  const subject = el('section', { class: 'a2-subject a2-g', 'aria-label': 'Place and time' });
  const open = el('button', { type: 'button', class: 'a2-subject-open', 'aria-expanded': 'false', 'aria-controls': 'a2-time' });
  const place = el('span', { class: 'a2-place' }, 'Atlanta');
  const line = el('span', { class: 'a2-line' });
  const time = el('span', { class: 'a2-time' });
  const timeText = el('span');
  time.append(timeText);
  // The current temperature: the same Open-Meteo reading as the sky beside it, so it shows and hides with it.
  const temp = el('span', { class: 'a2-temp', hidden: '' });
  const wx = el('span', { class: 'a2-wx' });
  const wxIcon = el('span', { class: 'a2-wx-icon', 'aria-hidden': 'true' });
  const wxText = el('span');
  wx.append(wxIcon, wxText);
  line.append(time, temp, wx);
  open.append(el('span', { class: 'a2-eyebrow' }, 'Atlanta'), place, line,
    el('span', { class: 'a2-caret', 'aria-hidden': 'true' }, CARET));
  const tier = el('span', { class: 'a2-tier' });
  const tierDot = el('span', { class: 'a2-dot', 'aria-hidden': 'true' });
  const tierText = el('span');
  const tierDate = el('span', { class: 'a2-tier-date' });
  const nowBtn = el('button', { type: 'button', class: 'a2-link' }, 'Now');
  nowBtn.setAttribute('aria-label', 'Back to now');
  tier.append(tierDot, tierText, tierDate, nowBtn);
  subject.append(open, tier);

  // ---- Time & weather: inside the card on desktop, a bottom sheet on phones ------------------
  const panel = el('section', { class: 'a2-timepanel', id: 'a2-time', hidden: '', 'aria-label': 'Time and weather' });
  panel.innerHTML = `
    <div class="a2-sheet-head"><span class="a2-grab" aria-hidden="true"></span><h2>Time &amp; weather</h2>
      <button type="button" class="a2-close" aria-label="Close">${SVG('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
    <div class="a2-h a2-time-head"><span class="a2-h-label">Time</span>
      <label class="a2-date">${SVG('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>')}<span class="a2-date-text"></span><span class="a2-date-time"></span>
        <input type="date" class="a2-date-input" aria-label="Date"></label>
      <span class="a2-anchor-phone"></span></div>
    <div class="a2-slider"><span class="a2-now-tick" aria-hidden="true"></span>
      <input type="range" class="a2-range" min="${-SLIDER_MIN}" max="${SLIDER_MIN}" step="5" value="0" aria-label="Time, 12 hours either side"></div>
    <div class="a2-scale" aria-hidden="true"><span>−12 h</span><span class="a2-anchor"></span><span>+12 h</span></div>
    <p class="a2-h">Speed</p>
    <div class="a2-seg2" role="group" aria-label="Speed">
      <button type="button" data-speed="0" aria-label="Pause">${SVG('<path d="M8 5v14M16 5v14"/>')}</button>
      <button type="button" data-speed="1">1×</button><button type="button" data-speed="30">30×</button>
      <button type="button" class="a2-speed-custom" aria-pressed="true" hidden></button></div>
    <p class="a2-h">Weather · <span class="a2-wx-name"></span></p>
    <div class="a2-seg2 a2-wx" role="group" aria-label="Weather">${WEATHER_CHOICES.map((w) => `<button type="button" data-wx="${w}" aria-label="${w}" title="${w}">${WEATHER_GLYPH[w]}</button>`).join('')}</div>
    <div class="a2-season">
      <p class="a2-h">Season</p>
      <div class="a2-seg2" role="group" aria-label="Season">${['Auto', 'Spring', 'Summer', 'Autumn', 'Winter'].map((v) => `<button type="button" data-season="${v.toLowerCase()}">${v}</button>`).join('')}</div>
    </div>
    <button type="button" class="a2-back">${SVG('<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>')}Back to now</button>`;
  const range = panel.querySelector<HTMLInputElement>('.a2-range')!;
  const dateInput = panel.querySelector<HTMLInputElement>('.a2-date-input')!;
  const dateText = panel.querySelector<HTMLElement>('.a2-date-text')!;
  const anchorText = panel.querySelector<HTMLElement>('.a2-anchor')!;
  const anchorPhone = panel.querySelector<HTMLElement>('.a2-anchor-phone')!;
  const speedBtns = [...panel.querySelectorAll<HTMLButtonElement>('[data-speed]')];
  const wxBtns = [...panel.querySelectorAll<HTMLButtonElement>('[data-wx]')];
  const wxName = panel.querySelector<HTMLElement>('.a2-wx-name')!;
  // A link may arrive with a sky chosen; the host starts the scene in it (main.ts).
  let weatherChoice = parseWeather(new URLSearchParams(location.search).get('weather'));
  const seasonBtns = [...panel.querySelectorAll<HTMLButtonElement>('[data-season]')];
  // The slider spans ±12 h around an anchor: the real present, or the moment a link or the date
  // picker chose. Moving it shifts the clock, which then reads Timetable.
  let anchorLive = clock.isRealTime();
  let anchorMs = clock.now().getTime();
  const anchor = () => (anchorLive ? Date.now() : anchorMs);
  let dragging = false;
  const setTime = (ms: number) => {
    clock.baseSim = ms;
    clock.baseReal = performance.now();
    clock.offsetMin = 0;
    clock.pinned = true;
    clockChanged();
  };
  const clockChanged = () => {
    o.onClock?.();
    lastTick = -Infinity;
    tick(clock.now());
  };
  range.addEventListener('input', () => {
    const v = Number(range.value);
    // Back at Now on a live anchor at 1×: that is the present again, not a pinned copy of it.
    if (v === 0 && anchorLive && clock.speed === 1) backToNow(false);
    else setTime(anchor() + v * 60_000);
  });
  // Phones: once a drag actually moves, the sheet shrinks to the time and the slider, held so
  // the slider stays under the finger. A plain tap doesn't collapse it.
  let pressed = false;
  const endDrag = () => {
    pressed = dragging = false;
    if (!panel.classList.contains('a2-dragging')) return;
    panel.classList.remove('a2-dragging');
    panel.style.transform = '';
  };
  range.addEventListener('pointerdown', (e) => {
    pressed = true;
    try {
      range.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers have no capture */
    }
  });
  range.addEventListener('input', () => {
    if (!pressed) return;
    dragging = true;
    if (!phone.matches || panel.classList.contains('a2-dragging')) return;
    const before = range.getBoundingClientRect().top;
    panel.classList.add('a2-dragging');
    panel.style.transform = `translateY(${before - range.getBoundingClientRect().top}px)`;
  });
  for (const ev of ['pointerup', 'pointercancel'] as const) addEventListener(ev, endDrag);
  range.addEventListener('lostpointercapture', endDrag);
  range.addEventListener('change', endDrag);
  range.addEventListener('blur', endDrag);
  dateInput.addEventListener('change', () => {
    if (!dateInput.value) return;
    const ms = sameTimeOnDate(clock.now().getTime(), dateInput.value);
    anchorLive = false;
    anchorMs = ms;
    setTime(ms);
  });
  panel.querySelector('.a2-date')!.addEventListener('click', (e) => {
    if (e.target === dateInput) return;
    e.preventDefault();
    try {
      dateInput.showPicker();
    } catch {
      dateInput.focus();
    }
  });
  for (const b of speedBtns)
    b.addEventListener('click', () => {
      const sp = Number(b.dataset.speed);
      if (sp === clock.speed) return;
      clock.rebase();
      if (sp !== 1 || !clock.isRealTime()) clock.pinned = true;
      clock.speed = sp;
      clockChanged();
    });
  for (const b of wxBtns)
    b.addEventListener('click', () => {
      weatherChoice = b.dataset.wx as WeatherChoice;
      dropParam('weather');
      o.onSceneConditions({ ...WEATHER_SETTINGS[weatherChoice] });
      clockChanged();
    });
  /** A pick replaces what a link arrived with, so a reload cannot bring that one back. */
  function dropParam(name: 'season' | 'weather') {
    const url = new URL(location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    history.replaceState(null, '', url);
  }
  function chooseSeason(season: typeof seasonChoice.value) {
    seasonChoice.value = season;
    dropParam('season');
  }
  // A new season redresses the scenery through the same pass a change of weather takes.
  for (const b of seasonBtns)
    b.addEventListener('click', () => {
      chooseSeason(parseSeason(b.dataset.season!));
      o.onSceneConditions({ ...WEATHER_SETTINGS[weatherChoice] });
      clockChanged();
    });
  function backToNow(resetWeather = true) {
    anchorLive = true;
    o.onNow?.();
    if (resetWeather && (weatherChoice !== 'Auto' || seasonChoice.value)) {
      weatherChoice = 'Auto';
      dropParam('weather');
      chooseSeason(null);
      o.onSceneConditions({});
    }
    clockChanged();
  }
  panel.querySelector('.a2-back')!.addEventListener('click', () => backToNow());
  panel.querySelector('.a2-close')!.addEventListener('click', () => {
    closePops();
    open.focus();
  });
  // Desktop: the card grows to hold the panel. Phones: the panel is its own bottom sheet (glass
  // with backdrop-filter is a containing block, so the sheet can't be fixed from inside the card).
  const phone = matchMedia('(max-width: 600px)');
  const placePanel = () => {
    if (phone.matches) {
      panel.classList.add('a2-g', 'a2-long');
      document.body.append(panel);
    } else {
      panel.classList.remove('a2-g', 'a2-long');
      subject.append(panel);
    }
  };
  phone.addEventListener('change', placePanel);
  placePanel();

  // One notice at a time, 8 px under the subject card. Tier words wrap; they never truncate.
  const notice = el('p', { class: 'a2-notice a2-g', hidden: '' });
  // Keep a live region present before the first delayed notice becomes visible.
  const noticeHost = __CITY_STRIP__ ? el('div') : notice;
  if (__CITY_STRIP__) noticeHost.append(notice);
  noticeHost.setAttribute('role', 'status');
  const subjectBottom = () => document.documentElement.style.setProperty('--a2-subject-bottom', `${Math.round(subject.getBoundingClientRect().bottom)}px`);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(subjectBottom).observe(subject);
  addEventListener('resize', subjectBottom);

  // ---- app bar (bottom-left) and menu -----------------------------------------------------
  const bar = el('nav', { class: 'a2-appbar a2-g', 'aria-label': 'App' });
  const menuBtn = el('button', { type: 'button', class: 'a2-ib', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'a2-menu' }, `<span class="a2-ic">${ICON.list}</span>`);
  const seg = el('div', { class: 'a2-seg', role: 'group', 'aria-label': 'View' });
  const LABEL: Record<View, string> = { map: 'Map', city: 'City', models: 'Models' };
  // A season redresses City only, so the flat map has no row for it.
  const seasonRow = panel.querySelector<HTMLElement>('.a2-season')!;
  seasonRow.hidden = view === 'map';
  const viewBtns = (['map', 'models'] as View[]).map((v) => {
    const b = el('button', { type: 'button', class: 'a2-vs', 'data-view': v, title: v === 'models' ? 'Models' : `${LABEL[v]} (${LABEL[v][0]})` }, LABEL[v]);
    b.addEventListener('click', () => setView(v === 'map' ? mapMode : v, true));
    return b;
  });
  seg.append(...viewBtns);
  // ---- radio: off until tapped; while it plays, the track title shows beside it ----
  const NOTE = SVG('<path d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>');

  const radioBtn = el('button', { type: 'button', class: 'a2-ib a2-radio', 'aria-label': 'Radio', 'aria-expanded': 'false', 'aria-controls': 'a2-radio-player' }, NOTE);
  const radioPanel = el('section', { class: 'a2-dock-pop a2-g a2-player', id: 'a2-radio-player', hidden: '', 'aria-label': 'Radio' });
  const play = el('button', { type: 'button', class: 'a2-ib a2-dock-play', 'aria-label': 'Play', title: 'Play' });
  const next = el('button', { type: 'button', class: 'a2-ib', 'aria-label': 'Next track' }, SVG('<path d="M18 5v14M5 5l10 7-10 7z"/>'));
  const presets = el('div', { class: 'a2-radio-presets', role: 'group', 'aria-label': 'Station presets' });
  const radioTitle = el('strong');
  const artist = el('small', { class: 'a2-player-artist' });
  const trackInfo = el('div', { class: 'a2-player-meta' });
  trackInfo.append(radioTitle, artist);
  const dockNext = next.cloneNode(true) as HTMLButtonElement;
  dockNext.classList.add('a2-dock-next');
  dockNext.title = 'Next track';
  const progress = el('progress', { 'aria-label': 'Track progress' });
  const transport = el('div', { class: 'a2-player-transport' });
  const playerCover = el('img', { class: 'a2-player-cover', alt: '', hidden: '' });
  transport.append(playerCover, trackInfo, next);
  radioPanel.append(transport, presets, progress);
  let radio: Radio | null = null;
  let radioFailed = false;
  const showRadio = () => {
    if (!radio) return;
    const t = radio.track;
    const st = radio.station;
    for (const preset of presets.querySelectorAll('button')) {
      preset.setAttribute('aria-pressed', String(preset.value === st?.id));
    }
    radioTitle.textContent = t?.title ?? (radioFailed ? 'Radio unavailable' : 'Tuning in…');
    artist.textContent = t?.artist ?? '';
    if (t) {
      const coverUrl = SITE + t.cover.large;
      if (!radioPanel.hidden && playerCover.getAttribute('src') !== coverUrl) {
        playerCover.src = coverUrl;
        playerCover.hidden = false;
      }
      const url = SITE + t.cover.small;
      if (radioBtn.dataset.src !== url) {
        radioBtn.dataset.src = url;
        radioBtn.replaceChildren(el('img', { src: url, alt: '', class: 'a2-dock-cover' }));
      }
    }
    play.disabled = radioFailed;
    for (const control of [next, dockNext]) control.disabled = !radio.loaded;
    // While the first file is still arriving, the glyph is a spinning arc (brief: Radio, Loading).
    const glyph = radio.buffering ? 'busy' : radio.playing ? 'pause' : 'play';
    if (play.dataset.glyph !== glyph) {
      play.dataset.glyph = glyph;
      play.innerHTML = SVG(glyph === 'busy' ? '<path d="M12 3a9 9 0 1 1-9 9"/>' : glyph === 'pause' ? '<path d="M9 5v14M15 5v14"/>' : '<path d="m8 5 11 7-11 7z"/>');
      play.classList.toggle('a2-busy', glyph === 'busy');
      play.toggleAttribute('aria-busy', glyph === 'busy');
    }
    play.title = radio.playing ? 'Pause' : 'Play';
    play.setAttribute('aria-label', play.title);
    radioBtn.classList.toggle('a2-playing', radio.playing);
    const radioLabel = t ? `Radio player: ${t.title} by ${t.artist}` : 'Radio player';
    radioBtn.setAttribute('aria-label', radioLabel);
    radioBtn.title = radioLabel;
    progress.max = t?.durationS ?? 1;
    progress.value = radio.elapsedS;
  };
  // The player sits after the dock in the page, so Tab off either end of it returns to the dock.
  radioPanel.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const stops = radioPanel.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    if (e.target !== stops[e.shiftKey ? 0 : stops.length - 1]) return;
    e.preventDefault();
    (e.shiftKey ? radioBtn : play).focus();
  });
  dockNext.onclick = () => radio?.next();
  play.onclick = () => radio?.toggle();
  next.onclick = () => radio?.next();
  bar.append(menuBtn, el('span', { class: 'a2-vsep', 'aria-hidden': 'true' }), seg, el('span', { class: 'a2-vsep', 'aria-hidden': 'true' }), radioBtn, play, dockNext);
  const searchBtn = el('button', { type: 'button', class: 'a2-ib a2-search-icon', 'aria-label': 'Search Atlanta' }, SVG('<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'));
  const searchWrap = el('div', { class: 'a2-dock-field' });
  const search = el('input', { type: 'search', placeholder: 'Search Atlanta', 'aria-label': 'Search Atlanta' });
  const searchGlyph = el('span', { class: 'a2-search-glyph', 'aria-hidden': 'true' }, searchBtn.innerHTML);
  searchWrap.append(searchGlyph, search, el('kbd', {}, /Mac/i.test(navigator.platform) ? '⌘K' : 'Ctrl K'));
  bar.insertBefore(searchWrap, radioBtn);
  bar.insertBefore(searchBtn, radioBtn);
  const resultsPanel = el('section', { class: 'a2-dock-pop a2-results a2-g', hidden: '', 'aria-label': 'Search results' });
  const cancel = el('button', { type: 'button', class: 'a2-btn' }, 'Cancel');
  const results = el('div', { id: 'a2-search-list', role: 'listbox', 'aria-label': 'Search results' });
  // Outside the listbox, and always there so the message is announced when it fills.
  const noMatches = el('p', { class: 'a2-empty', role: 'status' });
  resultsPanel.append(cancel, results, noMatches);
  function placeSearch() {
    if (phone.matches) resultsPanel.prepend(search);
    else searchGlyph.after(search);
  }
  placeSearch();
  phone.addEventListener('change', placeSearch);
  // Search keeps the view (brief c2008ecd): a pick moves the camera on screen. Two exceptions: a
  // place City can't show, picked in City, opens on the Map (its row says "Map only"); a View
  // opens in City, setting the clock when it has a time of day.
  function pick(hit: Hit) {
    closePops();
    if (hit.view?.at) {
      const ms = timeOfDayOn(clock.now().getTime(), hit.view.at);
      anchorLive = false;
      anchorMs = ms;
      setTime(ms);
    }
    if (o.search) return o.search.pick(hit);
    setView('map', true);
    o.goToPlace?.(hit.lon, hit.lat);
  }
  function renderResults() {
    results.replaceChildren();
    const hits = searchAll(search.value, {
      stations: o.search?.stations() ?? [],
      places: findPlaces,
      viewAt: (v) => o.search?.viewAt(v.cam) ?? { lon: 0, lat: 0 },
    });
    let group = '';
    let section = results;
    for (const [i, hit] of hits.entries()) {
      if (hit.group !== group) {
        group = hit.group;
        section = el('div', { role: 'group', 'aria-labelledby': `a2-search-h-${group}` });
        section.append(el('p', { class: 'a2-h a2-results-h', id: `a2-search-h-${group}`, role: 'presentation' }, group));
        results.append(section);
      }
      const row = el('button', { type: 'button', class: 'a2-mi a2-hit', id: `a2-search-hit-${i}`, role: 'option', 'aria-selected': 'false' });
      const name = el('span');
      name.textContent = hit.name; // place and station names come from data: text, never markup
      row.append(name);
      if (hit.detail) row.append(el('span', { class: 'a2-tag' }, hit.detail));
      if (hit.view) row.append(el('span', { class: 'a2-tag', 'aria-label': 'opens in 3D' }, '3D'));
      else if (view === 'city' && o.search && !o.search.inCity(hit.lon, hit.lat)) row.append(el('span', { class: 'a2-tag a2-tag-map' }, 'Map only'));
      row.onclick = (e) => {
        pick(hit);
        // Picked with the keyboard from the row itself (no click count): the row is gone now.
        if (!e.detail && document.activeElement === row) searchKeys.restoreFocus();
      };
      section.append(row);
    }
    noMatches.textContent = hits.length ? '' : 'No matches';
    searchKeys.sync();
  }
  const menu = el('section', { class: 'a2-menu a2-g a2-long', id: 'a2-menu', hidden: '', 'aria-label': 'Menu' });
  // No title block (A2c-menu): rows, Graphics, then the byline and the map-data credit.
  const chev = `<span class="a2-chev">${SVG('<path d="M9 6l6 6-6 6"/>')}</span>`;
  menu.innerHTML = `
    <button type="button" class="a2-x a2-menu-close" aria-label="Close menu">${SVG('<path d="M6 6l12 12M18 6L6 18"/>')}</button>
    <div class="a2-menu-rows">
      <button type="button" class="a2-mi" data-act="controls">${SVG('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M12 10h.01M17 10h.01M8 14h8"/>')}<span>Controls<small>How to move around</small></span>${chev}</button>
      <button type="button" class="a2-mi" data-act="key">${SVG('<circle cx="6" cy="7" r="2"/><circle cx="6" cy="17" r="2"/><path d="M11 7h9M11 17h9"/>')}<span>Key<small>What the colours and labels mean</small></span>${chev}</button>
      <button type="button" class="a2-mi" data-act="about">${SVG('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>')}<span>About &amp; credits<small>How it works and where the data comes from</small></span>${chev}</button>
      <a class="a2-mi" href="https://github.com/samsolomon/sim-atlanta" target="_blank" rel="noopener">${SVG('<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>')}<span>Source code<small>Open source on GitHub</small></span><span class="a2-chev">${SVG('<path d="M7 17L17 7M9 7h8v8"/>')}</span></a>
    </div>
    <div class="a2-sep"></div>
    <div class="a2-menu-gfx">
      <p class="a2-h" id="a2-gfx-label">Graphics</p>
      <div class="a2-seg2" role="group" aria-labelledby="a2-gfx-label">${['Auto', 'High', 'Low'].map((q) => `<button type="button" data-gfx="${q.toLowerCase()}">${q}</button>`).join('')}</div>
    </div>
    <div class="a2-sep"></div>
    <div class="a2-menu-foot">
      <div class="a2-menu-by">${BYLINE}</div>
      <p class="a2-fine">Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · OpenFreeMap · Overture · MARTA</p>
    </div>`;
  // Phones: the sheet covers the app bar's ×, so it carries its own close.
  menu.querySelector('.a2-menu-close')!.addEventListener('click', () => {
    closePops();
    menuBtn.focus();
  });
  const gfxBtns = [...menu.querySelectorAll<HTMLButtonElement>('[data-gfx]')];
  const showGraphics = () => {
    const g = o.graphics?.get() ?? 'auto';
    // Honest about Auto: after a slow-frame-rate step-down it reads "Auto (Low)".
    const auto = gfxBtns.find((b) => b.dataset.gfx === 'auto');
    if (auto) auto.textContent = o.graphics?.autoResolved?.() === 'low' ? 'Auto (Low)' : 'Auto';
    gfxBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gfx === g)));
  };
  gfxBtns.forEach((b) => b.addEventListener('click', () => {
    o.graphics?.set(b.dataset.gfx as 'auto' | 'high' | 'low');
    showGraphics();
  }));
  showGraphics();
  menu.querySelector('.a2-menu-gfx')!.toggleAttribute('hidden', !o.graphics);

  // ---- camera column (bottom-right) -------------------------------------------------------
  const cam = el('div', { class: 'a2-camera a2-g', role: 'group', 'aria-label': 'Camera' });
  const compass = el('button', { type: 'button', class: 'a2-ib a2-compass', 'aria-label': 'Face north', title: 'Face north (N)' }, COMPASS);
  const zoomIn = el('button', { type: 'button', class: 'a2-ib a2-zoom', 'aria-label': 'Zoom in', title: 'Zoom in (+)' }, `<span class="a2-ic">${ICON.plus}</span>`);
  const zoomOut = el('button', { type: 'button', class: 'a2-ib a2-zoom', 'aria-label': 'Zoom out', title: 'Zoom out (−)' }, `<span class="a2-ic">${ICON.minus}</span>`);
  const camSep = el('div', { class: 'a2-sep a2-compass-sep', 'aria-hidden': 'true' });
  const shareSep = el('div', { class: 'a2-sep a2-share-sep', 'aria-hidden': 'true' });
  const shareBtn = el('button', { type: 'button', class: 'a2-ib a2-share', 'aria-label': 'Share this view', 'aria-expanded': 'false', 'aria-controls': 'a2-share', title: 'Share this view' },
    SVG('<path d="M12 3v12"/><path d="M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'));
  const resetBtn = el('button', { type: 'button', class: 'a2-ib a2-reset', 'aria-label': 'Reset view', title: 'Reset view', hidden: '' },
    SVG('<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>'));
  resetBtn.addEventListener('click', () => o.resetModelView?.());
  const threeD = el('button', { type: 'button', class: 'a2-ib a2-three-d', 'aria-label': '3D city', 'aria-pressed': String(view === 'city') }, '3D');
  const tilt = el('input', { type: 'range', class: 'a2-tilt', min: '0', max: '70', value: '0', 'aria-label': 'Camera tilt in degrees' });
  const areaPop = el('section', { class: 'a2-area-pop a2-g', hidden: '' });
  const take = el('button', { type: 'button', class: 'a2-btn' }, 'Take me there');
  areaPop.append(el('p', {}, '3D covers downtown and Midtown.'), take);
  const outside = () => view === 'map' && o.outsideCity?.();
  const showArea = () => { closePops(areaPop); areaPop.hidden = false; };
  take.onclick = () => { closePops(); o.centerCity?.(); setView('city', true); };
  threeD.onfocus = () => { if (outside()) showArea(); };
  threeD.onclick = () => { if (outside()) showArea(); else setView(view === 'city' ? 'map' : 'city', true); };
  tilt.addEventListener('input', () => {
    if (outside()) { tilt.value = '0'; showArea(); return; }
    const degrees = tilt.valueAsNumber;
    if (degrees >= 20) {
      o.setTilt?.(degrees);
      setView('city', true);
    } else {
      setView('map', true);
    }
  });
  const zoomGroup = el('div', { class: 'a2-camera-piece a2-g' });
  zoomGroup.append(zoomIn, zoomOut);
  const tiltGroup = el('div', { class: 'a2-camera-piece a2-g a2-tilt-group' });
  const angle = el('output', { class: 'a2-angle' });
  tilt.oninput = () => { angle.textContent = tilt.value + '°'; };
  tiltGroup.append(threeD, tilt, angle);
  compass.classList.add('a2-g');
  resetBtn.classList.add('a2-g');
  cam.classList.remove('a2-g');
  cam.append(compass, resetBtn, zoomGroup, tiltGroup);
  bar.append(shareBtn);

  // ---- share: live (no time) or freeze this moment (t=…&speed=0), camera in the link ----------
  const share = el('section', { class: 'a2-share-panel a2-g a2-long', id: 'a2-share', hidden: '', 'aria-label': 'Share this view' });
  share.innerHTML = `
    <div class="a2-panel-head"><h2>Share this view</h2><button type="button" class="a2-x" data-close aria-label="Close">${SVG('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
    <p class="a2-share-lede"></p>
    <fieldset class="a2-share-modes"><legend class="a2-sr">Time in the link</legend>
      <label><input type="radio" name="a2-share-mode" value="live"><span><b>Live</b><small>Opens at whatever time it is for the viewer.</small></span></label>
      <label><input type="radio" name="a2-share-mode" value="freeze"><span><b>Freeze this moment</b><small class="a2-freeze-text"></small></span></label>
    </fieldset>
    <output class="a2-share-url" aria-label="Link"></output>
    <div class="a2-share-actions"><button type="button" class="a2-btn" data-copy>Copy link</button><button type="button" class="a2-btn" data-native hidden>Share…</button></div>`;
  const shareUrlOut = share.querySelector<HTMLOutputElement>('.a2-share-url')!;
  const modeInputs = [...share.querySelectorAll<HTMLInputElement>('input[name=a2-share-mode]')];
  const copyBtn = share.querySelector<HTMLButtonElement>('[data-copy]')!;
  const nativeBtn = share.querySelector<HTMLButtonElement>('[data-native]')!;
  nativeBtn.hidden = typeof navigator.share !== 'function';
  let shareMode: 'live' | 'freeze' = 'live';
  // The frozen moment is taken once, when the panel opens, so the label and the copied link agree.
  let frozenAt = clock.now();
  /** null while there is nothing to reopen yet (City still loading, or no renderer at all). */
  const currentShare = () => {
    const target = o.shareTarget?.();
    if (!target) return null;
    const { path, title } = sharePlace(target, o.center());
    return { title, url: shareUrl(location.href, target, shareMode, frozenAt, path, seasonChoice.value) };
  };
  const renderShare = () => {
    const target = o.shareTarget?.();
    share.querySelector('.a2-share-lede')!.textContent = !target ? 'This view is still loading.'
      : target.view === 'city' ? 'The link opens on this exact camera in City.'
      : target.view === 'models' ? 'The link opens this model in Models.' : 'The link opens on this exact view of the Map.';
    share.querySelector<HTMLElement>('.a2-share-modes')!.hidden = target?.view === 'models';
    share.querySelector('.a2-freeze-text')!.textContent =
      `${shortDate.format(frozenAt)} · ${timeFmt.format(frozenAt)}, paused. ${frozenTrains(o.projectionAt ? o.projectionAt(Math.floor(frozenAt.getTime() / 1000) * 1000) /* the link keeps whole seconds */ : o.live().projected)}`;
    modeInputs.forEach((i) => (i.checked = i.value === shareMode));
    const link = currentShare()?.url;
    if (shareUrlOut.textContent !== (link ?? '')) shareUrlOut.textContent = link ?? '';
    copyBtn.disabled = nativeBtn.disabled = !link;
  };
  modeInputs.forEach((i) => i.addEventListener('change', () => {
    shareMode = i.value as 'live' | 'freeze';
    renderShare();
  }));
  copyBtn.addEventListener('click', async () => {
    const link = currentShare()?.url;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      copyBtn.textContent = 'Copied';
    } catch {
      // No clipboard access (an insecure origin, say): select the link so it can be copied by hand.
      const r = document.createRange();
      r.selectNodeContents(shareUrlOut);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(r);
      copyBtn.textContent = 'Select and copy';
    }
    setTimeout(() => (copyBtn.textContent = 'Copy link'), 1800);
  });
  const shareNative = (data: ShareData) => navigator.share(data).catch((err: Error) => {
    if (err.name !== 'AbortError') {
      if (share.hidden) toggle(share, shareBtn, renderShare);
      else renderShare();
    }
  });
  nativeBtn.addEventListener('click', () => {
    const data = currentShare();
    if (data) void shareNative(data);
  });
  share.querySelector('[data-close]')!.addEventListener('click', () => {
    closePops();
    shareBtn.focus();
  });
  compass.addEventListener('click', () => o.north?.());
  zoomIn.addEventListener('click', () => o.zoom(1));
  zoomOut.addEventListener('click', () => o.zoom(-1));
  const needle = compass.querySelector<SVGSVGElement>('.a2-needle-turn')!;
  let shownBearing = NaN;
  let labelTimer = 0;
  const watchBearing = () => {
    const b = o.bearing?.() ?? 0;
    const tiltNow = String(view === 'city' ? Math.round(o.getTilt?.() ?? 55) : 0);
    if (tilt.value !== tiltNow && !tilt.matches(':active, :focus-visible')) tilt.value = tiltNow;
    const show = view !== 'models';
    if (compass.hidden === show) {
      compass.hidden = !show;
      camSep.hidden = !show;
      cam.classList.toggle('a2-no-compass', !show);
    }
    if (!Number.isFinite(shownBearing) || Math.abs(b - shownBearing) > 0.1) {
      shownBearing = b;
      needle.style.transform = `rotate(${(-b).toFixed(1)}deg)`;
      // Screen readers get the heading once the turn settles, not a label rewrite every frame.
      clearTimeout(labelTimer);
      labelTimer = window.setTimeout(() => compass.setAttribute('aria-label', `Face north (now facing ${Math.round(((shownBearing % 360) + 360) % 360)}°)`), 250);
    }
    showFlash();
    requestAnimationFrame(watchBearing);
  };
  requestAnimationFrame(watchBearing);

  // ---- credit line (OSMF attribution guidelines) ------------------------------------------
  // Map keeps it on screen (Sam, 2026-11-23). City fades it on the first pan or zoom, or 5 s
  // after the scene shows; then the full credits live in the menu and About.
  const credit = el('p', { class: 'a2-credit' }, '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · <a href="https://openmaptiles.org/">OpenMapTiles</a>');
  let cityCreditDone = false;
  let creditTimer = 0;
  const showCredit = () => credit.classList.toggle('a2-gone', view === 'city' && cityCreditDone);
  const fadeCityCredit = () => {
    if (view !== 'city' || cityCreditDone) return;
    cityCreditDone = true;
    showCredit();
  };
  // The 5 s count starts once the scene is on screen, not while City's loading plate shows.
  const armCredit = () => {
    clearTimeout(creditTimer);
    creditTimer = window.setTimeout(() => (document.getElementById('city-loading')?.hidden === false ? armCredit() : fadeCityCredit()), 5000);
  };
  if (view === 'city') armCredit();
  const scene = () => [document.getElementById('map'), document.getElementById('view3d-canvas')];
  for (const ev of ['pointerdown', 'wheel'] as const)
    addEventListener(ev, (e) => scene().some((s) => s?.contains(e.target as Node)) && fadeCityCredit(), { passive: true });

  // ---- controls flash: on every load, once the scene is up, then it takes itself away ----------
  // Captures never show it (share previews and perf runs load with ?perf; ?clean is a bare view).
  const captured = ['perf', 'clean'].some((k) => new URL(location.href).searchParams.has(k));
  // aria-hidden: the menu's Controls panel is the same list, for anyone who wants it read.
  let flash: HTMLElement | null = captured ? null : el('div', { class: 'a2-flash a2-g a2-long', 'aria-hidden': 'true', hidden: '' });
  const dismissFlash = () => {
    // City takes no camera input while it builds. The Map and a model do before they're ready, and
    // someone already moving them doesn't need the list.
    if (!flash || (flash.hidden && view === 'city')) return;
    const f = flash;
    flash = null;
    f.classList.add('a2-gone');
    setTimeout(() => f.remove(), reducedMotion.matches ? 0 : FLASH_FADE_MS);
  };
  const showFlash = () => {
    if (!flash?.hidden || !o.sceneReady?.(view)) return;
    flash.innerHTML = `<p class="a2-h">Controls</p>${controlsHTML(view, coarse.matches)}`;
    flash.hidden = false;
    setTimeout(dismissFlash, FLASH_HOLD_MS);
  };
  // The first camera input: on a scene canvas, on a camera button, or a movement key.
  const onCamera = (e: Event) => {
    const t = e.target as Element;
    if (cam.contains(t) || t.closest?.('#map, #view3d-canvas, #stage')) dismissFlash();
  };
  for (const ev of ['pointerdown', 'wheel', 'click']) addEventListener(ev, onCamera, { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (cameraKey(e)) dismissFlash(); }, true);

  const panelHost = createDetailPanel({ allStops: () => o.allStops?.() ?? null, share: () => shareBtn.click(), controls: () => controlsHTML(view, coarse.matches) });
  // The panel follows the camera group in the DOM, so Tab reaches the group, then the panel beside it.
  document.body.append(subject, noticeHost, bar, menu, cam, panelHost.host, share, radioPanel, resultsPanel, areaPop, credit, ...(flash ? [flash] : []));
  subjectBottom();

  // ---- camera group beside the detail panel (Sam, 2026-11-24) ---------------------------------
  // Desktop: the group rides the panel's left edge, 12 px from it (--a2-cam-shift; CSS slides it
  // with the panel), and drops below the subject card where the two would meet (--a2-cam-top).
  // Phones: the group stays top-right, and every sheet stops 12 px below it (--a2-sheet-top).
  // On <body>, which the in-canvas glass watches for style changes: with reduced motion there is no
  // transition event to tell it the group moved.
  const rootStyle = document.body.style;
  const setVar = (name: string, value: string | null) => {
    if (rootStyle.getPropertyValue(name) === (value ?? '')) return;
    if (value === null) rootStyle.removeProperty(name);
    else rootStyle.setProperty(name, value);
  };
  let overKey = '';
  const placeCamera = () => {
    if (phone.matches) {
      setVar('--a2-cam-shift', null);
      setVar('--a2-cam-top', null);
      const bottom = cam.offsetTop + cam.offsetHeight;
      setVar('--a2-sheet-top', cam.offsetHeight ? `${bottom + 12}px` : null);
      return;
    }
    setVar('--a2-sheet-top', null);
    // offsetWidth/offsetLeft ignore the panel's slide-in transform; 0 while hidden (or hidden in Models).
    const modelPanel = document.querySelector<HTMLElement>('.a2-model-details.a2-open');
    const panel = modelPanel && modelPanel.offsetWidth > panelHost.host.offsetWidth ? modelPanel : panelHost.host;
    const w = panel.offsetWidth;
    setVar('--a2-cam-shift', w ? `${w + 12}px` : null);
    // The open Time & weather card grows over everything for a moment; place against the closed card.
    if (subject.classList.contains('a2-open')) return;
    // In the last-resort case below the subject card narrows to clear the group; that narrowing
    // must not undo the decision that caused it.
    const modelCard = document.querySelector<HTMLElement>('.a2-model-card');
    const key = `${innerWidth}x${innerHeight}:${w}:${modelCard?.querySelector('.a2-browser:not([hidden])') != null}`;
    if (cam.classList.contains('a2-cam-over') && key === overKey) return;
    const camLeft = (w ? panel.offsetLeft : innerWidth - 8) - (w ? 12 : 0) - cam.offsetWidth;
    const left = [subject, notice, ...(modelCard ? [modelCard] : [])].filter((n) => !n.hidden && n.offsetWidth);
    const meets = w && left.some((n) => n.offsetLeft + n.offsetWidth + 12 > camLeft);
    const below = Math.max(...left.map((n) => n.offsetTop + n.offsetHeight)) + 12;
    // Short windows: below the card, the group must clear the dock. Without the zoom buttons
    // (pinch, wheel and +/− keys still zoom) it is 96 px shorter; if even that won't fit, it stays
    // at the top over the card's right end rather than under the dock.
    const room = bar.offsetTop - 8 - below;
    const full = cam.offsetHeight + (cam.classList.contains('a2-cam-compact') ? 96 : 0); // zoom piece 88 + gap 8
    const compact = !!meets && room < full;
    cam.classList.toggle('a2-cam-compact', compact);
    cam.classList.toggle('a2-cam-over', compact && room < full - 96);
    overKey = key;
    setVar('--a2-cam-top', meets && !cam.classList.contains('a2-cam-over') ? `${below}px` : null);
  };
  const camObserver = new ResizeObserver(placeCamera);
  for (const n of [panelHost.host, subject, notice, cam]) camObserver.observe(n);
  document.addEventListener('lab-layout', placeCamera);
  addEventListener('resize', placeCamera, { passive: true });
  placeCamera();

  // ---- pop-overs ---------------------------------------------------------------------------
  const pops: [HTMLElement, HTMLButtonElement][] = [[menu, menuBtn], [panel, open], [share, shareBtn], [radioPanel, radioBtn], [resultsPanel, searchBtn], [areaPop, threeD]];
  const closePops = (except?: HTMLElement) => {
    for (const [p, b] of pops)
      if (p !== except && !p.hidden) {
        p.hidden = true;
        b.setAttribute('aria-expanded', 'false');
        if (p === panel) subject.classList.remove('a2-open');
        if (p === menu) menuIcon(false);
        if (p === resultsPanel) searchKeys.sync();
      }
  };
  // The menu button shows × while the menu is open (A2c-menu).
  const menuIcon = (open: boolean) => {
    menuBtn.innerHTML = open ? `<span class="a2-ic a2-ic-x">${SVG('<path d="M6 6l12 12M18 6L6 18"/>')}</span>` : `<span class="a2-ic">${ICON.list}</span>`;
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
  };
  const toggle = (p: HTMLElement, b: HTMLButtonElement, focus: () => void) => {
    const show = p.hidden;
    closePops(p);
    p.hidden = !show;
    b.setAttribute('aria-expanded', String(show));
    if (p === panel) subject.classList.toggle('a2-open', show);
    if (p === menu) menuIcon(show);
    if (show) focus();
  };
  const startSearch = () => {
    closePops(resultsPanel);
    if (view === 'models') { o.searchModels?.(); return; }
    resultsPanel.hidden = false;
    renderResults();
    search.focus();
  };
  const searchKeys = createSearchKeys({
    field: search, panel: resultsPanel, list: results, keep: [searchWrap, searchBtn],
    sheet: () => phone.matches, after: radioBtn, opener: searchBtn,
    open: startSearch, close: () => closePops(),
  });
  searchBtn.onclick = startSearch;
  search.addEventListener('focus', () => { if (!searchKeys.quiet()) startSearch(); });
  search.addEventListener('click', startSearch);
  search.addEventListener('input', startSearch);
  cancel.onclick = () => { closePops(); searchBtn.focus(); };
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); startSearch(); }
  });
  radio = createRadio({
    load: async () => {
      const response = await fetch(`${SITE}music/stations.json`);
      if (!response.ok) throw new Error(`stations.json ${response.status}`);
      const file = await response.json() as StationsFile;
      for (const station of file.stations) {
        const button = el('button', { type: 'button', value: station.id, 'aria-label': station.name });
        const parts = /^(.*) (\d+\.\d+)$/.exec(station.name);
        const name = el('span');
        name.textContent = parts?.[1] ?? station.name;
        const frequency = el('small');
        frequency.textContent = parts?.[2] ?? '';
        button.append(name, frequency);
        button.onclick = () => radio?.selectStation(station.id);
        presets.append(button);
      }
      return file;
    },
    sceneHour: () => atlantaHour(now),
    resolve: (path) => SITE + path,
    storage: (() => { try { return localStorage; } catch { return null; } })(),
    deferInitialPrefetch: true,
  });
  radio.onChange(showRadio);
  const focusStation = () => presets.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
  radio.ready.then(() => {
    // Opened before the stations arrived: focus is still on the artwork, so move it in now.
    showRadio();
    if (!radioPanel.hidden && document.activeElement === radioBtn) focusStation();
  }, () => {
    radioFailed = true;
    showRadio();
  });
  showRadio();
  radioBtn.onclick = () => toggle(radioPanel, radioBtn, () => {
    showRadio();
    focusStation();
  });
  menuBtn.addEventListener('click', () => showGraphics());
  menuBtn.addEventListener('click', () => toggle(menu, menuBtn, () => menu.querySelector<HTMLElement>('.a2-mi')?.focus()));
  shareBtn.addEventListener('click', () => {
    // A shifted or paused clock most likely means this moment is the point of the link.
    shareMode = clock.isRealTime() ? 'live' : 'freeze';
    frozenAt = clock.now();
    const data = currentShare();
    if (phone.matches && !nativeBtn.hidden && data) {
      void shareNative(data);
      return;
    }
    toggle(share, shareBtn, () => { renderShare(); copyBtn.focus(); });
  });
  open.addEventListener('click', () => toggle(panel, open, () => {
    lastTick = -Infinity;
    tick(clock.now());
    (phone.matches ? panel.querySelector<HTMLElement>('.a2-close') : range)?.focus();
  }));
  menu.querySelector('[data-act=controls]')!.addEventListener('click', () => {
    closePops();
    dismissFlash();
    panelHost.show('controls');
  });
  menu.querySelector('[data-act=key]')!.addEventListener('click', () => {
    closePops();
    panelHost.show('key');
  });
  menu.querySelector('[data-act=about]')!.addEventListener('click', () => {
    closePops();
    panelHost.show('about');
  });
  // Time & weather closes on a press anywhere else, and that press does nothing more. Its phone
  // sheet lives in <body>, so it counts as inside too.
  const press = closeOnOutsidePress({
    on: window,
    open: () => !panel.hidden,
    inside: (path) => path.includes(subject) || path.includes(panel),
    close: () => closePops(),
  });
  document.addEventListener('click', (e) => {
    const path = e.composedPath();
    if (!radioPanel.hidden && !path.includes(radioPanel) && ![radioBtn, play, dockNext].some((c) => path.includes(c))) closePops();
    if (!(e.detail && press.startedInside()) && ![subject, bar, cam, ...pops.map(([p]) => p)].some((c) => path.includes(c))) closePops();
  });
  nowBtn.addEventListener('click', () => backToNow());

  // ---- weather and place --------------------------------------------------------------------
  let weather: Weather | null = null;
  let weatherAt = 0;
  async function pollWeather() {
    const w = await fetchLive();
    weather = w; // null → the card omits weather; never a stale or guessed condition
    weatherAt = w ? Date.now() : 0;
    lastTick = -Infinity;
    o.onWeather?.(w);
  }
  void pollWeather();
  setInterval(() => void pollWeather(), 10 * 60_000);
  void loadPlaces();

  let now = new Date();

  let lastTick = 0;
  let areaNote: string | null = null;
  let areaRetry: (() => void) | undefined;
  function tick(t0: Date) {
    now = t0;
    const t = performance.now();
    if (t - lastTick < 500) return;
    lastTick = t;
    if (radio && !radioPanel.hidden && progress.value !== radio.elapsedS) progress.value = radio.elapsedS;
    const c = o.center();
    const mpp = o.metresPerPixel?.() ?? null;
    threeD.classList.toggle('a2-outside', !!outside());
    const name = outside() ? 'Metro Atlanta' : placeLabel(c ? cardPlaceAt(c[0], c[1]) : null, mpp == null ? null : mpp * innerWidth);
    if (name && place.textContent !== name) {
      place.textContent = name;
      place.classList.toggle('a2-place-wrap', name === 'Atlanta Botanical Garden');
    }
    const s = o.live();
    const preview = weatherChoice !== 'Auto';
    // Weather is live data: show it only when the clock is the real present.
    // An observation that has aged past the reported limit between polls stops reading as reported.
    const wxNow = s.realTime && !preview ? weatherFresh(weather) : null;
    const loadingNote = o.loading?.() ?? null;
    const conf = confidence(s, !!wxNow, preview, !!loadingNote);
    const night = sunPosition(now).elevation < -2;
    let svg: string;
    if (wxNow) {
      svg = weatherIcon(wxNow, night);
      setText(wxText, cap(wxNow.label));
    } else if (s.realTime && !preview) {
      // At the present with no observation yet (or the fetch failed): show no condition at all,
      // never a guessed one in the observed-weather slot.
      svg = '';
      setText(wxText, '');
    } else {
      // A shifted clock or a chosen sky is a scene setting: its icon only, no words, so it never
      // reads as a reported condition (#231).
      const sk = skyLabel(o.sky?.() ?? { cloud: 0, rain: 0, fog: 0, snow: 0 });
      svg = weatherIcon({ kind: sk.kind, label: sk.snow ? 'snow' : sk.label, cloud: 0, rain: 0, fog: 0, live: false }, night);
      // At the present, a picked sky says so in words, so it can't pass for the observed one.
      setText(wxText, s.realTime && preview ? `Chosen: ${sk.label}` : '');
      if (wx.title !== `Scene sky: ${sk.label.toLowerCase()}`) wx.title = `Scene sky: ${sk.label.toLowerCase()}`;
    }
    if (wx.hidden !== !svg) wx.hidden = !svg;
    // Temperature only with the present's fresh reading (never at a shifted clock, a chosen sky, or after a failed or stale fetch).
    const tempText = wxNow?.tempF != null ? `${Math.round(wxNow.tempF)}°F` : '';
    setText(temp, tempText);
    if (temp.hidden !== !tempText) temp.hidden = !tempText;
    if (wxText.textContent && wx.hasAttribute('title')) wx.removeAttribute('title');
    if (wxIcon.dataset.svg !== svg) {
      wxIcon.innerHTML = svg;
      wxIcon.dataset.svg = svg;
    }
    // Write only what changed: this runs twice a second, and each DOM write re-styles the card.
    setText(timeText, timeFmt.format(now));
    const dotClass = `a2-dot a2-dot-${conf.tier}`;
    if (tierDot.className !== dotClass) tierDot.className = dotClass;
    const words = confidenceWords(conf);
    if (words.length && s.busTimetable) words.push('Buses from timetable');
    setText(tierText, words.join(' · '));
    tier.classList.toggle('a2-tier-quiet', !tierText.textContent);
    setText(tierDate, dateFmt.format(now));
    if (tierDate.hidden !== !conf.shifted) tierDate.hidden = !conf.shifted;
    if (nowBtn.hidden !== !conf.shifted) nowBtn.hidden = !conf.shifted;
    const label = `${place.textContent}, ${timeText.textContent}${tempText ? `, ${tempText.replace('°F', ' degrees Fahrenheit')}` : ''}${wxText.textContent ? `, ${wxText.textContent}` : ''}, ${tierText.textContent || 'loading'}. Time and weather`;
    if (open.getAttribute('aria-label') !== label) open.setAttribute('aria-label', label);
    // Feed status is a notice too, but the host's area note wins the single slot.
    const feedNote = feedNotice(s);
    showNotice(loadingNote ?? areaNote ?? feedNote, !loadingNote && areaNote ? areaRetry : undefined);
    if (!panel.hidden) renderPanel(s);
    // The camera can move under an open share panel: keep the shown link the one Copy sends.
    if (!share.hidden) renderShare();
  }

  function renderPanel(s: ReturnType<ShellOptions['live']>) {
    const sim = now.getTime();
    // A clock run far past the slider's reach re-anchors on the moment it shows.
    if (Math.abs(sim - anchor()) > SLIDER_MIN * 60_000) {
      anchorLive = false;
      anchorMs = sim;
    }
    const v = sliderValue(sim, anchor());
    const stepped = Math.round(v / 5) * 5; // the range snaps to its 5-minute step
    if (!dragging && Number(range.value) !== stepped) range.value = String(stepped);
    const pct = ((Number(range.value) + SLIDER_MIN) / (2 * SLIDER_MIN)) * 100;
    range.style.setProperty('--a2-from', `${Math.min(50, pct)}%`);
    range.style.setProperty('--a2-to', `${Math.max(50, pct)}%`);
    range.setAttribute('aria-valuetext', `${dayTimeFmt.format(now)}${v === 0 ? '' : `, ${v > 0 ? '+' : '−'}${fmtSpan(Math.abs(v))} from the middle`}`);
    const anchorLabel = anchorLive ? `Now · ${timeFmt.format(Date.now())}` : `${shortDate.format(anchorMs)} · ${timeFmt.format(anchorMs)}`;
    anchorText.textContent = anchorLabel;
    // Phones show the slider's middle beside the current time; when they match it would just repeat it.
    anchorPhone.textContent = anchorLabel === `${shortDate.format(now)} · ${timeFmt.format(now)}` ? '' : anchorLabel;
    dateText.textContent = shortDate.format(now);
    panel.querySelector('.a2-date-time')?.replaceChildren(timeFmt.format(now));
    // Never rewrite the date while someone is picking or typing one.
    const iso = atlantaDate(sim);
    if (document.activeElement !== dateInput && dateInput.value !== iso) dateInput.value = iso;
    speedBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === clock.speed)));
    // A link can carry another speed (?speed=600): show it as the pressed segment.
    const custom = panel.querySelector<HTMLButtonElement>('.a2-speed-custom')!;
    custom.hidden = [0, 1, 30].includes(clock.speed);
    custom.textContent = `${clock.speed}×`;
    wxBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wx === weatherChoice)));
    setText(wxName, weatherChoice);
    const back = panel.querySelector<HTMLButtonElement>('.a2-back')!;
    seasonBtns.forEach((b) => b.setAttribute('aria-pressed', String(parseSeason(b.dataset.season!) === seasonChoice.value)));
    back.disabled = s.realTime && weatherChoice === 'Auto' && !seasonChoice.value;
  }
  const fmtSpan = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

  // A failed City area's notice ends in a Retry link. The text sits in its own span so the twice-a-
  // second tick rewrites nothing while the notice is unchanged (and focus stays on Retry).
  const noticeText = el('span', {});
  const retryBtn = el('button', { type: 'button', class: 'a2-link a2-notice-retry', hidden: '' }, 'Retry');
  notice.append(noticeText, retryBtn);
  let noticeRetry: (() => void) | undefined;
  retryBtn.addEventListener('click', () => noticeRetry?.());
  function showNotice(text: string | null, retry?: () => void) {
    if (noticeText.textContent !== (text ?? '')) noticeText.textContent = text ?? '';
    noticeRetry = text ? retry : undefined;
    if (retryBtn.hidden !== !noticeRetry) retryBtn.hidden = !noticeRetry;
    if (notice.hidden !== !text) notice.hidden = !text;
  }

  // ---- views --------------------------------------------------------------------------------
  function setView(v: View, fromUser = false) {
    closePops();
    searchKeys.enable(v !== 'models');
    search.placeholder = v === 'models' ? 'Search models' : 'Search Atlanta';
    search.setAttribute('aria-label', search.placeholder);
    searchBtn.setAttribute('aria-label', search.placeholder);
    if (v !== 'models') mapMode = v;
    threeD.setAttribute('aria-pressed', String(v === 'city'));
    seasonRow.hidden = v === 'map';
    viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === (v === 'city' ? 'map' : v))));
    // Models has its own card and panels; the scene chrome (place card, notes, credit) steps aside.
    document.body.classList.toggle('a2-in-models', v === 'models');
    resetBtn.hidden = v !== 'models';
    if (v === view && !fromUser) return;
    const changed = v !== view;
    view = v;
    if (changed) {
      if (v === 'city' && !cityCreditDone) armCredit();
      showCredit();
      if (flash && !flash.hidden) dismissFlash(); // it lists the view being left
      panelHost.refresh();
      o.onView(v);
    }
  }
  viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === (view === 'city' ? 'map' : view))));
  document.body.classList.toggle('a2-in-models', view === 'models');

  // ---- keyboard -----------------------------------------------------------------------------
  const { advanceMovement } = createKeyboard({
    pan: o.pan, zoom: o.zoom, rotate: o.rotate, north: o.north,
    view: (v) => setView(v, true),
    escape() {
      for (const [p, b] of pops)
        if (!p.hidden) {
          closePops();
          if (p === resultsPanel) searchKeys.restoreFocus();
          else b.focus();
          return true;
        }
      return panelHost.escape() || (o.viewEscape?.() ?? false);
    },
    blocked: () => false,
  });

  return {
    tick,
    advanceMovement,
    weather: () => weather,
    setTheme(theme) {
      if (document.documentElement.dataset.theme !== theme) document.documentElement.dataset.theme = theme;
    },
    setView: (v) => setView(v),
    setNote(text, retry) {
      areaNote = text;
      areaRetry = text ? retry : undefined;
      showNotice(text, areaRetry);
      if (!text) {
        lastTick = -Infinity;
        tick(now);
      }
    },
  };
}
