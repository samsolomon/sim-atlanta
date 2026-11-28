# Gulch undercroft (Studio)

- **Owner:** Studio Gulch rail agent. Coordinator: the Air city-view Claude (run run_348717205e38).
- **Branch:** `samsolomon/gulch-undercroft`, PR #744. Reviewed head 2ae8602ac (code), plus stills and this handoff. Not merged.
- **What:** the downtown freight runs under decks on columns (U1–U5), and the north band's track
  (S12) is drawn. #663 is closed in favour of this PR; its hillside portals are not kept.
  [docs/undercroft.md](../undercroft.md) has the research, estimates, segments and the NS freight
  plan.
- **Deploy:** web rebuild plus `pnpm data:bake` (the terrain slots stale the staged ground bakes).
  No `pnpm data`.
- **Blocking merge:** Low geometry is 165.6 MB against the 165 reserve (+1.4 MB vs merge-base). It needs the 9 MB offset branch first, or a further trim. High-night calls are +4 (489 of 495), over the +2 aim.
- **Unverified after round 2:** the ground audit (last run 372b72751). Re-run `pnpm audit:ground` on both tiers.
- **Next:** Sam's look call on the NS plaza deck strip; whether to raise Georgia International
  Plaza to deck level (the DEM lost the Red Deck garage); then the NS illustrative freight plan.
- **Evidence:** before/after composites in `docs/log/undercroft/`. test:perf A/B and the ground
  audit are in the PR body.
