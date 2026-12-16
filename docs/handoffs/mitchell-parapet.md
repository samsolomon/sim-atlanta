# Mitchell Street crossing footway: no parapets on the roadway · 2026-12-15

Owner: the wavy-viaducts worker. Branch `samsolomon/mitchell-parapet`, off main 652089bd0 (#1010).
Next: the coordinator reads the diff and gives the merge go. Deploy: `pnpm data:bake` and a rebuild
(`web/src/terrain/transport.ts` changed), not `pnpm data`.

The footway whose first point is (-490.94, 85.89) crosses Mitchell Street's roadway near (-495, 92). On main it
stood its parapets, and a pale tread slab, on the carriageway. `ROAD_CROSSINGS` lists it with Mitchell's
centreline and a 6.2 m half-width; `onCrossedRoad` skips every quad of that footway inside the band (deck, edges,
parapets) in the `drawQuad` test. Its two ends still reach Mitchell's sides
([close](../log/mitchell-parapet/crossing-full.jpg), [wider](../log/mitchell-parapet/parapet.jpg), High and Low,
main against branch). A first version dropped only the parapets (left the slab); at a 5.2 m band the clipped
parapet ends showed as two small posts on Mitchell's far parapet; 6.2 m and 7.5 m clear them, 6.2 m was kept.

Lint (browser, both tiers): the step ceilings stay at main's 273 m / 12 sites (the parapet-only version had
needed 275 / 13; the clip does not): step 395 m / 21 sites unchanged, stacked walk 1061 to 1051 m² and 40 to 39
sites at High (Low the same way), tread and elevated area -4 m², nothing else moved. tsc clean;
`src/terrain src/city/road` 373 passed, 1 skipped. No unit test: the deck is drawn into the baked mesh,
which the unit tests do not read; the evidence is the stills and the lint. Deploy: `pnpm data:bake` and a rebuild.
