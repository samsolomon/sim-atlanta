# Highland Avenue abutment: tan sandstone ashlar

- Change: `web/src/terrain/highland-underpass.ts` only (plus its test and docs). Bigger irregular
  blocks (courses 0.5 to 1.0 m, blocks 1.0 to 2.8 m, fixed hash), a lighter sandy tan, each block's
  lower part a shade darker, joints a darker tan, and stones 1.2 cm proud of the joint plane.
- Why the joints were black: the ink pass (`vignette/ink.ts`) inks a depth step above about 0.15% of
  the distance; the old 6 cm set-back tripped it. Do not raise `SET_BACK` without checking the crops.
- Evidence: the Commons photo of the abutment shows rough tan sandstone ashlar, not brick (see
  `docs/landmarks/old-fourth-ward.md`). No night photograph found.
- Budget: vertex colour on the structures mesh, so no new program and no texture. Quads at the
  surveyed ground: 824 (first regular wall), 816 (first redraw), 756 now. A test holds it at 824 or
  fewer. `test:perf` was not re-run.
- Stills (BEFORE = main at the time, 2 PM and 10 PM, High and Low, full-size crop and wider views):
  `docs/log/abutment-stone/`. At 160 m the wall is hidden under the deck. It is dark at night.
- Review: Grok. Round 1 (first redraw) found the end-sliver reversed quad. Round 2 on the first
  redraw was MERGEABLE. One round on the second redraw: only a visual-only note, answered by the stills.
- Release: `terrain/` changed, so `pnpm data:bake` and a rebuild of `web/dist`. No `pnpm data`.
