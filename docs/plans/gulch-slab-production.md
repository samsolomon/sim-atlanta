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

Slab-on road lint, downtown, both tiers. The lint now counts the slab (`3511c9928`): a deck hidden
under the slab is tread on its top.

| Metric | Before the lint counted the slab | Now | Budget |
| --- | ---: | ---: | ---: |
| `treadM2` / `elevatedM2` (floors) | below | pass | within 2% |
| `stepM` / `stepSites` | 278 / 13 | 278 / 13 | 273 / 12 |
| `openM` / `openSites` | 679 / 31 | 869 / 40 | 640 / 29 |

- **Parapets:** every slab edge with a drop of 1 m or more has a 0.9 m parapet, 0.28 m thick with a
  top (road kit primitive 1; the height is an estimate), with no openings: every way that crosses a
  slab edge passes 3 m or more under it or meets a ramp, including the service road at (-447, -256),
  so it needs no ramp.
- **Walls of other decks:** a wall run is merged into long quads only between the stations where the
  slab starts or stops covering it, so a footway running in under a street keeps its parapets.
- **Gaps closed (2026-12-06):** downtown slab-on step is 273 m and 12 sites, open sites are 29
  and the open length is 640 m, all at budget; `lint:roads` passes with the slab on.
- **Two lint rules, slab on only** (they close what is not a fault, accepted by the coordinator
  2026-12-07): an edge with the built surface over 1.5 m above it on both sides is not seen, so it is
  no step or drop; and a road cell at the foot of an upstand lower than the 0.9 m fascia (a ramp in
  a slot) has no drop on that side. Known limit: on the lint's 1 m grid the second can pass a gap
  of under 1 m between a deck and the slab's face.
- The low deck at (-588, -313), first taken to be 50 m off the slab, is under the main deck (50 m
  from its nearest edge), so the first rule covers it and nothing is left out by place.
- **Row 1 stay, Low:** 163.5 MB of geometry with the slab on, 161.8 off, against the 190 target
  (measured 2026-12-06; the geometry packing since 2026-12-04 paid back the earlier 191 MB).
- The data gives no way heights, so a bridge crossing far above the deck would meet a parapet; none
  does here.
- A footway running in under a street still stops up to 4 m short of its edge, where the old
  street's sidewalks are hidden. Fix with the under-deck step.
- Known undercount: a hidden deck quad that straddles the end of the slab is not counted at all.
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

### Architect review · 2026-12-14

Use release 50 for the +3% load comparison and current Low geometry and heap ceilings.
High starts at 98 programs. Any increase needs Sam's approval. Keep both approved lint rules.
Rebase on #981 and keep the slab's own piers separate from generic road supports.
PR #916 bounded the audit and completed Low in native Chrome. Recheck both tiers with
`--mode native` and confirm the full board mounted. Reproduce any remaining hang separately.

Bake with the slab enabled. Production `?slab=off` must bypass the incompatible downtown
draw replay, including on reload. Measure that extra client work separately from the
matched-bake comparison. Keep the rejected ground experiment disabled in production.
Run `pnpm data:bake`, rebuild and compare share previews for release.

### Product design review · 2026-12-14

Fix all five items. Check both sides of each arena approach, and follow Elliott Street
traffic beneath Andrew Young. Check State Farm Drive across the full width of the turn.
Use an isolated test train for portal clearance. Keep the empty bed out of freight service.
Inspect each matched still at full size after the board, trees and trains settle, and
caption the off/on pairs for Sam before the switch merges.

### Production switch · 2026-12-14

#985 fixed the approaches behind the flag. The switch uses the pinned slab by default
in City and in the Node bake. A different grid hash disables the slab. Keep both road
lint rules from section 2. The original raised terrain remains available for historical
comparisons and tests only, with `?slab=off&deck=on` in development.

In production `?slab=off` restores the ordinary ground, old bridge faces, paint and
heights. It skips fetching the incompatible downtown street bake and builds those
streets in the browser on each visit. A release uses the regular URL. Run
`pnpm data:bake` after staging, `pnpm test:release` against that data, rebuild,
compare the share previews with live and redeploy. Recheck the hand-fitted ramps
and regenerate the fixture against a new DEM before shipping any grid change.

The street bake stores full positions once and the indices of collapsed triangles.
This keeps the complete tread for vehicle heights and dev road lint. On the same staged
data as main e77a2923d the Low file is 1,390,560 bytes against 1,374,606 on main.
High is 2,254,502 against 2,239,334. The earlier duplicate position array added
about 0.8 MB per visit. We keep the ground painter's full bridge network, but only
pass it roads and land cover near the deck for its second paint pass.

### Architect and product design review · 2026-12-17

On the A16, opening the board took another 680 ms. Holding back the
slab alone would show missing streets where the bake collapsed faces
and bare concrete where the ground painter cleared the ramps. Keep the
complete deck from the first frame. Bake sidewalk selection with the
streets under their existing input check and fall back to selecting in
the browser on a mismatch. Combine consecutive planar edge faces, keeping
each portal, pier, parapet end and grade change. Compare both tiers at
street and board distances and recheck A16 before merge.
