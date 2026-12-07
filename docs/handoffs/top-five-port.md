# Handoff: top five unmerged models (2026-12-06)

Owner: Studio perf/landmark agent (worktree `drawcalls-port`, branch `top-five-port`). Merge go: the Air
City-view coordinator.

**Ported** (model code only, fresh commits; the old branches stay unmerged): American Hotel, 30 Allen Plaza,
W.D. Grant, Ellis Hotel, 260 Peachtree roof-bay cars. Sources, lighting seen, estimates, cameras and
before/after stills: `docs/log/ui/top-five-port/`.

**Cost against main after the draw-call pass:** High night full board 481 → 482 (ceiling 495), programs
unchanged, about +0.4 MB geometry. `FACADE_GLOW_RUNS` is 24 (was 16) so downtown cell 0,-1 keeps its one
lit-wall draw; a fixed 18-range test guards it.

**Night.** W.D. Grant and 30 Allen light about the generic downtown share, with lit lobbies (coordinator).

**Gaps.** No American Hotel canopy downlights; a small 30 Allen lantern. 30 Allen's daylight source page errored on re-check. No reliable Grant night photo.
Not checked on a real A16.
