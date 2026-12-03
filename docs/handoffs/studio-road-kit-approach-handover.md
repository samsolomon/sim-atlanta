# Handoff: street-deck starts (2026-12-03)

All 18 street-deck ends had a cross-line at 150 m (`stream=1`, High). Six are in row 1; the other twelve are on today's board.

- **Change.** `streetPortals` sets `paintInsetM` (1.5 m); `bridge-approaches.ts` samples the ground map that far back for the vertices on the deck row. UVs only: no geometry or ground paint changes. #809's paint underlap is reverted. Test: `bridge-approaches-paint.test.ts`, which fails with the fix off.
- **Why not more paint.** Run at every end, the underlap showed on the ground below the deck beside the abutment at Decatur 0, MLK 0 and 1, Ted Turner 1 and Fulton 0.
- **Stills.** `docs/log/ui/road-kit/deck-ends/`: before and after (ink on), after with ink off, after on Low. "Before" is main with #809, so Capitol 1 and Hill 0 already look fixed there.
- **Trade-off.** The last segment of each approach is stretched by 1.5 m: lane dashes and the footway taper shift slightly just before the deck.
- **Pixel compare** (threshold 32/255, `perf=silent&nopass=grade`, six public cameras without `stream=1`): the Capitol end 0 view moves 385 pixels on High and 40 on Low, the wide view about 25; the other four views are unchanged outside the radio art.
- **Deploy.** A `web/src/terrain` change: `pnpm data:bake`, then rebuild.

## Identified, not fixed

- **Approach-side dots (Capitol/Pollard):** the approach mesh's kerb faces seen edge-on, under a pixel wide. Raycasts at five dots hit the approach walls; shadows off changes nothing; hiding the walls removes the lower dots (the upper ones turn into ink crosses).
- **Second line (Capitol/Pollard, above the crosswalks):** at z 1185.8, where two Capitol Avenue ways meet under a mapped `footway`/`crossing` way. Most likely a hairline between the two road strokes showing the crossing's concrete. It stays with tilt-shift off, with the approach unlit and with the approach top hidden, and is not ink. Not confirmed in the texture: my texel read there returned plain asphalt.
