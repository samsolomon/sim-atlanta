# Row 1 data handoff (2026-11-30)

Owner: the row1-data agent on the Mac Studio (worktree `row1-data`, branch
`samsolomon/row1-data`). Coordinator: the Air City-view Claude. Merge only on the coordinator's go.

## Done

Step 1 of the [south-band build sequence](../south-band-plan.md): `summerhill-north` is staged as
data. City doesn't load it. Counts and rebake commands are in that doc's "Step 1: staged";
sources, hashes and excluded ids are in
`pipeline/prototypes/square-board/summerhill-north/inputs.json`.

- OSM: road-kit's snapshot, taken unchanged from `samsolomon/i20-row1-ways` @ 472fde1ae
  (sha256 311e7405…). It reached main with #777.
- Tests: `south-rows.test.ts`, `test_south_rows.py`, and `rebake_buildings.py --check`.
- Crowns (not in `inputs.json`): `pipeline/prototypes/expanded-canopy/summerhill-north.json`, 1,022
  (458 on Low), sha256 `57cf8d1c9d046e14…`.

## For the next owners

**Streaming (increment 4)**
- Staged at `data/scene/square-board/summerhill-north/{ground.json,ground.i16,context.json}`.
- The row is not in `sections.ts`, `midtown-rows.json` or any bake. Register it there.
- When you register it, delete the "is not registered with City yet" test in
  `web/src/square-board/south-rows.test.ts`: it fails as soon as the row is in `bounds`.
- The white masses and WPH2 deck section are yours. `board.bin.gz` is unchanged here.
- Parent seam: `south-band`, z 1100.

**Road kit (B)**
- Ramp ways in R2 and R3 are `bridge: true` runs in `context.roads`, ids not carried. No
  profiles past z 1100; `southConnectorTransport` keys its profiles on south-band's clipped ends.
- `terrainTransport.roads` is empty, as on south-band: City derives it from `context.roads`.
- MARTA's viaduct (R1) is not in the context. South-band's context carries none either.

**Landmark task**
- The cauldron tower (`osm:way:260646639`, 138 m², OSM height 46.6 m) would draw as a solid
  generic block until its model replaces it. Lidar tops out at 38.6 m (south-band plan).
- Grant Mansion (`osm:way:271021207`) is excluded until row 2.

## Look at these when the row first draws

From the second Codex review (plausible; need the row wired to see):

- `osm:way:271168933` is split at z 1100 and its halves' footprint minima differ by about 2.4 m, so
  the two roofs may step. Camera `-972,1100,0,60,180`.
- South-band's published crown at (1590.5, 1098.5), radius 7.5 m, may reach into the row's house
  `osm:way:271020500`. Published crowns weren't moved. Camera `1594,1105,180,60,180`.

Others:

- 17 buildings across z 1100 draw at City's default height on both sides. Giving them estimates
  means changing south-band's context, which changes today's board.
- GSU Convocation Center: 9.2 m, a Microsoft ML estimate. It is an arena, so likely low.
- Mechanicsville Branch Library (`osm:way:1056284749`) is one of the 17. Overture's lidar figure
  for it is 26.7 m, which looks high (not checked in imagery): verify before using it.
- Other estimates over 14 m on footprints of 300 m² or more are kept as they come.

## State

- Deploy needs `pnpm data`, a `web/dist` rebuild and a redeploy (about 150 KB of new static files
  that nothing fetches yet).
- No services running; no perf lock held.
- Local only, gitignored: `data/raw` (GTFS, and lidar and canopy crops copied from
  `south-band-prep`), `web/public/data`. `.venv` is a symlink to `~/Developer/sim-atlanta-pyenv`;
  don't commit it.
- Rasters used: the pinned USGS tile and `UTCMosaic2023.tif` under
  `~/Developer/sim-atlanta-handoff.iUkOmT/handoffs/studio-canopy/data/raw/`.
- `square_board_audit.py` reports 15 named roads crossing the seam, all at 0.00 m.
- `residential_landuse.py` expects exactly 12 staged boards and already found more before this
  row; not changed.
