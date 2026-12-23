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
