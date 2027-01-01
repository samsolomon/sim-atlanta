# Buckhead people

31 December 2026 · Refs #1560 and #1309. Stacked on the manual-pan head `1d385fa82`. The opening-track owner restacks after manual pan lands.

City draws illustrative people on the Buckhead strip using the existing street figure mesh and material. Sidewalks use the Downtown length rule and a tier cap. Buckhead, Lenox and Lindbergh receive platform and entrance groups. Lenox Square and Phipps Plaza use ordinary Atlanta opening hours in the scene ([Lenox Square](https://www.simon.com/mall/lenox-square/hours), [Phipps Plaza](https://www.simon.com/mall/phipps-plaza/hours)), with current holiday and tenant exceptions outside the model. Armour Yard is outside this release.

Rebuild the web app using the current strip pin. Refresh the Downtown transport bakes and regenerate the R16 and S1 budget proofs because their source fingerprint covers City. The people paths use the existing strip surfaces. Release after buses or earlier if the coordinator clears it first.

Desktop stills compare Midtown with the strip on Low and High at 13:00 and 19:00 Atlanta time on 30 December 2026. [Lindbergh in daylight on Low](../log/buckhead-people/lindbergh-day-low.jpg) uses City camera `2020,-7550,12,65,155` and shows three figures on each platform plus one at the entrance. On Lenox, the ground hides the underground platform group in normal City views. Its street entrance group is visible from the road side at `3044,-10158,135,65,155`.

All stills used #1557(a) traffic. Submitted peaks across the matched views were 250,764 triangles, 35 draws and 82 programs on Low, and 439,035 triangles, 62 draws and 96 programs on High. The kit uses 176 triangles per submitted figure. The full transition-wide budget check uses the regenerated host bounds. Phone verification follows coordinator review of the stills.

All eight spring and winter West and East returns passed with the 36-slot #1557(a) fleet at `888759d34` and regenerated R16/S1 proofs. Independent peaks were 1,499,880 triangles, 214 ledger draws and 83 programs on Low, and 2,533,977 triangles, 218 ledger draws and 98 programs on High. Those returns submitted zero strip figures. On a separate paired Buckhead view, program counts matched the traffic-only build at 65 Low and 94 High. TypeScript and 40 focused tests passed. No phone was used.

## Combined with the 24-slot traffic fleet

The mechanically restacked traffic head `5eff5855d` and people head `2de3d1b58` were tested together as `1daf13625` on main `179fbfe7d`, with refreshed Downtown transport bakes and R16/S1 proofs. All eight transitions passed. Low spring East reached **1,494,710 triangles, 193 draws and 82 programs**, leaving **5,290 triangles**. Winter East reached 1,457,858 triangles, 192 draws and 82 programs. Both Low West returns reached 1,493,549 triangles, 214 draws and 83 programs. High peaks stayed at 2,533,977 triangles, 218 draws and 98 programs. All eight returns submitted zero strip figures. The traffic owner and people worker retained the 24 slots and the existing sidewalk, entrance and platform populations.

At 65° tilt and 155 m orbit distance, the loaded Midtown pose at Peachtree and 10th showed zero sidewalk walkers within 75 m over 0.905 km of mapped sidewalk. The Buckhead Peachtree pose showed one over 0.192 km, or 5.21 walkers per mapped km in both the matched day and night views. Across the selected Low Buckhead runs the before and after population is 150 walkers over 8.475 km, or 17.70 per km. High retains 178 over 9.870 km, or 18.04 per km. Strip people use Midtown’s `figureLooks` clothing palette and shared figure material. [Loaded Midtown control](../log/buckhead-people/midtown-peachtree-10th-day-low.jpg)

The Lenox southwest entrance walker was visible near scene position (3037.49, −35.39, −10161.95) at 13:00. Platform anchors lie between (3086.79, −45.50, −10170.42) and (3195.81, −45.50, −10237.49), beneath the plaza. [Lenox station doors](../log/buckhead-people/lenox-station-doors-day-low.jpg)

## Close views with figures present

The three views below are native-resolution crops of 1920 × 1200 captures at 150 m orbit distance and 65° tilt. Yellow boxes mark the visible figures counted in each crop. The High Museum approach is the populated Midtown visual control. It shows three visible walkers from a group of eight seeded on 0.190 km of authored visitor paths at 13:00, or 42.12 walkers per visitor-path km. Midtown’s ordinary sidewalk source selects no segments at Peachtree and 10th, so walkers per selected sidewalk km is undefined there. Buckhead’s comparable selected-sidewalk density remains 17.70 walkers/km. [Midtown control](../log/buckhead-people/midtown-90-people-detail.jpg)

Lenox Square’s four marked shoppers at 13:00 were at these scene positions (x, y, z), from left to right: (2617.64, −28.37, −10488.57), (2606.43, −28.20, −10479.35), (2603.43, −28.26, −10476.82), and (2601.35, −28.30, −10476.54). The station crop marks its separate southwest entrance walker at (3037.49, −35.39, −10161.95). [Lenox Square](../log/buckhead-people/lenox-square-people-detail.jpg) · [Lenox MARTA](../log/buckhead-people/lenox-station-110-people-detail.jpg)

On combined build `1daf13625`, the occupied Low poses settled for 40 frames each. The reserve column includes the host ledger plus 176 triangles per submitted strip figure and one conservative draw for their shared batch. The renderer column shows the highest submitted frame, including render passes.

| Pose | Strip figures submitted | Reserved triangles | Draws incl. figure allowance | Programs | Triangles spare | Renderer triangles / draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Lenox Square | 4 | 860,791 | 114 | 82 | 639,209 | 235,278 / 31 |
| Lenox station doors | 3 | 844,780 | 115 | 82 | 655,220 | 183,001 / 25 |
| Lindbergh platform and entrance | 7 | 806,432 | 111 | 82 | 693,568 | 207,747 / 33 |

## Platform lamp clearance

Lindbergh and Buckhead waiting spots now sit between posts. The Lindbergh spots are also offset sideways from the mast line. A regression check verifies at least 1 m of horizontal clearance from the mast footprints at every occupied spot on both tiers. Lenox’s underground platform is already below the street and plaza lamps. The 150 m daytime Low view shows six marked platform figures and one entrance walker. [Marked Lindbergh clearance still](../log/buckhead-people/lindbergh-lamp-clearance-low.jpg)

Figure counts, geometry and draw allowances are the same. The joint transition reference remains Low East 1,494,710 triangles, 193 draws and 82 programs, with 5,290 triangles spare, and Low West 1,493,549 triangles, 214 draws and 83 programs. The clearance build's close Lindbergh sample submitted seven figures and reserved 806,570 triangles and 111 draws, leaving 693,430 triangles spare. This capture sampled 64 programs on its own camera route. The occupied reservation moved by 138 host triangles from the earlier sample, with the same figure cost.

## Nearest sidewalk figures and covered walks

The same 12 Low and 36 High sidewalk slots now go to the nearest walkers that pass the camera’s frustum and reach checks. A regression test reverses source order, includes an occluded candidate and varies the surface elevation. Station and mall figures retain their own reservations.

All four Low West and East returns passed with traffic head `205378519`. Spring East reached **1,494,710 triangles, 193 draws and 82 programs**, leaving **5,290 triangles**. Both West returns reached **1,493,549 triangles, 214 draws and 83 programs**. Winter East reached **1,457,858 triangles, 192 draws and 82 programs**. The figure allowance and triangle ceilings are unchanged.

The marked daylight Low JPEGs come from a 150 m orbit. The Buckhead platform has four marked figures, each covered walk has two, and the Phipps east entrance has five. The two walk images are review cutaways with the roofs and upper walls temporarily clipped to expose the walkers. All JPEGs in this PR total 1,381,205 bytes. [Buckhead platform](../log/buckhead-people/buckhead-platform-day-low-marked.jpg) · [West covered walk cutaway](../log/buckhead-people/buckhead-west-walk-day-low-marked.jpg) · [East covered walk cutaway](../log/buckhead-people/buckhead-east-walk-day-low-marked.jpg) · [Phipps east entrance](../log/buckhead-people/phipps-east-day-low-marked.jpg)
