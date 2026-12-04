# Turning the Gulch slab on in production

Written 2026-12-04, after increment 3 (#824, `75e2cec06`). The slab ships dark in r30. This is the
plan to switch it on. Design: [gulch-deck-slab.md](gulch-deck-slab.md). No code yet.

## 1. What's left before the switch

**Fix or accept, in the picture**

- Dotted ink line where the east ramp's north edge meets rising ground.
- Low service stubs step at the deck's edge, and their paint shows on its top.
- Footway decks stop short beside the arena street's ends.
- State Farm Drive's south ramp is not built.
- Plain concrete covers about 8 m of Elliott Street under the south ramp.

**Not yet verified**

- Trains and vehicles that pass under the deck. Check what a selected or followed one does: the
  ghost and covered-span system was built for other covers.
- A train through the south portal's opening (no City train runs on that bed today).
- Traffic, freight, MARTA, picking, search framing, follow and the far levels of detail with the
  slab on. Increment 2 covered figures, lamps, buses, car heights and the camera.
- Weather (wet deck) and Low tier stills.

Sam has decided: the cut stays closed, with no illustrative freight on it.

## 2. Road lint and ground audit with the slab on

Slab-on road lint at `bc0ca0638` (before the later main merges), downtown, both tiers:

| Metric | Measured | Budget | Reading |
| --- | ---: | ---: | --- |
| `treadM2` (floor) | 61,031 | 66,532 | Covered and moved decks are no longer drawn |
| `elevatedM2` (floor) | 39,266 (Low 39,256) | 43,676 (43,666) | Same |
| `stepM` / `stepSites` | 278 / 13 | 273 / 12 | New step faults |
| `openM` / `openSites` | 679 / 31 | 640 / 29 | New open edges |

- **Coverage floors:** teach the lint that the slab's top is tread, then re-measure. Lower a floor
  only for what is still missing and explained, with the coordinator's agreement.
- **Steps and open edges:** list the new sites against slab-off and fix them. These budgets do not
  go up.
- **Ground audit:** High showed no vehicle samples under the surface at `f44d3de5a`; re-run it on
  the final head. The Low audit hangs on main too (#817), so fix that first or agree a substitute.

## 3. The switch (its own PR, after 1 and 2)

- `slab.on` on by default; remove the dev-only gate in `city.ts`; keep `?slab=off` for comparison.
- Update the "ships switched off" test, and decide what happens to the dormant `lostDeck` code.
- The fixture is pinned to `ground.i16`'s sha256. If a release's data changes the grid, the slab
  silently does not apply. `slab.test.ts` checks the pin when data is staged, so a release must run
  `test:release` on its staged data. Regenerating needs `data/raw/lost-deck/surface.npz`.
- The road ramps follow hand-entered lines along OSM ways; re-check them on fresh data.
- Release needs `pnpm data:bake`, a rebuild and the share-preview comparison against live.

## 4. Stills Sam needs before the go

Slab off (live) beside slab on, matched camera and clock, day and full night, captioned.

1. Overview of the deck (700 m), first.
2. Arena front with the ATLANTA sign, and the arena street with both its ramps.
3. The closed track bed and its south portal, including the shortened east wall.
4. Both Andrew Young ramps, including the ground under each.
5. Centennial Olympic Park Dr junction.
6. Congress Center doors and the stadium-side face.
7. The same places at 150 m.
8. The Centennial opening shot, wide and phone portrait.
9. One rain view and one Low-tier view of the overview.

## 5. Performance and the phone check

**Studio A/B, 2026-12-04**, slab off and on from the same code (main `75e2cec06`), each arm with its
own ground bake, arms alternated, perf lock held:

| | Slab off | Slab on | Limit |
| --- | ---: | ---: | ---: |
| Low geometry, Centennial opener (MB) | 163.4 | 164.6 | 190 |
| Low geometry, row 1 stay route (MB) | 189.6 | 190.8 | 190 target, not enforced |
| Low textures, Centennial (MB) | 108.7 | 109.2 | 125 |
| High programs, Centennial | 100 | 100 | 100 |
| High geometry / textures, Centennial (MB) | 253.0 / 772.0 | 254.2 / 776.7 | 300 / 890 |
| Heap after GC, Low / High openers (MB) | 304 / 388 | 309 / 393 | 340 / 460 |
| Ready, Low / High, full speed (ms, median of 3) | 1432 / 1525 | 1626 / 1723 | target only |
| Ready, Low at 6x CPU (ms, median of 3) | 6799 | 7976 | target only |
| Longest task, north route at 6x (ms, median of 3) | 214 | 217 | 650 |

No programs compiled late in either arm. Section build work is unchanged.

**The added load time blocked the switch** (the release gate allows +3%). A CPU profile put most of
it in `slabAt`, the point-on-deck lookup: it tested every deck polygon for every query across the
whole city. #830 adds bounding-box rejects and narrows the other searches, with the same output.
After it, slab off against on, medians of four undisturbed pairs: Low +36 ms (2.4%), High +40 ms
(2.6%), Low at 6x +168 ms (2.4%). The margin is thin, so re-measure after any later step that adds
build work. The ready rows in the table above are from before #830.

**Still to do**

- Keep the load time under +3% as later steps land.
- Recover at least 0.8 MB if the row 1 stay route is to stay under 190 MB.
- Galaxy A16 ([perf.md](../perf.md)): frozen preview builds, on and off, `?perf=run` with
  `&speed=0.001`, run by the coordinator.
- By hand on the A16: pan and pinch across the deck, tap things on it, follow a bus across its
  edge.

## Order and rough size

Approved by the coordinator on 2026-12-04, with the Studio performance A/B moved first because it
is cheap and could reshape the rest. Each code step is its own PR.

| Step | Agent days |
| --- | ---: |
| Studio perf A/B, slab on and off from the same base (done) | 0.25 |
| Load-time cut (#830) | 0.25 |
| Lint counts the slab; fix step and open sites (those budgets do not go up) | 1 |
| Visible gaps | 1 |
| Under-deck behaviour and other readers | 0.5-1 |
| Stills (section 4) | 0.5 |
| A16 runs (coordinator, when Sam has the phone), switch PR, review | 1 |

The Low audit hang (#817) is fixed on the way if it is quick, as its own PR.
