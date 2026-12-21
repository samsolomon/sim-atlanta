# Formal Garden holiday curtains

Garden Formal worker owns the change for #1058. Studio lead owns integration
for R68. The measurements compare source commit `9612079f4` with main
`17f834bfb` from identical staged inputs and matching downtown bakes.
The draft PR carries the three paired High east walk results, the Garden
spot checks and program sweeps.

| Stills, December 24, 2026 EST | City orbit |
| --- | --- |
| [Formal Garden night, High](../log/garden-lights-formal/formal-night.jpg) | `cam=1628,-3965,-65,39,350`, 10 p.m. |
| [Storza Woods night, High](../log/garden-lights-formal/woods-night.jpg) | `cam=1710,-4180,65,48,245`, 10 p.m. |
| [Formal Garden daylight, High](../log/garden-lights-formal/formal-day.jpg) | `cam=1628,-3965,-65,39,350`, 2 p.m. |
| [Formal Garden night, Low](../log/garden-lights-formal/formal-night-low.jpg) | `cam=1628,-3965,-65,39,350`, 10 p.m. |

All captures use clear weather and a paused clock. The full frames for
Storza Woods at night and for the Formal Garden by day each matched all
1,296,000 pixels with UI and post-processing excluded. The wide Woods camera
submits both curtain meshes. The Formal Garden mesh accounts for the change
in triangles there. The Woods draw remains 1,398 triangles on High and 596
on Low.

The night-only Formal Garden layout uses the same facade material and draw.
High draws 1,966 triangles (up 588, or 1,764 vertices). Low draws 648
(up 156, or 468 vertices). This adds 45,864 High and 12,168 Low packed bytes
including the colour copy. The daytime layout uses the previous bulb size,
count and dark-glass colour. The illustrative season spans November 27
through January 10 inclusive.

Release packaging needs `pnpm data:bake` and a rebuild. Check the draft PR's
CI and head before integration.
