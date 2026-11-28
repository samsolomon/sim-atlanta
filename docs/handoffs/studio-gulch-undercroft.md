# Covered spans: Gulch, GWCC and Red Deck (Studio)

- **Owner:** Studio Gulch rail agent. Coordinator: the Air city-view Claude.
- **Branch:** `samsolomon/gulch-undercroft`, PR #744. Not merged. #663 is closed in favour of it.
- **What:** Sam's direction from his review of #744 (2026-11-28). Covered rail draws as a tunnel,
  with one primitive in `web/src/city/covered-span.ts`:
  - a solid lid, used only where no building or ground already covers the track;
  - the same portal at all ten mouths;
  - an open side drawn as a dark band;
  - track and trains that stop at the back of each portal recess.

  The NS lid runs from the GWCC trench to Centennial Olympic Park Dr, following Sam's marks.
  MARTA at the Ted Turner decks needed no change. S12 (north-band track) and the NS plan are
  kept. Research and segments are in [docs/undercroft.md](../undercroft.md).
- **Ghosts:** hidden-vehicles (3b) builds freight ghosts on `coveredSpanData`. It is told the
  freight is clipped at each recess, so ghost positions come from the gap's chainage.
- **Deploy:** web rebuild plus `pnpm data:bake`. No `pnpm data`.
- **Evidence:** stills are in `docs/log/undercroft/`. The test:perf A/B and the ground audit are
  in the PR body.
- **Next:**
  - Sam's look call on the NS lid over the low plaza lawn. The DEM lost the Red Deck garage;
    raising the plaza is a follow-up.
  - Build the NS freight from the plan.
