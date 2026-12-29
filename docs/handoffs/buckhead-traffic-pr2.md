# Buckhead street heights · 29 December 2026

Refs #1309, #1244. Traffic foundation owns `samsolomon/traffic-pr2` from `b6860ca42`, independent of PR 1. The coordinator handles review and publication. Rebuild the web app with the existing [pin](strip-repin.md). No new strip bake, visible change, phone test or frame timing.

The strip bridge exposes `streetHeight.at(x,z,surface)`. Pass `'ground'` for a known ground road and `{deck: id}` for a deck or cut. Missing decks and unknown surfaces give no height. The deck owner can publish or retire a callback with `setDecks`. PR 3 should invalidate lane profiles when `revision` changes. This observes same-key replacement as well as in-place release. No runtime or residency edits.

Sharp cells use the live rail sampler. Coarse cells use the top drawn triangle in a shown tile, ignoring vertical skirts. No copied position or index buffers, draws, triangles or textures. Coarse lookup scans one tile per uncached sample. Recheck that cost with traffic. If Low gets a separate always-loaded road mesh, connect its drawn heights before driving over it.

All 59 focused tests passed on the pinned package. The new test samples every seventeenth coarse triangle in all 36 cells after rail and Armour adjustments. The existing sharp test checks all vertices, face centroids and shared edges. These tests compare against geometry. Paint alignment awaits PR 4.
