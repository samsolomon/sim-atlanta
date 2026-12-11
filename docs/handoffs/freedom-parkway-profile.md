# Freedom Parkway profile

Integration owner `freedom-profile`. Branch `freedom-parkway-profile`, PR #954, a release 46 candidate. Do not merge without the coordinator's go.

Sam's two release 45 marks (the step under the bridge at the S7/S8 seam, and the humped overpass) are fixed. Causes, the profile, grades, sources and estimates: [`docs/freedom-parkway.md`](../freedom-parkway.md). Every deck holds 5% or less (measured maximum 4.5%), checked every 2 m on High and Low by `freedom-parkway.test.ts`.

This replaces the 10% ground landing of [release 45's repair](freedom-parkway-ramp.md): the lidar shows the road level at 304–305 m there, so the fork no longer comes down to the park. No bridge outside this interchange changes.

## Deck ends (second pass)

The coordinator found two toes hanging at `bea8d27e8`: the exit's east end (up to 2.0 m) and the northern bridge's north end (up to 4.2 m). Both meet their roads now. Causes and fixes: [Where the decks meet the road](../freedom-parkway.md#where-the-decks-meet-the-road). All seven toes were walked in low views on High and Low. [Before and after](../log/freedom-parkway-profile/deck-ends.jpg), [Low](../log/freedom-parkway-profile/deck-ends-low.jpg); before is `bea8d27e8`.

The same walk found the northern bridge's edges folding 15–30 cm inwards at the row seam, already so in the first version. They run straight now (`slidesAtSeam`, on these decks only).

Largest gap between tread and drawn ground across the full width, High and Low, cm:

| Toe | At the end and 1 m past | 3 and 5 m past |
|---|---:|---:|
| Northern bridge, north end (S7) | 12 | 18 |
| North Highland exit, east end | 9 | 8 |
| Eastbound, seam | 14 | 31 |
| Eastbound, west landing | 9 | 14 |
| Westbound, west landing | 9 | 12 |
| Trail, north landing | 20 | 11 |
| Trail, west end | 14 | 13 |

The test holds roads to 15 cm and the trail to 22 cm at the end, and all to 35 cm further out. `retains`, `slidesAtSeam` and `groundStubs` are set only in `freedom-parkway.ts`.

## Stills

Before is release 45 (`8b7e17f4d`) unless said otherwise.

- [Sam's second view](../log/freedom-parkway-profile/sam-view-2.jpg) and [first view](../log/freedom-parkway-profile/sam-view-1.jpg), High
- [Both views on Low](../log/freedom-parkway-profile/sam-views-low.jpg)
- [Both views at 22:00](../log/freedom-parkway-profile/night.jpg)
- [Along the decks and joints](../log/freedom-parkway-profile/close-up.jpg)
- [West of the fork](../log/freedom-parkway-profile/west-of-fork.jpg)

The link in the report opens at bearing 38°; both screenshots were orbited from it. Cameras solved from landmarks: second view `cam=3025,-1210,156,75,368`, first view `cam=3034,-1223,268,72,357`. From a fresh load at either one, S7 stays in its far form; it builds once you look north.

## For Sam to decide

- West of the fork the Parkway now stands on a deck on piers, where it was painted on the ground. The concrete lid over it there is not drawn.
- Far rows draw none of these decks. As first loaded at your two cameras, S7 is in its far form, so the westbound deck north of the seam appears once you look north. With S7 built and S8 far, S7's 8 m of bridge runs out past its wall and stops at the seam ([wide view](../log/freedom-parkway-profile/deck-ends.jpg)). Drawing the decks in the far form means changing `city/east-far.ts` further.

## Known limits

- The eastbound deck hands over to S7's painted road with a lip of 4 to 11 cm.
- At the trail's north landing the ground is filled about 30 cm (estimate).
- The bank under the exit's toe and the wall north of the northern bridge are estimates: both stand a few metres outside the real road, which is narrower than City's 14 m `trunk` width.
- The ink pass breaks thin lane lines into dashes at shallow angles; with `&perf&nopass=ink` they are whole ([close-ups](../log/freedom-parkway-profile/close-up.jpg)).
- The retaining walls under the ramp toes start with a square edge, as the road kit draws them.
- At the western landing the deck carries no pale shoulder strips, and a thin dark sliver crosses the joint (release 45 has the sliver too).
- Up close, a faint short hairline shows on a few parapet faces, and a tick a few pixels long on the northern bridge's west side face at the row seam.
- A pale fleck or two, a few pixels long, shows on the northern bridge where the two carriageways overlap.
- The northern bridge stands on one pier, a single column with a 13 m cap: the road kit keeps columns off the loop ramp.
- Thin ink lines trace creases in the bank under the northern bridge, and in the grass beside the exit's toe (the new bank's edge), the eastbound seam toe and the trail's north landing.
- A deck lying over painted road shows its outline as a thin ink line. Beside the seam the westbound deck's east edge stands up to 16 cm over the eastbound road.
- Close up, a short row of dashes shows at the trail's north landing, where it lies within millimetres of the exit's shoulder (in the first version too).
- Up close, the 4 cm between the two carriageways inks as a thin line down the middle (`cam=3025,-1298,320,76,45`); closing it would risk flicker at a distance.
- From x 2905 to 2956 the trail's edge lies over the Parkway's shoulder, 10–51 cm above it (about 45 m²).

## Checks

On `22d1885d5` (`origin/main` through #956 and #957): `pnpm data:grade`, `data:bake`, `pnpm test` (2452 web, 10 worker, 20 Rust, 2 skipped) and `pnpm build` passed. Later commits are docs and stills only.

Two Claude (Sonnet) reviews. The first, at `a26bc044`, had no blocking findings. The second, over `bea8d27e8..3880cd7a8` (the deck-end pass), had one: the paint test passed with the ground-map change removed. `ground-map.test.ts` now covers it. Neither saw the commits between `a26bc044` and `bea8d27e8`: one deck per carriageway, the show-through fixes, the lane-line rise, the parapet foot and the level overlap.

## Budgets

Studio, `22d1885d5`, one timed window, `test:perf passed; 0 retries` on both runs. No new draws, programs or textures.

| | Head | Asked |
|---|---:|---:|
| High night board draws | 478 | ≤478 |
| High night board draws, `east=1` | 482 | ≤486 |
| Programs, default / board | 95 / 93 | 95 / 93 |
| Low east walk peak heap | 351 MiB | ≤351 MiB |
| Low east walk geometry, end / peak | 173.6 / 174.6 MiB | <190 MiB |

The Low walk's heap read 350 MiB on the earlier head and has no room left under the asked figure (the suite's ceiling is 355). The walk never builds S7 or S8. S8's ground gains about 1,600 triangles where it gives way to the pavement.

## Release

No map packet to restage. Run `pnpm data:grade` and `pnpm data:bake`, then rebuild.
