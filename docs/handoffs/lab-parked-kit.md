# One parked-car kit: Phipps, and what is left · 30 December 2026 · Refs #1393

Branch `samsolomon/lab-parked-kit`, from main at f9fddb398. **Only Phipps Plaza changes, on the Buckhead strip, which is off for visitors.** Its garage roof had box cars on High and none on Low. Its surface lots were empty. Both now have kit cars on both tiers.

**Stills: not taken yet.** The render job is queued.

## Where parked cars stand now

"Triangles" are the cars alone, counted from the meshes.

| Place | Form now | Cars | Triangles now | State |
| --- | --- | ---: | ---: | --- |
| **Phipps garage roof** | Kit, baked into the mall's mesh | 12 Low, 28 High | 1,462 Low, 3,432 High | **Done here.** Was boxes on High, none on Low |
| **Phipps surface lots** | Kit, instanced like Lenox | 33 Low, 70 High | 4,080 Low, 8,826 High | **Done here.** Was empty |
| Lenox roofs and lots | Kit, instanced | 323 Low, 809 High | 40,390 Low, 102,864 High | On main. PR #1452 changes the mix. Not touched |
| The Landmark (`landmark-deck.ts`) | Kit, baked | 16 | 1,980 | On main |
| `international-garage.ts` | Kit, baked | 10 | 1,194 | On main |
| `peachtree-international-deck.ts` | Kit, baked | 8 | 962 | On main |
| Atlantic deck (`terrain/atlantic-deck.ts`) | Kit, baked, High only | 6 | 720 | On main. See "Needs a decision" |
| `peachtree-260-parking.ts` | Old sedan | 7 | 728 | Waits for #1418 |
| `marchon-parking.ts` | Old sedan | 7 | 728 | Waits for #1418 |
| Eight decks in `parking-deck.ts` | Old sedan | 252 | 26,208 | Wait for #1418 |
| East Portal lots | Road models, not the kit | | | Shaped since #1352. Its own page, not City |
| `kroger-725.ts`, Dillard's | None | 0 | 0 | Nothing to replace |

The brief listed the Atlantic deck as off with six old sedans. On main it has six kit cars, and an earlier handoff says it has been on by default since #1440.

## Phipps

- **Roof.** The stalls sit either side of the aisles the deck draws. Stalls near a light pole stay empty. Low's 12 stalls are among High's 28. The cars come from the whole catalogue through `appendParkedCars`, #1456's packed path. They add no draw and no program.
- **Surface lots.** 252 stalls fit beside the mapped parking aisles, on the paving traced in `tile_malls.json` and clear of mapped buildings. An eighth are taken on Low and just over a quarter on High. `phipps-lots.json` holds the places.
- **No bay lines.** Phipps's lots have none painted, so the cars stand on plain asphalt. The stalls are inferred and the cars illustrative.
- **Lot cars wait for the detailed ground**, as at Lenox. The roof cars come with the mall's near form.
- **The Model Lab is unchanged.** It keeps its boxes.

| Files | What |
| --- | --- |
| `web/src/city/tiles/phipps-cars.ts`, `.test.ts` | Roof stalls, the roof's cars, the lots' list and their tests |
| `web/scripts/tiles/park-phipps.mjs` | Writes `phipps-lots.json` and the test's lamp and tree list |
| `pipeline/scripts/tile_stalls.py` | Takes `phipps` as a fourth argument. Lenox's output is byte-identical to before |

### Cost against the budgets

| | Low | High |
| --- | ---: | ---: |
| Near form, before → after | 2,584 → 4,046 triangles | 4,444 → 7,798 |
| Near form reservation | 2,600 → 4,200 | 6,200 → 8,000 |
| Lot cars, own ledger line | 4,300 triangles, 3 draws | 9,300 triangles, 7 draws |
| Phipps far form, which the join view uses | 106, unchanged | 106, unchanged |

No new texture. The lots use the same material as Lenox's cars.

## Needs a decision or another owner

- **Atlantic deck on Low has no cars.** That view was last measured 4,746 triangles under its ceiling, and it is live. Six cars would cost about 720. The coordinator decides.
- **The ten downtown sedan decks** wait for #1418.
- **#1452 changes `parkCars()`.** Whichever merges second needs a small edit. If it is this branch: `phipps-cars.ts` and `phipps-lots.json` keep working, because they use only `appendParkedCars` and saved places. `park-phipps.mjs` stops with an error until it settles the stalls first and takes `siteShapes(tier, 2)`. Until then Phipps and Lenox draw the same shapes. Both branches also edit `test_tile_strip.py`.
- **Bay lines at Phipps** would be a paint change and a strip bake.

## Car bodies sent back

Searched: the comments on #1393 (none) and #1071, the PRs that added the bodies, and every handoff.

| Body | What was said | Now |
| --- | --- | --- |
| Midsize pickup (Tacoma) | Held back: it read as the older truck (`city-vans-and-crossover.md`) | Remodelled (`tacoma-opus.md`), in the catalogue, parks on main |
| Electric SUV (R2) | A rebuild was to replace the body City drew (same handoff) | `opus-cars-electric-suv.md` is that rebuild, in the catalogue |
| Minivan, the lab-cars version | "Not approved", dropped (`lab-cars.md`) | Replaced by the opus-cars minivan, in the catalogue |

I found no body still waiting for rework. These notes record coordinator and agent decisions. None quotes Sam sending a body back.

## Checks

- Type check clean. Tests for the strip tiles, landmarks and parked cars pass.
- Pipeline tests against bake 2's ground: Phipps ground and cars, Lenox cars, and the aisle test pass.
- Not run yet: strip-off scan, full web tests, renders.

## Deploy

Run `pnpm data:bake`, then rebuild `web/dist`. No new download and no new strip bake: the places were laid out on bake 2's ground (strip `b3b8e590`). After a later bake that moves those lots, run `tile_stalls.py … phipps`, then `park-phipps.mjs`. A pipeline test compares the list with the bake when `STRIP_WORLD` is set.
