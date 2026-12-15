# Place card: whole-card tap and observed temperature (PLAN, no production code yet)

> **Superseded in part (2026-12-15):** Sam kept Open-Meteo and dropped the NWS/KATL work, the airport wording and the provenance note. See [place-card-handoff.md](place-card-handoff.md) for what shipped. This plan is kept for the whole-card tap design and the reasoning.

Branch `samsolomon/place-card`. There is no `docs/plans/`, so this lives in `docs/handoffs/`.
Mockup: [`docs/log/place-card/place-card-mockup.png`](../log/place-card/mockup/place-card-mockup.png). The
individual stills are beside it, and the real `next.css`/`tokens.css` render them.

![Mockup](../log/place-card/mockup/place-card-mockup.png)

## What I found first (changes the shape of job 2)

- **The card already shows a temperature.** `shell.ts` `tick()` writes `72° Clear` into `.a2-wx`
  whenever the clock is the real present and `weatherFresh()` passes. The number is Open-Meteo's
  `temperature_2m`, fetched through our own `/api/weather` (`worker/src/index.ts`, 10 min cache).
  **That is a model value for a lat/lon, not an observation**, yet the tier line calls it "weather
  reported". So job 2 is mostly *replace the source with a real observation, give it its own slot
  and `°F`*, not add a number from nothing.
- **There is no thermometer control on `main`.** `grep -i thermo` over `web/src`, the icon set
  (sun, moon, cloud…) and `docs/ui-controls-brief.md` finds nothing. The two things on the card
  that say "weather" are the sky glyph and word on the right of the time (`.a2-wx`) and the
  Auto/Clear/Rain/Fog/Storm row in the opened panel. I treat `.a2-wx` as "the control on the
  right". If Sam means something else, see open question 3.
- **KATL works with no key.** `api.weather.gov/stations/KATL/observations/latest` answered today
  (3 °C, `qualityControl: V`). Recent history: 20:20, 19:55, 19:52, 18:52, 18:35, 18:30 UTC.
  Hourly METAR at :52, with specials in between; gaps up to an hour. Values are °C at 0.1 or
  whole-degree precision.

## Change 1: whole-card tap

**Files:** `web/src/ui/next/next.css` (subject block, lines ~94–135), `web/src/ui/next/shell.ts`
(only if the label changes; the click wiring at `open.addEventListener('click', …)` stays).

Pattern: the existing `<button class="a2-subject-open">` stays the one real control (role, name,
`aria-expanded`, `aria-controls`, Enter/Space all already work). Stretch it over the card:

```css
.a2-subject:not(.a2-open) .a2-subject-open::after { content:''; position:absolute; inset:0; border-radius:inherit; }
.a2-subject .a2-link { position:relative; z-index:1; }   /* Now stays its own target */
```

- **No double fire.** "Now" is a sibling of the button inside `.a2-subject`, lifted above the
  overlay; its click never reaches the button. The chevron and time are inside the button, so
  they're simply part of the target. No nested buttons, no JS delegation, no `stopPropagation`.
- **Closed only.** When the panel is open the overlay is off, or it would cover the slider and
  segments. The header row (the original button) still closes it.
- **States, glass style.** Hover: the card's glass gets the `--a2-sep` tint, inside
  `@media (hover:hover) and (pointer:fine)` so a phone tap leaves nothing stuck. Press: `:has(.a2-subject-open:active)` scales to .99.
  Focus ring: `.a2-subject:has(.a2-subject-open:focus-visible)` outlines the whole card with
  `--a2-focus` (the inner button's own ring is suppressed, otherwise it would trace a tiny rectangle).
  `cursor:pointer`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`.
- **Phone.** Card is ~80–100 px tall, well over 44 px. The card is a DOM element over the canvas, so
  a drag that starts on it never reaches the City/Map camera handlers, and a drag that starts on the
  canvas never fires a click on the card. The existing outside-click handler (`subject` is in its
  allow list) is unaffected. A finger that wobbles a few px still counts as a tap, which is the same as today's button.
- The panel's `aria-label` on the button already reads place, time, weather, tier; it gains the
  temperature (below).

## Change 2: observed temperature

### Source and cost
**Recommendation: NWS `KATL` latest observation**, fetched by the worker, folded into the existing
`/api/weather` response as an optional `observation` field.

| | NWS KATL (proposed) | Open-Meteo (today) | aviationweather.gov METAR |
|---|---|---|---|
| Real observation | yes (ASOS/METAR) | no, model analysis | yes, same sensor |
| Key | none | none | none |
| Place | airport, ~13 km south of Five Points | the lat/lon we ask for | airport |
| Cadence | hourly + specials | 15 min model steps | hourly + specials |

I'd keep Open-Meteo for the **sky** (cloud/rain/fog fractions feed the scene; NWS gives no
fractions) and use NWS only for the **number**. aviationweather.gov is the fallback if
api.weather.gov proves flaky; same data.

- **Per-visitor cost: none beyond today.** One upstream NWS call per edge location per 10 min
  (`caches.default`, key `/api/weather`). Folding into `/api/weather` means no extra worker
  invocation per visitor poll (a second route would double requests against the free tier's 100k/day).
- **User-Agent:** a generic client string, `weather-client/1.0`. No name, no email, no project
  detail. (Existing `bus.ts` sends `sim-atlanta/1.0` to MARTA; I'd not reuse that for NWS.) NWS
  recommends a contact in the UA but doesn't enforce it. **If it ever blocks us I'll ask Sam rather than add one.**
- Request: `GET https://api.weather.gov/stations/KATL/observations/latest`, `Accept: application/geo+json`,
  `AbortSignal.timeout(8000)`.

### Worker route shape
`GET /api/weather` (unchanged route) →
```json
{ "current": { "...Open-Meteo, unchanged..." },
  "observation": { "station": "KATL", "tempF": 72, "observedAt": 1765830000000 } }
```
- `current` and `observation` are fetched with `Promise.allSettled`; each is optional. Either can
  be absent; the client treats them independently. An old client ignores `observation`, a new
  client talking to an old worker simply has none: forward and backward safe.
- Normalizer (`worker/src/weather.ts`, new, like `marta.ts`): `tempF = round(C*9/5+32)`; reject a
  non-number, `qualityControl` `X` or `Q`, a timestamp more than 5 min ahead, or one older than the
  limit below. Never forwards raw NWS JSON.
- Cache: `caches.default` 600 s when both parts succeeded; 120 s if either failed (so a half answer
  heals within 2 min instead of holding for 10). Headers as today: `serveSnapshot()` rewrites to
  `Cache-Control: no-store` plus a current `Date`, so the tab cannot hold a stale one; ACAO `*`.
- No secret is involved; nothing logged; upstream errors return a fixed string.
- Types: add `WeatherObservation` to `web/src/model/types.ts` (the worker already imports types from there, as `bus.ts` does).

### Truth tier and the clock rule
- A KATL reading is **`reported`** (observed), never `live`. It carries `station` and `observedAt`.
- Shown **only** when `s.realTime && weatherChoice === 'Auto' && observationFresh(obs)`: the same
  gate `wxNow` already uses. At a shifted/sped-up clock **or** when a sky is chosen, the number is **hidden**.
  Hiding when a sky is chosen matters: a card saying `Chosen: Rain` next to an observed `72°F` would be a contradiction.
- **Shifted clock, options:** (a) hide, **recommended**; (b) a climatological "typical" value
  labelled `inferred`. (b) needs a monthly-normal dataset in the pipeline, adds a number beside
  the clock that reads like a forecast, and sits badly with "never show a guessed weather
  condition as real". Offered to Sam as a decision, not built.
- Scene-wide words (Live / Timetable / Inferred) **unchanged**. The tier line keeps `Live trains · weather reported`. No change needed.

### Staleness and failure
- **Drop a reading older than 90 minutes.** KATL's routine report is hourly, specials fill gaps,
  but the last four ordinary gaps were up to 60 min; add up to 10 min of edge cache and a 10 min
  poll interval, and an on-time reading can be ~80 min old at its worst. 90 min tolerates one
  late hourly report and still drops a station that has gone quiet. (Open-Meteo's current 60 min limit
  is for 15-min model steps and doesn't fit hourly METAR; keep both constants, separate.)
- Age is computed like `weatherFresh()`: server-relative age at fetch plus `performance.now()` delta, so a wrong client clock neither hides nor keeps a reading. Re-checked every `tick()` (2 Hz), so it vanishes mid-session when it ages out.
- Feed down, malformed, or stale → **no number at all** (slot hidden, no placeholder, no "—").
  The sky glyph and tier line behave as today. Never fall back to Open-Meteo's `temperature_2m`.
  `Weather.tempF` (model) is removed from the display path.

### Wording, placement, and the sky control
- Card line (desktop and phone): `2:40 PM ⌄  72°F  ☀ Clear`. The temperature is plain bold text
  between the time and the sky glyph; it is **not** an icon and gets no thermometer glyph, so
  nothing resembles a control. The glyph + word stay the sky (`.a2-wx`) and are unchanged.
- Shifted clock: `2:40 PM ⌄ ☀` and `Timetable · illustrative sky` (as today). Chosen sky at the
  present: `Chosen: Rain`, no temperature.
- Provenance: the temperature carries `title="Observed at Hartsfield–Jackson Airport, 20 min ago"`
  (the word *airport* is the honest caveat: it can read a few degrees off downtown). The button's
  `aria-label` gains `, 72 degrees Fahrenheit` (`aria-label` can't carry the title). Touch has no tooltip,
  so the opened panel's Weather heading also gets a quiet right-aligned note: `72°F at the airport · 20 min ago`.
  Shown only when the number is on the card.
- What the sky control says while the temperature is up: nothing different. Its word is the
  observed-sky word at Auto, which is the model today (see risks).

## Tests
- `worker/src/weather.test.ts` (new, pattern `marta.test.ts`/`bus.test.ts`): normalizer (°C→°F
  rounding, QC `X`, future/old timestamps, null temperature); `index.test.ts`: both fetches in
  parallel, `observation` absent when NWS fails and `current` still served, 600 s vs 120 s cache,
  UA header is exactly the generic string, response never contains the MARTA key.
- `web/src/core/weather-fresh.test.ts`: `observationFresh` at 89/91 min, a client clock a year off,
  and a reading with no server age. `getCurrent` parse of the new shape; old-shape body still works.
- Contract: worker output parses with the web parser, both importing `WeatherObservation` from `model/types.ts` (a fixture test, same idea as `*.contract.test.ts`).
- Browser (`web/tests/`, runs on a Mac, not CI): whole-card click opens; click on Now calls
  `backToNow` and does **not** open the panel; Enter/Space on focused card opens; open panel's slider still drags (overlay off); touch tap leaves no hover; temperature present at the real
  present, hidden at `?t=…` and at `Chosen`.
- Visual: screenshots of the card day/night, with and without, at 1440 and 390 (the stills above, redone in the real app); `docs/build-log.md` entry.

## Perf, deploy, risks
- **Perf:** none expected. One more text node, set only on change inside the existing 2 Hz tick; no
  meshes, materials, programs or textures. No `test:perf` needed.
- **Deploy:** **worker redeploy required** (new field and fetch) **and** a `web/dist` rebuild. No
  `pnpm data`. Safe in either order (optional field).
- **Risks:** (1) airport ≠ downtown, a few °F of difference and, at night, sometimes more.
  (2) The sky word at Auto is still Open-Meteo's model while the number is a real observation:
  both can be "right" and still disagree (model `Clear`, KATL `Cloudy`), and the tier line says "weather reported" for both. (3) `api.weather.gov` is occasionally slow or returns old data from `/latest`; the 8 s timeout, the QC filter and the 90 min drop are the guard. (4) The overlay approach relies on `:has()`; already used in this stylesheet. (5) Whole-card cursor/hover could make the card look like it hides more than it does; the chevron stays as the cue.

## Decisions for Sam (top three first)
1. **Which temperature?** KATL airport observation (real, ~13 km south, hourly), or keep Open-Meteo's
   modelled value at the downtown lat/lon (smoother, 15 min, but not an observation, so it can't be called `reported`). Recommend KATL, worded "at the airport".
2. **Shifted clock:** hide the number (recommended), or show a typical value labelled `inferred`.
3. **The "thermometer control".** None exists on `main`. Is it the sky glyph + word (`.a2-wx`) that I've
   treated as it, the Weather row in the panel, or something in another branch/build?
   This decides where the number sits and what the sky control says beside it.
- Also: (4) Should the sky *word* come from the same KATL observation (`textDescription`) so number and word agree, accepting that the scene's cloud fractions would still be modelled? (5) Is the generic UA `weather-client/1.0` fine, and should a contact ever be required, who supplies it? (6) Scene-wide label wording: **no change proposed.** If Sam wants the tier line to separate "temperature observed" from "sky modelled", that is a wording decision for Sam: options are (a) leave `weather reported`; (b) `temp reported · modelled sky`; (c) `weather reported` only when both parts are observed, else `illustrative sky`. I don't recommend (b).
