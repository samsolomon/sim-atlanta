# Low street traffic · Refs #1557 and #1309

Traffic owns `samsolomon/traffic-low-1557`, rebased from #1556 onto main at `179fbfe7d`. Step A covers the six existing ground corridors. The revised Low deal has 24 slots. The separate Midtown deal retains its phases, models and paint. Positions are illustrative. Reported HPMS counts inform density only. The Midtown crossing and freeway switches stay off. Refresh the transport bakes and rebuild the web app. No strip rebake or repin.

## Architect review · 31 December 2026

The spring east reversal at x 2000 held S2 while S1 staged. The base used 1,499,480 triangles. Hold all 308,505 bytes and six draws throughout the swap. Before a section grows its charge, lend only car triangles, in 400-triangle increments up to 6,400. Check actual geometry before each submission. Restore the allowance on completion, abort or release. R16 uses the signed 51,914,768 byte maximum only with a verified current bake. The old 50 MiB reservation rounded up by 514,032 bytes.

## Product design review · 31 December 2026

At the tight return the target lies more than the 800 m car reach from Buckhead. Verify both the worst ledger frame and a view where cars are visible. Check the return without another camera move and compare the same daylight and night clocks against Midtown. Report the 24-car Midtown demand target separately from dealt slots and moving cars. Check both tiers, the 83/98 program caps and the phone before release.

## Margin at the east handover

The base alone left 520 triangles, so thinning cars to zero would still miss the requested 5,000 spare. On Low east S2, stop the trunk index range before the five downward-facing triangles seated at each tree's foot. Keep every position, side, top, crown, material and shadow pass. The row measurement counts the resulting draw range, including any shadow pass. Refresh the ground and transport bakes. The traffic ticket keeps the larger 36-slot byte allowance for profiles and cold replacement. It now leaves 5,000 triangles for the return before rounding down to a whole 400-triangle increment. The spring and winter results follow.

## Matched returns on the opening pin

Rebuilt transport caches for each tree using the same R86d data. Ran `web/scripts/tiles/join-budget.mjs` against camera builds of #1556 at `1d385fa82` and `fc8dc64d5` with road pin `c6285d53`. Each column gives the base peak → traffic peak. Single numbers are identical. These are independent maxima of the selection ledger and the renderer program count. They include staging. They are not GPU timings or a count of triangles visible in a still.

| Tier and return | Triangles | Draws | Programs | Bytes |
|---|---:|---:|---:|---:|
| Low R16, both seasons | 1,487,149 → 1,493,549 | 208 → 214 | 83 | 102,671,556 → 102,466,029 |
| Low S1/S2, spring | 1,499,480 → 1,494,710 | 187 → 193 | 82 | 91,064,309 → 91,372,814 |
| Low S1/S2, winter | 1,462,628 → 1,457,858 | 186 → 192 | 82 | 91,041,205 → 91,349,710 |
| High R16, spring | 2,533,977 | 218 | 98 | 201,050,732 |
| High S1/S2, spring | 1,969,325 | 186 | 97 | 180,427,907 |
| High R16, winter | 2,387,705 | 218 | 98 | 201,050,732 |
| High S1/S2, winter | 1,937,705 | 185 | 97 | 180,366,499 |

The spring east reversal leaves 5,290 triangles spare. The west return leaves 6,451 triangles, six draws and 294,419 bytes on Low. West has zero program spare on either tier. These figures exclude the separate people and bus branches.

On the spring reversal S2 held 1,117 trunks. The final five faces per cylinder point down at the ground. Skipping those indices in the colour and shadow passes saves 11,170 triangles without changing a tree's position, colour or silhouette. The row fell from 490,707 triangles to 479,537. S1 still measured 337,793. The other rows and High retain complete cylinders.

## Verification

The 24-slot deal initially rounded Sidney Marcus Boulevard down to zero. Reserve a slot from a street with multiple cars, preserving total slots and the reported volumes. The test checks all six names and compares the instantiated layer with the directional deal. TypeScript, 490 tests in the tiles and terrain model suites (12 skipped) and the switch-off build (46 outputs, zero leaks) passed. The unmarked local build warned about stale downtown caches. The marked comparison used fresh bakes.

## Low traffic density

At peak demand Midtown aims for 24 visible cars and deals 59 slots across six rows. Buckhead deals 24 slots on the six ground corridors. A slot can be offstage, stopped or behind the camera.

| Atlanta start, 29 December | Midtown moving | Buckhead moving | Midtown per directed km | Buckhead per directed km |
|---|---:|---:|---:|---:|
| 07:06 | 16.87 | 23.05 | 0.509 | 0.594 |
| 12:09 | 15.82 | 22.25 | 0.478 | 0.573 |
| 21:00 | 12.78 | 14.63 | 0.386 | 0.377 |

Flat-floor sample of the Low arterial layer with baked hourly demand. Take 60 pairs at ten-second intervals. Count motion of 0.1–4 m over 250 ms on the same course. Union the strip's 800 m windows and collapse duplicate positions. Include cars turning in Midtown, but exclude turn paths from the length because they run over through roads already counted. Directed through lengths are 33.120 km in Midtown and 38.826 km in Buckhead. Counting turn paths again inflated the first Midtown denominator to 74.493 km. This comparison measures activity on these routes before buildings obscure cars.

## Piedmont and the station checks

At `2305,-6680,0,48,460` in clear weather, follow Piedmont south to z −5300, let S2 mount, then return. Low on the same camera build, `groundTraffic=0` → default, 1920 × 1080. Day and night on 29 December at 12:17:30 and 20:06:20 Atlanta both measured 835,454 → 841,854 triangles, 114 → 120 draws and 82 → 82 programs after the return. The actual strip SUV cost 388 triangles and one draw. It is near the top of the frame on the north side of the freeway. The entire route including staging peaked at 1,478,773 → 1,485,173 triangles and 202 → 208 draws, 82 programs. In spring the same approach at 14:02:22 on 30 March reached 1,488,310 → 1,494,710. The return frame then contained no strip car. A frame with a visible car and the absolute peak are separate checks.

Matched Low S2 at 150 m and tilt 69°. No exposed trunk underside or gap at the second bank (2240.5, −5520.5, bearing 275°), bridge (1813.5, −4931.5, 340°) or terraced yard (3128.5, −5262.5, 146°). The first slope (2228.5, −5378.5, 90°) had an obstruction across the base. Checked that a trunk actually stood at each target and the camera was above it. Only Low S2 uses this shortened range.

Review flagged possible loss of near forms when a pending child competes with traffic. Buckhead and Lenox station checks at `2138,-10586,0,50,200` and `3143,-10205,0,50,200` kept sharp detail, the station, all three landmark reservations and Lenox parking. Both had 64 programs. The station frames showed no moving strip cars. These checks cannot rule out every ordering of competing loads.

## Joint Low checks with pedestrians

Before lane recentering, #1562 at `5eff5855d` plus #1564 at `2de3d1b58` on `179fbfe7d` gave `1daf13625`. All eight return rows matched the table above. None of the four Low returns had a strip figure in view. A second Low trace used the same build at 1440 × 900 in clear weather, 30 March 2027 at 14:02:22 and 24 December 2026 at 20:03:23 Atlanta. Count projected strip instances in the camera frustum before occlusion. Add 176 triangles per projected figure to the ledger on each sampled frame. They share the existing distant figure draw. The ledger already reserves traffic. Each row gives the highest approach peak among the sampled poses containing both groups for that season and side. The last column deducts the 5,000 required spare as well.

| Pose | Cars / people settled | Settled triangles | Peak triangles | Peak draws | Programs | Beyond margin |
|---|---:|---:|---:|---:|---:|---:|
| Spring east Lenox `2520,-10553,-84,62,535` | 1 / 4 | 860,791 | 991,535 | 119 | 82 | 503,465 |
| Spring west Village `986,-9314,-153,62,535` | 1 / 1 | 857,269 | 1,002,677 | 119 | 82 | 492,323 |
| Winter east Buckhead `2160,-10570,72,53,500` | 1 / 5 | 860,669 | 963,514 | 119 | 82 | 531,486 |
| Winter west Village `1025,-9423,-146,62,535` | 1 / 5 | 854,469 | 999,877 | 119 | 82 | 495,123 |

Spring Lindbergh also showed one car and ten figures, with 968,600 triangles, 126 draws and 63 programs at peak. Winter Phipps had one car and five figures at 963,444 / 119 / 82. These samples do not cover the joint phone run.

## Right lane on the painted tread

R86 `29809b096` puts live High cars on yellow paint on divided streets. The dormant Low route does too. The strip bake paints an axis even on a one-way roadway. For these illustrative cars the lane centre is halfway between that axis and the right edge in driving order. Use the widths from `pipeline/scripts/tile_surface.py` and the paint rule in `tile_paving.py`. Preserve the reference line for the seeded deal, signals and stop distances. Use the parallel vehicle path for body placement, bounds, terrain samples and lights.

Maximum absolute lateral error in metres from the original R86 route builder and the corrected plan. The test in `ground-traffic.test.ts` checks both endpoints of every directed segment on the six corridors. The error is linear between endpoints. Sidney Marcus tapers at a width change.

| Road | R86 High | R86 Low (inactive) | Corrected High | Corrected Low |
|---|---:|---:|---:|---:|
| Peachtree | 3.50 | 3.50 | 0.00 | 0.00 |
| Piedmont | 2.75 | 2.75 | 0.00 | 0.00 |
| Roswell | 3.25 | 3.25 | 0.00 | 0.00 |
| West Paces Ferry | 0.76 | 0.76 | 0.00 | 0.00 |
| Lenox | 2.75 | 2.75 | 0.00 | 0.00 |
| Sidney Marcus | 3.25 | 3.25 | 0.25 | 0.25 |

Southbound Piedmont Road Northeast, part `5cf67e54-73f0-4983-b045-bba2d76bafd9:2`, has an 11 m tread. On the segment from (2307.99, −6842.27) to (2309.76, −6814.25) the new daytime SUV instance centre is (2306.43872, −6823.20654). At that z the right lane centre is x 2306.43874. The measured error is below 1 mm. A separate test exercises the actual body matrices at both tiers.

## Matched Low views

Clear, 1920 × 1080 on 29 December 2026. Piedmont `2308,-6800,210,46,190` and Midtown `714,-3838,210,46,190`. The off frames disable strip traffic on the same build.

| Atlanta | Piedmont off | Piedmont | Midtown |
|---|---|---|---|
| 12:17:30 | [Off](../log/buckhead-traffic-low/piedmont-off-day.jpg) | [Day](../log/buckhead-traffic-low/piedmont-day.jpg) | [Day](../log/buckhead-traffic-low/midtown-day.jpg) |
| 20:06:20 | [Off](../log/buckhead-traffic-low/piedmont-off-night.jpg) | [Night](../log/buckhead-traffic-low/piedmont-night.jpg) | [Night](../log/buckhead-traffic-low/midtown-night.jpg) |

Both close pairs settled at 835,454 → 841,854 triangles, 114 → 120 draws and 82 programs. Renderer calls went from 41 to 42. The SUV is harder to see at night between pools of light. Matched returns and joint traces above preceded lane recentering. The correction uses the same tickets and batches. The directed density check repeated unchanged. TypeScript passed, 532 tests passed with 12 skipped, and the strip-off scan found zero leaks in 46 outputs. The camera build used refreshed bakes. The local strip-off build warned that its downtown caches need refreshing. The strip owner runs the joint A16 check separately. Final review and phone clearance are pending.

## Review follow-up on 31 December

[High Piedmont day](../log/buckhead-traffic-low/piedmont-high-day.jpg) at `2308,-6800,210,46,190`, 1920 × 1080, clear. With the traffic clock held at 12:17:37 Atlanta time on 29 December, the sedan and SUV both sit to the right of their stripe.

The Low rush fixture held 3,300 bytes before the focus move. The test now requires a drop from the actual pre-move reading. Disabling page deletion failed the comparison at 3,300 against 3,300.

The 51 recorded pedestrian and street views peaked at 1,002,501 triangles on approach to the Village. The closest spring host return held S2 while charging 337,793 triangles for S1 at x 2000, z −6900. It fit at 1,494,710 including cars. No recorded child refusal was attributable to the street ticket. These samples cannot rule out a tighter pending request.

The ledger now admits child jobs and near forms against the fixed bytes and draws, then assigns the Low cars the triangles left after the 5,000 margin. It recalculates on publication, release and actual drain. With a 1,499,000-triangle request, both tests failed on the former code. The new code lends all 6,400 triangles, holds the loan while a cancelled reader drains and returns the full allowance after release. High is unchanged.

After integrating #1566, the spring R16 and S1/S2 returns matched the four spring rows above. TypeScript passed, 504 tests passed with four skipped, and the strip-off build found zero leaks in 47 outputs. No A16 claim for this revision.
