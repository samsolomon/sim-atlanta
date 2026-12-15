# Place card: whole-card tap, and honest weather words (R52)

![The card in the real app](../log/place-card/place-card-real-app.png)

![Hover and City view](../log/place-card/place-card-city-hover.png)

**Deploy:** web rebuild only. The worker is unchanged (no new route, no new upstream call). No `pnpm data`.

## What changed
- **Whole-card tap.** The closed card opens Time & weather from anywhere on it. The one real
  `<button class="a2-subject-open">` is stretched over the card (`::after`, `inset:0`), so role, name,
  `aria-expanded`, Enter and Space are unchanged. "Now" is a sibling lifted above the overlay: its
  own target, no double fire. The overlay is off while the panel is open (it would cover the slider).
  Hover tints the whole card (`--a2-hover`; the time pill has no hover of its own while the card is closed), only under `(hover:hover) and (pointer:fine)`; press scales to .99 (not with reduced
  motion); keyboard focus draws one ring round the whole card; `touch-action: manipulation`.
- **Temperature** is its own span between the time and the sky: `38°F`. It comes from the **same
  Open-Meteo reading as the sky word** and shows and hides with it. Existing gate, unchanged:
  real present only, Auto sky only (a chosen sky already hid the reading, so `Chosen: Rain` never sits next to a number), a fresh reading only.
  At a pinned, shifted or sped-up clock, after a failed fetch, or when stale: no temperature. Never a placeholder.
- **Truth tier.** Open-Meteo is a model, so the sky word and temperature are `inferred`
  (`Weather.tier`; presets are `illustrative`). The card no longer says "weather reported": the tier
  line reads `Live trains` (or `Timetable`), and `illustrative sky` only when the sky is not the present's.
  `confidence().skyObserved` is now `skyModelled`. Key and About say: modelled current conditions, Open-Meteo, present only. `docs/data-model.md` and `docs/ui-controls-brief.md` updated. No other scene-wide wording changed.

## Staleness limit
`WEATHER_MAX_AGE_MS` in `web/src/core/weather.ts`: **60 minutes**, unchanged. Open-Meteo's current
conditions step every 15 min and the edge caches for up to 10 min, so a normal reading is at most
about 25 min old; an hour allows a late model run. Age runs from the server's Date header plus a
monotonic clock, so a wrong client clock neither hides nor keeps a reading; it is re-checked twice a second.

## Tests
- `web/src/ui/status.test.ts`, `web/src/core/weather-fresh.test.ts`: the new words, no "reported", `tier: 'inferred'`.
- `web/tests/place-card.test.ts` (real Chrome, needs `public/data/ga`): background tap opens; Now does not open the panel and returns to the present; Enter and Space open; the open panel's slider still drags; no temperature at a pinned clock. Reverting the overlay CSS fails the first test.
- Phone: 390 px device emulation with touch, stills below; the hover rule cannot apply on a coarse pointer, so a tap leaves no tint.

## Stills (real app, dev build, map view)
`docs/log/place-card/`: `place-card-real-app.png` (composite) and the singles. The real present
(live `/api/weather` through a scratch proxy) shows the temperature; `?t=…&speed=0` shows none.
The "night" still at the real present is the dark theme forced by hand (it was 4 PM); the night
still at a pinned clock is the app's own night. The first CSS mockups are in `docs/log/place-card/mockup/` and the original design in [place-card-plan.md](place-card-plan.md).
