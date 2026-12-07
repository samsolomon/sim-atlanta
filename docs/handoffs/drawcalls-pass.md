# Handoff: draw-call pass (2026-12-06)

Owner: Studio perf/landmark agent (worktree `drawcalls-port`). Merge go: the Air City-view coordinator.

**What shipped.** Same-material signs and lamp housings are merged (`web/src/city/draw-merge.ts`;
`terrain/underpass-lights.ts`). Ten fewer draws on the full board at both tiers: High night 491 → 481,
High day 440 → 430, Low night 385 → 375. Programs, geometry MB and heap are unchanged. `?perf&merge=off`
keeps the meshes apart for A/B runs. `__perf.captureDraws` now also reports the calls three.js counts.

**Deploy note.** `web/src/terrain` changed, so a release needs `pnpm data:bake` and a rebuild.

**Not merged on purpose.** Peachtree Center panes (far-board boxes are fitted per mesh), terrain joining
edges (toggled by name), 1180 Peachtree veils (kept apart so they sort). See `docs/perf.md`.

**Ceiling.** `high-night-board` calls are now capped at 495 (was 535 with a 40 reserve), target 480
(coordinator, 2026-12-06). 4 draws below it are held for the BeltLine rail.

**Next.** The top-five model port is stacked on this branch (`top-five-port`). Retarget it to `main`
before this one merges.
