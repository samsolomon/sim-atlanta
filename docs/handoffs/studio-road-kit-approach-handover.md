# Handoff: approach paint under the deck (2026-12-03)

Fix A from `studio-road-kit-ink-seam-plan.md`: the cross-lines at Hill Street North and Capitol Avenue's row-1 deck start.

- **Change.** `web/src/terrain/street-bridges.ts`: at the two ends in `UNDERLAP_ENDS`, asphalt, footways and the centre line also run 2 m under the deck (over one ground texel on both tiers). Test: `street-bridges-underlap.test.ts`, which fails with the fix off.
- **Cause.** Confirmed by the result: the lines go, High and Low, ink on and off.
- **Stills.** `docs/log/ui/road-kit/approach-handover/` (150 m, `stream=1`, `perf=silent`).
- **Pixel compare** (threshold 32/255, `perf=silent&nopass=grade`, six public cameras without `stream=1`, High and Low): outside the radio's album art, 0 to 13 pixels differ.
- **Deploy.** A `web/src/terrain` change: `pnpm data:bake`, then rebuild.
- **Not done.** The other 16 mounted-deck ends may show the same line; not checked. Still open at Capitol/Pollard: a second faint line above the crosswalks, and the approach-side dots. Deck kerb ink dots are parked.
