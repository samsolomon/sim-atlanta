# Highland Avenue underpass (East S8)

- Change: `web/src/terrain/highland-underpass.ts` paints the seven placed columns and stands the stone
  abutment, drawn into the structures mesh from `drawEastTrail`. A test holds the column positions to
  `terrain/piers.ts` placement (it skips without data).
- Stacked on the East S8 trail branch. Stills: `docs/log/highland-underpass/`.
- Perf (timed, Low, low-east entries): geometry stay 130.9, visit 126.6, walk 188.2,
  seams 171.0 MB. Sweep programs 81 Low, 97 High, none compiled after ready.
- Release: `terrain/` changed, so run `pnpm data:bake` and rebuild `web/dist`. No `pnpm data`.
- Abutment close still: `docs/log/highland-underpass/abutment.jpg` (matched cameras, High, built at
  the final head). The wall sits in the deck's shadow, so the stone reads dark; seen from behind it is
  a plain brown slab. At 10 PM it is nearly black, like everything under the deck.
