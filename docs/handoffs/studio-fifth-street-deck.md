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
estimated. No night photograph of the deck was found.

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
