# Studio east rows S1–S5, S7–S11 handoff (2026-12-06)

Owner: the east-s6 agent (worktree `east-s6`, branch `east-rows-stage`). Coordinator: Air.

## Done

- Data for the ten rows through `square_board.py --section east-rows` (pack sizes in
  `docs/east-extension-plan.md` §5); `fetch_east_osm.py` downloads one archive per row.
- `eastRowTable` and `EAST_ROWS` hold all eleven rows; `CITY_EAST_AREAS`, road lint and the web
  tests follow. `SquareMosaic.joins` drops a parent's east join unless east is on.
- Stills: `docs/log/east-rows/`.

## Open

- S1 and S11 load only with their unloadable parent (R16, Summerhill north) resident.
- The bake of `scene/boards.json` and `placeholder/east.bin.gz` changes; every other baked file is
  byte-identical to main's (checked by baking main in a temporary worktree).

## Deploy

`pnpm data` is not needed (the packs are committed); `node scripts/stage-square-board.mjs`,
`node scripts/stage-canopy.mjs`, `pnpm data:bake` and a rebuild of `web/dist` are. Redeploy.

## Landmarks seen per row (for later; OSM names, generic massing today)

- S1: Morningside Nature Preserve.
- S2: Wildwood Park, Rock Spring Presbyterian Church.
- S3: Piedmont Park, Atlanta Botanical Garden, Haygood Memorial Methodist.
- S4: Piedmont Park, Orme Park, Atlanta Ballet Center for Dance Education.
- S5: Piedmont Park, Midtown High School, Park Tavern, Midtown Promenade, Eastside Trail.
- S7: Carter Presidential Library, Freedom Park, Historic Fourth Ward Park.
- S8: Springvale Park, Inman Park–Moreland, Freedom Parkway bridge at x 1800.
- S9: MLK Birth Home, Freedom Hall, Historic Fire Station No. 6, MARTA East Line corridor.
- S10: Trees Atlanta Kendeda Center, Cabbagetown, Abernathy Freeway.
- S11: Grant Park.

Merged as #852 (c98dfe8ab). Open items routed to streaming: `road-lint --east` can't mount a row since
#850, and S1/S11 have no parent under `?east=1`.
