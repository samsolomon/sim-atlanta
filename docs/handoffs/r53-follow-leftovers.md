# R53: follow-card tier leftovers (follow-up to #1016)

No tier changed meaning. Three wording and consistency fixes.

1. **City's drawn rows.** "Track" and "Brookwood berth" are now "Drawn track" and "Drawn berth", sit
   under Position, and say what is estimated: "North Line open cut, on an estimated alignment" and
   "Brookwood Main 1 beside the island; the timetable names no track". Position keeps its own chip.
2. **All stops.** The note's chip is now made from `t.s.tier` with the Next stop row's words
   (`allStopsHTML` in `map/card.ts`, moved out of `main.ts`). A live train's untimed list has no chip.
3. **Matched line.** "matched to the nearest live train" is now "matched to the nearest train in the
   live feed" (or "in the timetable"), so "live" names the source, not the position beside it.

**Checks.** New tests in `follow-line.test.ts` and `card.test.ts`; `tsc`, `src/map` tests and
`pnpm build`. Browser at 1440 and 390 with `/api` proxied to the live site: a shifted clock
(2026-12-16), an expired MARTA timetable (2027-05-10: card, follow line and All stops all read
Inferred), and a real handoff at the present clock. Stills in `docs/log/follow-leftovers/`.

**Not changed.** `busCard` still uses `TIER_LABEL` while train rows use `TIER_WORD`.
An expired Amtrak timetable was not opened in the browser.
