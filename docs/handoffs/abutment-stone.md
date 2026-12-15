# Highland Avenue abutment: tan sandstone ashlar

- Change: `web/src/terrain/highland-underpass.ts` only. The abutment's colours go from brown to tan
  and grey-brown, the joints from brown to a neutral dark, and the coursing from regular 0.6 by
  1.35 m to irregular (courses 0.45 to 0.75 m, blocks 0.8 to 1.9 m, fixed hash).
- Evidence: the Commons photo of the abutment shows rough tan sandstone ashlar, not brick (see
  `docs/landmarks/old-fourth-ward.md`). No night photograph found.
- Budget: vertex colour on the structures mesh, so no new program and no texture. Quads at the
  surveyed ground: 824 before, 820 after; a test holds it within 5%.
- Release: `terrain/` changed, so `pnpm data:bake` and a rebuild of `web/dist`. No `pnpm data`.
