# Existing-board replacement study · #1157 and #1076

Studio lead owns integration. Draft on [#1225](https://github.com/samsolomon/sim-atlanta/pull/1225)
at `2985ed799`. Keep this off by default. The strip and release are out of scope.
The normal application and bake do not import any of the experimental code.

Use the [comparison bake and server](i285-tile-2.md#reproduce), verifying the
listener PID and using the Studio timed lock. The runner closes its own Chrome
by PID in a finally block, including on a timeout.

```sh
node web/scripts/tiles/route.mjs "$I285_TILES/route" http://127.0.0.1:5522 candidate current
```

The comparison bundle includes the three staged section files, ground paint
samples and available wall colours. This provides ground and masses without
waiting for a child request. Where painted wall data is absent the fallback
uses illustrative colours. It keeps the same deck and ground topology. The
24 coarse sections cost an estimated 15.63 MiB of geometry including upload
and live indices. The west core remains the City baseline. The replacement
selection covers adaptive boards and the east forms. Look at the full-scene
gates as well as the selection ledger.

The bake checks both sides of four world-space edges at every 5 m node.
R16 and Brookwood Station share 561 samples and 24 building IDs. S2 and the
Station share 161 and four. S3 and Brookwood South share 161 and eight.
Summerhill North and South Band share 561 and 17. The bundle includes neighbour
rings and a floor estimate from the pinned terrain so a split building need
not wait on a parent. R16 still needs the Station as a direct peer for its
live rail mount. S1 and S11 can start independently.

The selection reuses the nearest seam pair and screen-share calculations.
It reserves before starting a section and measures the built group before
the scene accepts it. A refusal leaves the coloured backing in place. The
route records measured costs and a repeatability fingerprint of the terrain,
building rings, decks, tree sources and rail ownership. This is a diagnostic
of section state, not proof of vehicle continuity outside the board.

## Return visits and pressure

An initial walk found two extra joins that depended on load order. S11 and
Summerhill North share 81 samples and three footprints. S1 and R16 share 161
samples and twelve. All six joins now export the owner's floor to both sides.
These heights are terrain estimates. Inspect the roofs in the Station and S2
close-ups, especially where a structure spans an adjusted road. Elsewhere the
existing parent rule still applies, including both halves of S7's church.

The first Low R16 build needed 54,958,036 bytes after its second rail pass
and could not fit next to a 54,205,163-byte base. The decoder now holds
1,006,608 bytes of typed upper-level geometry after discarding temporary
JSON. It reserves the temporary peak separately. Section estimates round
up from the first walk, including both railway passes. The same ticket
survives a pan when the camera or follow still needs that section. A stale
build is checked again after compilation and can retry once it leaves the
loading set. Reversing a handover revokes permission to evict.

Flag-off evidence is shared with the [admission run](i285-tile-3.md).
The only changed files are comparison scripts and documentation. None
enter the normal module graph or shipped assets. The 34 budget entries
passed, Low and High program sweeps were 82 and 97, and the High walk peak
medians were 454 MiB on main and 449 MiB on head. After GC the medians
were 424 and 423 MiB. No ceiling changed.

## Matched walk

[Scores](../log/i285-tile-pr4/route.md) · [Joins](../log/i285-tile-pr4/01-joins.jpg) ·
[Northern rows](../log/i285-tile-pr4/02-north.jpg) · [Southern rows](../log/i285-tile-pr4/03-south.jpg) ·
[Cherokee and return](../log/i285-tile-pr4/04-return.jpg)

24 checks passed including the pinned bake. The candidate passed 22 stops
on each tier. First colour was 1.09 s Low and 1.12 s High in these trials.
Settled ledger maxima were 97.4 and 200.5 MiB. All 22 S1–S11 crops scored
0.11% or less. At Cherokee the sharp map and tree forms change 33.95% Low
and 21.84% High before crossing. High changes 4.11% when crossing. High
S4/S5 and S7/S8 change 28.27% and 23.04% when the nearer pair displaces
a distant retained row. That costs 18 and 16 draws respectively. All five
need visual review. Both tiers kept colour, remounted the same fingerprints,
published day 358 on S3 and drew again after context loss.

A jump can leave a gap between detailed areas. Building the base from those
areas alone produced an infinite coordinate. Use the whole backed footprint.
The final run had no invalid bounding spheres. Both arms still logged a
Three colour warning for an invalid hex value. The first colour frame delays
shadow refresh until the second frame so the depth pass sees the scene lights.
At opening the program count fell from 81 to 80 Low and 96 to 95 High.

Keep this draft. The [visible Safari repaint check](../log/i285-tile-pr4/safari.md)
on the staged candidate passed all 56 settled views against matched Chrome.
The staged code is unchanged through `96a068da4`. Both browsers returned to
x 1800 after the board overview despite requesting 1795. Continuous motion
and on-device follow remain separate checks. Studio lead owns the next decision.

## Night comparison after syncing main

The [night walk](../log/i285-tile-pr4/night.md) on `61fa9d05a` uses the same
Cherokee cameras as the daylight walk, followed by two seam jumps. All 25
targeted tests passed. The candidate held both nearest rows. At 22:20 the
High control kept S11 at both seams and the candidate drew 16 additional
calls for each nearer pair. These crops and the cold Cherokee opening on
both tiers exceed the 4% review trigger. See [Cherokee](../log/i285-tile-pr4/05-night-cherokee.jpg)
and [both joins](../log/i285-tile-pr4/06-night-seams.jpg).

The refreshed flag-off Vite build matches main `8fdabed21` byte for byte.
Both shader sweeps had zero late compiles, with maxima of 97 and 82.
Midtown Christmas held 1,526,313 triangles. The paired High walk peaked at
444 / 448 MiB by median, with 423 MiB on both sides after GC. One head run
ended on R16 with 98 programs and 102 draws. An extra paired run ended on
S1/S3 on both sides with 97 programs and 85 draws. See the [PR 2 checks](https://github.com/samsolomon/sim-atlanta/pull/1221).
