/**
 * Model Lab entries that are one physical model in several states or paints. The picker lists one
 * entry per family; controls pick the state, and the state lives in the URL beside the entry id.
 * Every former per-state id (?v=freightCoalEmpty, ?v=chargerPhase6, …) still opens, redirected to
 * its family with the matching control preset. Nothing here changes what City draws.
 */

import type { CarPaint } from '../vignette/car-parts';
import { COMPACT_SUV_PAINTS } from '../vignette/road-compact-suv';
import { MIDSIZE_PICKUP_PAINTS } from '../vignette/road-midsize-pickup';
import { COMPACT_CROSSOVER_PAINTS } from '../vignette/road-compact-crossover';
import { ELECTRIC_HATCH_PAINTS } from '../vignette/road-electric-hatch';
import { HATCHBACK_PAINTS } from '../vignette/road-hatchback';
import { MIDSIZE_SEDAN_PAINTS } from '../vignette/road-midsize-sedan';
import { MINIVAN_PAINTS } from '../vignette/road-minivan';
import { BOX_TRUCK_PAINTS, STEP_VAN_PAINTS } from '../vignette/road-trucks';
import { WORK_VAN_PAINTS } from '../vignette/road-work-van';
import { FULL_SIZE_SUV_PAINTS } from '../vignette/road-full-size-suv';
import { OFFROAD_SUV_PAINTS } from '../vignette/road-offroad-suv';
import { ELECTRIC_CROSSHATCH_PAINTS } from '../vignette/road-electric-crosshatch';
import { THREE_ROW_SUV_PAINTS } from '../vignette/road-three-row-suv';

export interface VariantControl {
  key: string;
  legend: string;
  options: readonly { value: string; label: string }[];
}
export interface VariantFamily {
  /** The entry id the picker shows. It may equal one member's id (that member is then the default). */
  id: string;
  label: string;
  controls: readonly VariantControl[];
  /** Former entry ids and the control state each one stands for; the first is the default. */
  members: readonly { id: string; state: Readonly<Record<string, string>> }[];
}
export type VariantState = Record<string, string>;

const load = (...options: [string, string][]): VariantControl =>
  ({ key: 'load', legend: 'Load', options: options.map(([value, label]) => ({ value, label })) });
const choice = (key: string, legend: string, ...options: [string, string][]): VariantControl =>
  ({ key, legend, options: options.map(([value, label]) => ({ value, label })) });

/** One button per colour in the maker's catalogue. */
const paints = (list: Record<string, CarPaint>): VariantControl =>
  choice('paint', 'Paint', ...Object.entries(list).map(([id, { name }]): [string, string] => [id, name]));

/** Well-car container sets: lower and upper box colours. A single stack shows the lower box only. */
export const WELL_CONTAINER_SETS: Record<string, [string, string]> = {
  whiteRed: ['#d6d4cc', '#8b3a2e'],
  blueGrey: ['#2f5b8c', '#7e848a'],
  mustard: ['#a8893f', '#d6d4cc'],
};

export const VARIANT_FAMILIES: readonly VariantFamily[] = [
  {
    id: 'compactSuv', label: 'Compact SUV (CR-V-like)',
    controls: [paints(COMPACT_SUV_PAINTS)],
    members: [{ id: 'compactSuv', state: { paint: 'white' } }],
  },
  {
    id: 'midsizePickup', label: 'Midsize pickup (Tacoma-like)',
    controls: [paints(MIDSIZE_PICKUP_PAINTS)],
    members: [{ id: 'midsizePickup', state: { paint: 'white' } }],
  },
  {
    id: 'compactCrossover', label: 'Compact crossover (RAV4-like)',
    controls: [paints(COMPACT_CROSSOVER_PAINTS)],
    members: [{ id: 'compactCrossover', state: { paint: 'white' } }],
  },
  {
    id: 'threeRowSuv', label: 'Three-row SUV (Telluride-like)',
    controls: [paints(THREE_ROW_SUV_PAINTS)],
    members: [{ id: 'threeRowSuv', state: { paint: 'white' } }],
  },
  {
    id: 'electricHatch', label: 'Small electric hatch (R3-like, as revealed)',
    controls: [paints(ELECTRIC_HATCH_PAINTS)],
    members: [{ id: 'electricHatch', state: { paint: 'sage' } }],
  },
  {
    id: 'hatchback', label: 'Hatchback (Civic-like)',
    controls: [paints(HATCHBACK_PAINTS)],
    members: [{ id: 'hatchback', state: { paint: 'white' } }],
  },
  {
    id: 'midsizeSedan', label: 'Midsize sedan (Camry-like)',
    controls: [paints(MIDSIZE_SEDAN_PAINTS)],
    members: [{ id: 'midsizeSedan', state: { paint: 'white' } }],
  },
  {
    id: 'minivan', label: 'Minivan (Odyssey-like)',
    controls: [paints(MINIVAN_PAINTS)],
    members: [{ id: 'minivan', state: { paint: 'white' } }],
  },
  {
    id: 'workVan', label: 'Work van (Transit-like)',
    controls: [paints(WORK_VAN_PAINTS)],
    members: [{ id: 'workVan', state: { paint: 'white' } }],
  },
  {
    id: 'boxTruck', label: '16 ft box truck',
    controls: [paints(BOX_TRUCK_PAINTS)],
    members: [{ id: 'boxTruck', state: { paint: 'white' } }],
  },
  {
    id: 'stepVan', label: 'Parcel step van',
    controls: [paints(STEP_VAN_PAINTS)],
    members: [{ id: 'stepVan', state: { paint: 'white' } }],
  },
  {
    id: 'fullSizeSuv', label: 'Full-size SUV (Tahoe-like)',
    controls: [paints(FULL_SIZE_SUV_PAINTS)],
    members: [{ id: 'fullSizeSuv', state: { paint: 'white' } }],
  },
  {
    id: 'offroadSuv', label: 'Off-road SUV (Wrangler-like)',
    controls: [paints(OFFROAD_SUV_PAINTS)],
    members: [{ id: 'offroadSuv', state: { paint: 'white' } }],
  },
  {
    id: 'electricCrosshatch', label: 'Electric crossover hatch (IONIQ 5-like)',
    controls: [paints(ELECTRIC_CROSSHATCH_PAINTS)],
    members: [{ id: 'electricCrosshatch', state: { paint: 'white' } }],
  },
  {
    id: 'r2Like', label: 'Electric SUV (R2-like)',
    controls: [choice('paint', 'Paint', ['silver', 'Silver'], ['green', 'Green'], ['white', 'White'],
      ['blue', 'Blue grey'], ['grey', 'Dark grey'], ['black', 'Black'])],
    members: [{ id: 'r2Like', state: { paint: 'silver' } }],
  },
  {
    id: 'robotaxi', label: 'Electric crossover robotaxi',
    controls: [choice('paint', 'Paint', ['white', 'White'], ['silver', 'Silver'], ['sand', 'Sand'])],
    members: [{ id: 'robotaxi', state: { paint: 'white' } }],
  },
  {
    id: 'modelYLike', label: 'Electric crossover (Model Y-like)',
    controls: [choice('paint', 'Paint', ['grey', 'Dark grey'], ['white', 'White'],
      ['silver', 'Silver'], ['blue', 'Blue'], ['red', 'Red'], ['black', 'Black'])],
    members: [{ id: 'modelYLike', state: { paint: 'silver' } }],
  },
  {
    id: 'modelYPremium', label: 'Electric crossover (2026 Premium study)',
    controls: [choice('paint', 'Paint', ['grey', 'Dark grey'], ['white', 'White'],
      ['silver', 'Silver'], ['blue', 'Blue'], ['red', 'Red'], ['black', 'Black'])],
    members: [{ id: 'modelYPremium', state: { paint: 'silver' } }],
  },
  {
    // One model; paint and trim are built from the state (keys match road-f150.ts PICKUP_PAINTS).
    id: 'f150', label: '2027 F-150 pickup',
    controls: [
      choice('paint', 'Paint', ['white', 'White'], ['black', 'Black'], ['silver', 'Silver'], ['grey', 'Dark grey'], ['stone', 'Stone grey'], ['blue', 'Blue'], ['red', 'Red']),
      choice('trim', 'Trim', ['xlt', 'XLT SuperCrew · 5.5 ft'], ['xl', 'XL Regular Cab · 8 ft']),
    ],
    members: [{ id: 'f150', state: { paint: 'white', trim: 'xlt' } }],
  },
  {
    id: 'cm44ac', label: 'GE AC44 rebuild (CM44AC family)',
    controls: [choice('scheme', 'Scheme', ['csx', 'CSX-like'], ['ns', 'NS-like'])],
    members: [{ id: 'cm44ac', state: { scheme: 'csx' } }, { id: 'cm44acNs', state: { scheme: 'ns' } }],
  },
  {
    id: 'es44', label: 'GE Evolution series (ES44)',
    controls: [choice('scheme', 'Scheme', ['csx', 'CSX-like (ES44AH)'], ['ns', 'NS-like (ES44AC)'])],
    members: [{ id: 'es44ah', state: { scheme: 'csx' } }, { id: 'es44acNs', state: { scheme: 'ns' } }],
  },
  {
    id: 'xn40', label: 'New Flyer Xcelsior XN40',
    controls: [choice('paint', 'Paint', ['marta', 'MARTA'], ['rapid', 'Rapid A-Line'])],
    members: [{ id: 'xn40', state: { paint: 'marta' } }, { id: 'xn40Rapid', state: { paint: 'rapid' } }],
  },
  {
    id: 'freightBoxcar', label: '50-foot boxcar',
    controls: [choice('paint', 'Paint', ['standard', 'Standard'], ['faded', 'Faded'], ['blue', 'Blue'])],
    members: [
      { id: 'freightBoxcar', state: { paint: 'standard' } },
      { id: 'freightBoxcarFaded', state: { paint: 'faded' } },
      { id: 'freightBoxcarBlue', state: { paint: 'blue' } },
    ],
  },
  {
    id: 'freightCoal', label: 'Aluminum coal hopper',
    controls: [load(['loaded', 'Loaded'], ['empty', 'Empty'])],
    members: [{ id: 'freightCoalLoaded', state: { load: 'loaded' } }, { id: 'freightCoalEmpty', state: { load: 'empty' } }],
  },
  {
    id: 'freightCenterbeam', label: '73-foot centerbeam',
    controls: [load(['loaded', 'Lumber'], ['empty', 'Empty'])],
    members: [{ id: 'freightCenterbeamLumber', state: { load: 'loaded' } }, { id: 'freightCenterbeamEmpty', state: { load: 'empty' } }],
  },
  {
    id: 'freightGondola', label: '52-foot mill gondola',
    controls: [load(['loaded', 'Scrap'], ['empty', 'Empty'])],
    members: [{ id: 'freightGondolaScrap', state: { load: 'loaded' } }, { id: 'freightGondolaEmpty', state: { load: 'empty' } }],
  },
  {
    id: 'freightWell', label: '53-foot well car',
    controls: [
      load(['double', 'Double stack'], ['single', 'Single'], ['empty', 'Empty']),
      choice('containers', 'Containers', ['whiteRed', 'White, red-brown'], ['blueGrey', 'Blue, grey'], ['mustard', 'Mustard, white']),
    ],
    members: [
      { id: 'freightWellA', state: { load: 'double', containers: 'whiteRed' } },
      { id: 'freightWellB', state: { load: 'double', containers: 'blueGrey' } },
      { id: 'freightWellC', state: { load: 'single', containers: 'mustard' } },
    ],
  },
  {
    id: 'charger', label: 'Siemens ALC-42 Charger',
    controls: [choice('paint', 'Paint', ['phase7', 'Phase VII'], ['phase6', 'Phase VI'])],
    members: [{ id: 'charger', state: { paint: 'phase7' } }, { id: 'chargerPhase6', state: { paint: 'phase6' } }],
  },
  {
    id: 'coach', label: 'Amfleet II coach',
    controls: [choice('paint', 'Paint', ['phase6', 'Phase VI'], ['phase7', 'Phase VII'])],
    members: [{ id: 'coach', state: { paint: 'phase6' } }, { id: 'coachPhase7', state: { paint: 'phase7' } }],
  },
];

const byFamily = new Map(VARIANT_FAMILIES.map((f) => [f.id, f]));
const byMember = new Map(VARIANT_FAMILIES.flatMap((f) => f.members.map((m) => [m.id, { family: f, state: m.state }] as const)));

export const familyOf = (id: string) => byFamily.get(id);
/** Every former member id that is not itself a picker entry: these leave the picker. */
export const FOLDED_IDS: ReadonlySet<string> = new Set([...byMember.keys()].filter((id) => !byFamily.has(id)));

/** The picker entry and control state for a requested id plus URL params. Unknown ids pass through. */
export function entryFor(requested: string, params?: URLSearchParams): { entry: string; state: VariantState } {
  const family = byFamily.get(requested);
  if (family) {
    const state: VariantState = { ...family.members[0].state };
    for (const c of family.controls) {
      const v = params?.get(c.key);
      if (v && c.options.some((o) => o.value === v)) state[c.key] = v;
    }
    return { entry: family.id, state };
  }
  const member = byMember.get(requested);
  if (member) return { entry: member.family.id, state: { ...member.state } };
  return { entry: requested, state: {} };
}

/**
 * The model the Lab builds for an entry and state: a former member id when one matches exactly,
 * otherwise the family's first member (the well car then takes `well` colours from the state).
 */
export function resolveModel(entry: string, state: VariantState): { model: string; well?: [string | null, string | null] } {
  const family = byFamily.get(entry);
  if (!family) return { model: entry };
  const exact = family.members.find((m) => family.controls.every((c) => m.state[c.key] === state[c.key]));
  if (family.id !== 'freightWell') return { model: (exact ?? family.members[0]).id };
  const [lower, upper] = WELL_CONTAINER_SETS[state.containers] ?? WELL_CONTAINER_SETS.whiteRed;
  if (exact) return { model: exact.id };
  return { model: 'freightWellA', well: state.load === 'empty' ? [null, null] : state.load === 'single' ? [lower, null] : [lower, upper] };
}

/**
 * Where an already-loaded Lab should go for a requested id: the entry and state, or null when it is
 * already there. A former id (City's "See the model" names lead units like es44acNs) resolves to
 * its family and preset; a family id takes its state from the URL params.
 * - `preset` (City's "See the model"): the target's own preset, ignoring the URL, even on the
 *   entry already shown (a City bus after XN40 Rapid opens the MARTA paint).
 * - Otherwise, returning to the entry already shown with no control keys in the URL keeps its state.
 */
export function nextEntry(current: { entry: string; state: VariantState }, id: string, params?: URLSearchParams, preset = false) {
  if (!preset && id === current.entry && !VARIANT_KEYS.some((k) => params?.has(k))) return null;
  const next = entryFor(id, preset ? undefined : params);
  const same = next.entry === current.entry && Object.keys({ ...next.state, ...current.state })
    .every((k) => next.state[k] === current.state[k]);
  return same ? null : next;
}

/** Every control key any family uses (load, paint, scheme, containers). */
export const VARIANT_KEYS: readonly string[] = [...new Set(VARIANT_FAMILIES.flatMap((f) => f.controls.map((c) => c.key)))];

/**
 * The app's URL for a view change. Leaving Models drops the model and every control key. Opening a
 * named model from City (`pending`, "See the model") drops the ambient control keys too, so the Lab
 * shows that model's own preset rather than whatever state the last family left in the query.
 */
export function viewUrl(href: string, view: string, pending: string | null, current: string | null): URL {
  const u = new URL(href);
  u.searchParams.set('view', view);
  if (view !== 'models' || pending) for (const k of VARIANT_KEYS) u.searchParams.delete(k);
  if (view === 'models') {
    u.searchParams.set('model', pending ?? u.searchParams.get('model') ?? current ?? u.searchParams.get('v') ?? 'cq400');
  } else u.searchParams.delete('model');
  u.searchParams.delete('v');
  return u;
}

/**
 * What the app's openModels asks a loaded Lab to do: City's "See the model" (`requested`) opens that
 * model's own preset; otherwise the URL's model opens with the URL's control keys.
 */
export function labOpenRequest(requested: string | null, href: string): { id: string; params?: URLSearchParams; preset: boolean } | null {
  if (requested) return { id: requested, preset: true };
  const url = new URL(href);
  const target = url.searchParams.get('model');
  return target ? { id: target, params: url.searchParams, preset: false } : null;
}

/**
 * The Lab's response to an open request: where to go (null to stay) and the URL to show, which
 * always carries the resulting entry and state (a plain return writes back the kept state that
 * leaving Models cleared).
 */
export function labOpen(current: { entry: string; state: VariantState }, request: { id: string; params?: URLSearchParams; preset: boolean },
  href: string, embedded: boolean): { next: { entry: string; state: VariantState } | null; url: URL } {
  const next = nextEntry(current, request.id, request.params, request.preset);
  const shown = next ?? current;
  const url = new URL(href);
  if (familyOf(shown.entry)) writeEntryParams(url, embedded ? 'model' : 'v', shown.entry, shown.state);
  else url.searchParams.set(embedded ? 'model' : 'v', shown.entry);
  if (embedded) url.searchParams.delete('v');
  return { next, url };
}

/**
 * The detail an address asks for: Low, and a road car's City form (`form=city`, which is a Low form,
 * so it means nothing with High). An address without `tier` gets the page's default.
 */
export function detailOf(params: URLSearchParams, lowByDefault: boolean): { low: boolean; cityForm: boolean } {
  const tier = params.get('tier'), low = tier === 'low' || lowByDefault && tier !== 'high';
  return { low, cityForm: low && params.get('form') === 'city' };
}

/**
 * What a shared model link carries: the control state, Low when it is on screen (High is the
 * default), and `form=city` when the Lab is showing a road car's City form.
 */
export function shareParams(state: VariantState, { low, cityForm }: { low: boolean; cityForm: boolean }): VariantState {
  return { ...state, ...(low && { tier: 'low' }), ...(cityForm && { form: 'city' }) };
}

/** Write the entry and its control state into a URL, dropping keys that belong to other families. */
export function writeEntryParams(url: URL, idKey: 'v' | 'model', entry: string, state: VariantState) {
  url.searchParams.set(idKey, entry);
  const keys = new Set(VARIANT_FAMILIES.flatMap((f) => f.controls.map((c) => c.key)));
  for (const k of keys) url.searchParams.delete(k);
  for (const [k, v] of Object.entries(state)) url.searchParams.set(k, v);
}
