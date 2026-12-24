# Cherokee at I-20 · Low, daytime

[A16 comparison](cherokee-seam-a16.png) · [Desktop Chrome comparison](cherokee-seam-chrome.png)

At `cam=1795,1170,-90,53,430` the camera looks west. The horizontal break crosses I-20 at x = 1800 m near z = 1170 m. All eight A16 loads on `34080753` have Summerhill North built above the break (west) and east-s11 far below it (east). Desktop Chrome shows the same division. The A16 crops use current load 1 and candidate load 2 from the candidate run and equal load 2 from the equal run.

Both sections meet **inside** leaf `0/40/41` (x 1400–2200, z 700–1500). No tile changes level here. The existing [Cherokee divider work](../../handoffs/cherokee-s11.md) already records the change in sharpness. Current uses the east strip atlas. Equal and candidate put a sharper copy of the same row map on the same far ground grid. All three use City’s road painter. Tile packet edges have no role in this join.

## Measurements in metres

I replayed `paintConnector` from `web/src/terrain/connector-paint.ts` on both frozen context files and recorded stroke and fill vertices before rasterization. For each lane divider I intersected its polyline with x = 1800 and compared accumulated path length plus dash offset modulo 12 m (3 m paint, 9 m gap), following traffic direction. All ten corresponding phases agree to 0.0001 m. For example, the dividers at z = 1161.0896 and 1177.9169 have phases 2.1997 and 3.0654 respectively on **both** sides.

| Arm | Dash phase jump | Road edge lateral jump | Shoulder jump | Solid stripe width west → east | Dash width west → east |
| --- | ---: | ---: | ---: | ---: | ---: |
| Current | 0.0000 | 0.0000 | 0.0000 | 1.174 → 3.400 | 0.897 → 2.600 |
| Equal L0 | 0.0000 | 0.0000 | 0.0000 | 1.174 → 0.567 | 0.897 → 0.433 |
| Candidate | 0.0000 | 0.0000 | 0.0000 | 1.174 → 0.567 | 0.897 → 0.433 |

The outside line centres meet at z = 1143.3396 and 1195.6644. The shoulder limits meet at 1142.5395 and 1196.4640. The source mainline centrelines meet at 1155.05 and 1184.05. These are motorway shoulders with no sidewalk crossing the freeway join. Glenwood Avenue is a separate street at 1210.09.

The visible ink changes even with coincident paths. Low uses 1.381 m per texel west (`terrain/ground-map.ts`), 4 m east in current (`city/east-far.ts`) and 0.667 m east for both comparison arms (`scripts/tiles/config.ts`). The painter scales solid and dashed widths to 85% and 65% of a texel here. The outside of a solid stroke therefore steps outward by 1.113 m in current and inward by 0.303 m in both sharper arms. Independent sampling also changes how much of a dash appears at the cut. The table measures paint paths, not screen pixels or terrain height. No tile fix or gate rerun was needed.

## Suggested follow-up

Match I-20 lane and shoulder paint across the Summerhill North and far east-s11 maps on Low. Keep the continuous divider and check dash ends and stroke widths on both sides as the row changes detail.

`?view=city&east=1&clean&q=low&speed=0&t=2026-11-20T13:20:00-05:00&cam=1795,1170,-90,53,430`
