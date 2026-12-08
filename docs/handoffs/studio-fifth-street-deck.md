# Fifth Street park deck (Studio, 2026-12-07)

Branch `samsolomon/fifth-street-deck`. Ported from `codex/fifth-street-park-release`, re-implemented on
current road and bridge code. Plan: [`docs/plans/fifth-street-deck.md`](../plans/fifth-street-deck.md).

## What changed

- `terrain/fifth-street-park.ts`: planting tiers, seat and outer walls, fences, trellis, benches, lamps
  and trees on the 68 m deck. Walls and tiers die down to the tread at both ends. Plain materials, not
  the library's: a patched material would leave the landmark batch and cost a draw.
- `terrain/fifth-street-ends.ts`: the ground. Under the deck the freeway drops to the pavement inferred
  from both portals (`pipeline/prototypes/midtown-connector/landbridge-floor.py`). Past each end a grid
  fill raises the land, and exact graded strips finish it (the 5 m grid's 10 cm steps can't hold 2%).
- `midtown-connector-decks.ts`: the deck's tread as strips (road, brick bands, walks, lawns), marked
  `held`: they keep their surveyed height where the ground meets them and draw no parapets (the park
  walls them). `blendM` is gone; it only served Fifth Street.
- `fifth-street-profile.test.ts` holds Sam's limits on the drawn ground and decks, both tiers.
- The deck's west tip is eased 3 cm in code so its last grade break stays under 2%.

Truth: the fill, the freeway floor, the tiers, tree and lamp positions and all night lighting are
estimated.

Photos checked in an Orca tab on 2026-12-07 (not committed). Day and golden hour (Smallwood project
page): vine-wrapped trellis columns, red brick bands beside the street, concrete walk, a long seat
wall, black post-top lamps. Dusk (the same firm's photo, seen only as a small image-search thumbnail): warm uplights
washing the trees along the planting walls, a lit seat wall, dim lawns. No full-night photo was found.

Deploy: ground changed, so `pnpm data:bake` and rebuild `web/dist`.

## Profile (1 m steps, 10 m inside each end)

Centreline, kerbs (±7 m) and walks (±11 m) to 60 m out, and the lawn lines (±18.5, ±24 m) for the 15 m
they carry onto the land, both ends, both tiers: no dip over 10 cm, no grade break over 2%. Tenth
Street: 0.0 m change over 191 samples. Under the deck every Connector lane keeps 5.2 m below the tread.

Past those 15 m the lawn lines are campus land and keep their own breaks (the largest is on the north
side, west of the deck, where `main` already had 27.8% at 53 m).

Main had three collapses the stills now show closed: a 3.2 m hole at the south-east corner, up to 6 m
along Williams Street north of the junction, and the freeway's outer lanes humped up under the deck.

## Sources

- ASPIRE Winter 2008: https://www.aspirebridge.com/magazine/2008Winter/5th_street_win08.pdf
- Roads & Bridges, "Tying a Tech": https://www.roadsbridges.com/home/article/10707090/tying-a-tech
- Smallwood project page (reference only): https://smallwood-us.com/projects/fifth-street-pedestrian-bridge/

## Last fixes (2026-12-07, found in the close stills)

- Black dashes along the south lawn's east edge: the ground fell straight from the seam. It now has a
  0.55 m ledge under each end, and the deck laps 0.3 m onto the land.
- A row of ink dots north of the park: two clip lines 1.7 m apart left a T-junction crack. All the
  Williams Street rings share one west line now.
- The ground gave way inside the deck's own edges (0.46 m pit at the south-east corner, 7% breaks at
  the west end's north edge). Each verge is its own grade strip; the profile test now covers both edges.
- A step along the abutment line north of the park: both grade rules ease at the same rate now.

## Measured (branch against main, High unless noted)

| | main | branch |
|---|---|---|
| draws, night full board (limit 482) | 481 | 482 |
| draws, night full board, `?east=1` (limit 491) | 484 | 485 |
| draws, day full board High / Low | 430 / 337 | 431 / 338 |
| draws, park camera High / Low | 110 / 81 | 111 / 82 |
| triangles, full board | 6.591 M | 6.605 M |
| geometry / heap after GC | 207.8 / 344 MB | 208.5 / 346 MB |
| programs | 94 | 94 |

The extra draw: of the park's two meshes one merges into a landmark batch and the other (the lamps, I
believe) finds no partner. High ground audit: identical per area, but it does not sample these seams.
Low ground audit: the branch stopped at "2/13 areas loaded", main timed out after 15 minutes (#817).
`lint:roads` passes both tiers; several counts fell and the budgets were left as they are.

Screenshots: [`docs/log/ui/fifth-street-deck/`](../log/ui/fifth-street-deck/).

## Night wash (follow-up, branch `samsolomon/fifth-street-night-wash`)

- `materials/night-wash.ts`: Auburn Avenue's wash hook, moved here, now also lights the park's seat
  wall, tier walls and a pool on the lawn or bed under each tree. They sit in the park's existing lit
  mesh. A second hook warms leaf clumps inside the deck's bounding box, fading with height.
- The species trees' leaf material takes the same hook with an empty box, so City keeps one leaf
  program instead of two.
- All of the lighting is estimated from the dusk thumbnail. Brightness, reach and falloff are mine.
- The crown fade is measured from the deck, not each tree, so the tall trees on the north deck's raised
  bed ([`night-north-beds.jpg`](../log/ui/fifth-street-deck/night-north-beds.jpg)) are dimmer than the
  lawn trees. Their small pools are cut to the bed's width.
- The crown box is axis-aligned around a slightly turned deck, so a tree just off a corner would warm
  too.
- Against the merged deck: night full board 482 draws (485 with `?east=1`) and 94 programs, unchanged.
  Low's opening view read 154 draws against 153 in one run; the full board stayed 338.
- The washed mesh casts no shadow, because that would cost a draw. A hidden twin under the seat
  wall's cap casts its shadow from the shell.
- Still [`night-wash.jpg`](../log/ui/fifth-street-deck/night-wash.jpg). The perf pass ran before the
  crown falloff and review commits, which change shader constants, vertex positions and wash values and
  add the hidden twin (a few hundred triangles); none adds a mesh or a material. Two review rounds; the
  second round's two fixes have tests but no third review.
