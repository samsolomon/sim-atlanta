# R53: follow line shows the Position row's tier (design audit finding 1)

**Fixed.** A followed live train read "Placed between reports … Inferred" on its Position row and
"position Live" on the follow line, which chipped the follow's source tier. `positionChip` in
`web/src/map/card.ts` now makes the Position row's chip, and `web/src/map/follow-line.ts` builds
the follow line from that same function (bus: the bus card's `position.tier`; freight:
illustrative). `follow.tier` is unchanged: follow and handoff logic still compare it with the
train's source tier. A vehicle that can't be found gets no position chip.

**Visible wording change.** A timetable train's follow line read "Scheduled · not live"; it now
reads "Scheduled", as its Position row does. The corner still says "Timetable".

**Checks.** `follow-line.test.ts` covers live on track, raw live, undated, expired timetable and
timetable, under the drawn, tunnel, cover and out-of-view notes (three cases fail with the chip
put back to `follow.tier`). `pnpm test` and `pnpm build` passed. Browser: live drawn and tunnel
trains and a shifted clock at 1440 and 390, with `/api` proxied to the live site.
Stills in `docs/log/follow-tier/`.

**Seen, not changed** (other places where two chips can differ):
- City's "inferred berth" and "inferred track" rows can sit beside a Position row that says
  Scheduled. Both describe where the train is.
- "All stops" picks its chip separately in `main.ts` (`projectedFrom` / `timed`), not from the
  Next stop row's `t.s.tier`. They agree for the cases read in source.
- `busCard` words tiers with `TIER_LABEL` and train rows with `TIER_WORD`, so one tier can read
  two ways ("Scheduled · not live" / "Scheduled", "Reported average" / "Reported").
