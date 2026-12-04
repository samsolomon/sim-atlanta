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

## 5. Phone check

The slab has **never been performance measured**.

- First on the Studio: `pnpm test:perf` with the slab on and off from the same base, under the perf
  lock.
- Then the Galaxy A16 ([perf.md](../perf.md)): frozen preview builds, on and off, `?perf=run` with
  `&speed=0.001`, run by the coordinator.
- Watch: Low geometry (ceiling 190 MB; the Centennial opener was already near the 185 MB reserve
  line), Low textures (125 MB; the deck adds a second ground map), High programs (no headroom at
  open when last recorded), heap, ready time and the longest task.
- If Low goes over, the first candidates are a smaller deck map and dropping the hidden deck
  triangles (today they are collapsed to points, not removed).
- By hand on the A16: pan and pinch across the deck, tap things on it, follow a bus across its
  edge.

## Order and rough size

Approved by the coordinator on 2026-12-04, with the Studio performance A/B moved first because it
is cheap and could reshape the rest. Each code step is its own PR.

| Step | Agent days |
| --- | ---: |
| Studio perf A/B, slab on and off from the same base | 0.25 |
| Lint counts the slab; fix step and open sites (those budgets do not go up) | 1 |
| Visible gaps | 1 |
| Under-deck behaviour and other readers | 0.5-1 |
| Stills (section 4) | 0.5 |
| A16 runs (coordinator, when Sam has the phone), any cuts, switch PR, review | 0.5-1 |

The Low audit hang (#817) is fixed on the way if it is quick, as its own PR.
