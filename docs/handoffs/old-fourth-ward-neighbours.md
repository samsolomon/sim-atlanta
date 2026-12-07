# Old Fourth Ward item 4: the buildings beside Ponce City Market (started 2026-12-07)

Owner: the east-s6 agent (worktree `east-s6`, branch `old-fourth-ward-neighbours`).

## Settled

- **Don't chase the ink line beside Ralph McGill.** It is the outline of real ground: S7 grid node
  x 2840, z −1520 stands 1.1–1.8 m above its east and west neighbours, and the USGS 1 m DEM shows a
  spur of the old rail embankment there, about 4 m wide. Coordinator, 2026-12-07: leave it.

## Footprints (S7)

- Overline Residences: `osm:way:1139043886`, drawn 19.7 m (inferred), about 66 × 123 m.
- Forth: `osm:way:1229184074`, the unnamed `hotel` outline beside it, no height in the data.
- New Realm Brewing: `osm:way:961282227`. Two Urban Licks: `osm:way:211747265` (matched by position).

## Done (first PR)

- `web/src/city/overline-forth.ts`; sources and estimates in `docs/landmarks/overline-forth.md`.
- Stills: `docs/log/old-fourth-ward-neighbours/`. Cameras (`?view=city&east=1&dev&mindist=20&cam=`):
  pond `2548,-1615,102,72,390`, above `2552,-1610,10,35,330`, north `2565,-1625,160,66,260`.
- High night full board with `?east=1`: 484 (ceiling 495). Close view (`2552,-1610,48,66,150`)
  geometry: Low 149.7 → 150.3 MB, High 223.7 → 224.4 MB.

## Next

New Realm Brewing and Two Urban Licks, as their own PR. No night photo of either was found yet.
