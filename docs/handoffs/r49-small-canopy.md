# R49 small fixes, PR 2: dropped leaf clumps no longer drawn

- `vignette/world.ts` `seasonSteps` compacts the canopy instances (`canopy.count`) instead of writing zero-scaled
  ones, and drops `boundingSphere`/`boundingBox` on canopy, pines and branches at each season change, so a bound
  from a barer day can't cull trees that came back. `trees/generic.ts` counts instance capacity for the species budget.
- No ceiling was changed. Decision: coordinator, 2026-12-12 (compaction only; branch caps stay).
- Matched frames against main (grain and AO off, AO is not deterministic): High and Low City at 20 Nov, 14 Dec and
  1 Apr, fresh and jumped in one session, and the vignette: all identical (`docs/log/bare-canopy/matched.jpg`).
- Release: the usual `data:bake` (any `web/src` edit restales it) and rebuild. No data or worker change.
