# Manual pan while sections load

Refs #1460. The track owner is preparing the first post-opening change on
`samsolomon/manual-pan-1460` from `29809b096`. Draft only.

Manual movement uses the enabled map footprint and the existing Buckhead mask.
Follow and explicit destinations retain their support checks. Only an outer
horizontal correction can clear the pan offset. Missing ground keeps the last
height until the placeholder arrives. On a change of surface the camera and
target move together over 250 ms, counting at most 50 ms per frame.

Demand continues from the latest position after a parent mounts, without a
remembered destination. Reversal, failure and Retry must leave manual movement
free. No transport, terrain, residency policy, ticket or ceiling changes.
Rebuild the web app only. No data bake or pin change.

## Verification pending after the timed window

- Run typecheck, manual-orbit and square-mosaic tests, Mac browser tests
  including the delayed Summerhill crossing in camera-input, board edges,
  drive and Follow regressions, then cross-review.
- On A16, drag and fling 220 px into each delayed neighbour both ways.
  Include King and Auburn, Midtown, Summerhill and S11, R16 and S1, and the
  Buckhead seam. Compare target and eye traces against loaded controls.
  Inspect the stationary arrival, reversal, missing white, failed detail,
  hung request and Retry for stalls, snapback or a visible height jump.
- Verify the outer edge and unchanged Low and High admission under swaps.
  Low limits remain 1.5M triangles, 220 draws and 83 programs. High limits
  remain 5.5M triangles, 220 draws and 98 programs.
