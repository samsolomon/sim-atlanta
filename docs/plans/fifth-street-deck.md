# Fifth Street park deck: port and flush ends

Status: draft, not reviewed. Branch `samsolomon/fifth-street-deck`.

Port the landscaped deck from `origin/codex/fifth-street-park-release` (six commits on `9d8914cb`)
by re-implementing it on current code; do not merge or rebase that branch.

## Sam's rules

- Land at both ends meets the deck flush and continues smoothly: road, walks and lawns at deck level
  carried onto the land, banks graded **up** to the deck. No hollows, steps or exposed abutment faces.
- Profile along the centreline and both kerbs, 60 m past each abutment at 1 m: no dip over 0.1 m,
  no grade break over 2%. Lawns and walks too.
- Low-angle stills at each abutment, day, High and Low, and the park camera `64,-2558,35,58,170`.
- Draws stay within main's 482 High night full board (see the coordinator's note), keeping 4 for rail.

## What main does now (2026-12-07, `bfd639479`)

`midtown-connector-decks.ts` blends each land-bridge run from bare earth to deck height over its last
6 m (`LAND_BRIDGE.blendM`): the roadway and both 13 m plaza strips. That draws the wedges, the lip at
the street and the kinked centre line seen at both ends.

The deck is the fixture's `pts`: x 110.5 (east) to x 18 (west), 92.5 m. Its `end` field (x -46) is
the street's key, not the abutment.

Raw elevation grid against the deck end, centre / north kerb / south kerb:

| Out from the end | East | West |
| --- | --- | --- |
| 0 m | -0.95 / -0.52 / -1.56 | -0.14 / -0.17 / -0.25 |
| 8 m | +0.06 / +0.15 / -0.13 | -0.50 / -0.49 / -0.56 |
| 30 m | +0.52 / +0.56 / +0.51 | -1.93 / -1.66 / -1.99 |
| 60 m | +1.21 / +1.24 / +1.21 | -3.92 / -3.98 / -3.95 |

## Approach

1. **Ends.** Carry the deck at its measured height to the abutment (drop the 6 m blend), and raise
   the ground to meet it. Raise only: never lower a cell, which is how a hollow forms.
2. **East.** At most 1.6 m of fill, over about 8 m, where the natural ground passes the deck.
3. **West.** Nearly flush already; the street then falls toward campus. Ease the deck's grade into
   the ground's over a few tens of metres so no 1 m step changes grade by more than 2%.
4. **Freeway.** Fill stops short of the Connector lanes (the old branch's `inConnectorLanes` guard),
   and its floor patches for clearance are re-checked against current ground code before reuse.
5. **Deck.** Port lawns, beds, tree rows, median, lamps, curbs, walls and trellis from
   `fifth-street-park.ts`, merged into existing materials to stay within the draw budget.

## Open before building

- Architect review of this plan (`architect-plan-review`).
- Where the Williams Street junction at the east end constrains the fill (the old branch trimmed the
  north deck there).
- Fresh day and night photographs in an Orca tab, with sources; no third-party photos committed.
- Check whether this collides with the slab or other deck work.

## Checks

`pnpm data:bake` (terrain code changes), ground audit and `lint:roads` on both tiers, the profile
above, geometry / heap / draws / programs at the openers and the Georgia Tech approach on Low and
High, matched day and night stills before and after.
