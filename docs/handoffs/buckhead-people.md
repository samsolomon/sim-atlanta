# Buckhead people

31 December 2026 · Refs #1560 and #1309. Stacked on the manual-pan head `1d385fa82`. The opening-track owner restacks after manual pan lands.

City draws illustrative people on the Buckhead strip using the existing street figure mesh and material. Sidewalks use the Downtown length rule and a tier cap. Buckhead, Lenox and Lindbergh receive platform and entrance groups. Lenox Square and Phipps Plaza use ordinary Atlanta opening hours in the scene ([Lenox Square](https://www.simon.com/mall/lenox-square/hours), [Phipps Plaza](https://www.simon.com/mall/phipps-plaza/hours)), with current holiday and tenant exceptions outside the model. Armour Yard is outside this release.

Rebuild the web app using the current strip pin. Refresh the Downtown transport bakes and regenerate the R16 and S1 budget proofs because their source fingerprint covers City. The people paths use the existing strip surfaces. Release after buses or earlier if the coordinator clears it first.

Desktop stills compare Midtown with the strip on Low and High at 13:00 and 19:00 Atlanta time on 30 December 2026. [Lindbergh in daylight on Low](../log/buckhead-people/lindbergh-day-low.jpg) uses City camera `2020,-7550,12,65,155` and shows three figures on each platform plus one at the entrance. On Lenox, the ground hides the underground platform group in normal City views. Its street entrance group is visible from the road side at `3044,-10158,135,65,155`.

All stills used #1557(a) traffic. Submitted peaks across the matched views were 250,764 triangles, 35 draws and 82 programs on Low, and 439,035 triangles, 62 draws and 96 programs on High. The kit uses 176 triangles per submitted figure. The full transition-wide budget check uses the regenerated host bounds. Phone verification follows coordinator review of the stills.

All eight spring and winter West and East returns passed with the 36-slot #1557(a) fleet at `888759d34` and regenerated R16/S1 proofs. Independent peaks were 1,499,880 triangles, 214 ledger draws and 83 programs on Low, and 2,533,977 triangles, 218 ledger draws and 98 programs on High. Those returns submitted zero strip figures. On a separate paired Buckhead view, program counts matched the traffic-only build at 65 Low and 94 High. TypeScript and 40 focused tests passed. No phone was used.
