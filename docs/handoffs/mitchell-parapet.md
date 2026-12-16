# Mitchell Street crossing footway: no parapets on the roadway · 2026-12-15

Owner: the wavy-viaducts worker. Branch `samsolomon/mitchell-parapet`, off main 652089bd0 (#1010).
Next: the coordinator reads the diff and gives the merge go. Deploy: `pnpm data:bake` and a rebuild
(`web/src/terrain/transport.ts` changed), not `pnpm data`.

The footway whose first point is (-490.94, 85.89) crosses Mitchell Street's roadway near (-495, 92). On main it
stood its parapets, and a pale tread slab, on the carriageway. `ROAD_CROSSINGS` lists it with Mitchell's
centreline and a 5.5 m half-width (Mitchell's half width); `onCrossedRoad` skips every quad of that footway inside
the band (deck, edges, parapets) in the `drawQuad` test, and its parapets stop 0.7 m further out
(`CROSSING_PARAPET_MARGIN_M`). Its two ends still reach Mitchell's sides
([close](../log/mitchell-parapet/crossing-full.jpg), [wider](../log/mitchell-parapet/parapet.jpg), High and Low,
main against branch). A first version dropped only the parapets (left the slab). With stations 2 m apart a
single band either left two parapet-end posts on Mitchell's far parapet (5.2 to 5.8 m) or took a 2 m piece of deck
out beside Mitchell's edge (6.2 m, Grok's finding), so the deck clip is 5.5 m and the parapets stop 0.7 m beyond.

Lint (browser, both tiers): the step ceilings stay at main's 273 m / 12 sites (the parapet-only version had
needed 275 / 13; the clip does not): step 395 m / 21 sites unchanged, stacked walk 1061 to 1051 m² and 40 to 39
sites at High (Low the same way), tread and elevated area -4 m², nothing else moved. tsc clean;
`src/terrain src/city/road` 373 passed, 1 skipped. No unit test: the deck is drawn into the baked mesh,
which the unit tests do not read; the evidence is the stills and the lint. Deploy: `pnpm data:bake` and a rebuild.
