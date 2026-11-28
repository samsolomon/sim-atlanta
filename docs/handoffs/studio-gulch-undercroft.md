# Gulch undercroft (Studio)

- **Owner:** Studio Gulch rail agent. Coordinator: the Air city-view Claude (run run_348717205e38).
- **Branch:** `samsolomon/gulch-undercroft`. The commit is in the PR.
- **What:** the downtown freight runs under decks on columns (U1–U5), and the north band's track
  (S12) is drawn. #663 is closed in favour of this PR; its hillside portals are not kept.
  [docs/undercroft.md](../undercroft.md) has the research, estimates, segments and the NS freight
  plan.
- **Deploy:** web rebuild plus `pnpm data:bake` (the terrain slots stale the staged ground bakes).
  No `pnpm data`.
- **Next:** Sam's look call on the NS plaza deck strip; whether to raise Georgia International
  Plaza to deck level (the DEM lost the Red Deck garage); then the NS illustrative freight plan.
- **Evidence:** before/after composites in `docs/log/undercroft/`. test:perf A/B and the ground
  audit are in the PR body.
