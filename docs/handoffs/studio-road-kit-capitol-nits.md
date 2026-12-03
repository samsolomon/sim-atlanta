# Handoff: Capitol tunnel nits

Branch `samsolomon/capitol-gateway-tunnel`. Colour-only change in `web/src/terrain/capitol-tunnel.ts` (slab `bank` colour). No geometry, no bake, no data change; deploy is a rebuild.

- Done: slab shelf now reads as bank (stills 150 m and 300 m, day and night, NE and SW clusters, plus a portal close-up).
- Not done, by the coordinator's guardrail: grading the bank to the headwall (terrain carve) and the dark nubs. The nubs are the board's clay strata faces at the apron slot's edge (`strata()` in `vignette/world.ts`), so they belong with the parked cut-bank / skirt work. The slab's sawtooth edge is the bank's own and goes with grading.
- Stills: `docs/log/ui/road-kit/capitol-tunnel-nits/`.
