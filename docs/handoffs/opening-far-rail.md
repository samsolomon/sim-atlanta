# Northern branches, resident track · 30 December 2026

Refs #1309. The rail owner starts at 949490fee with the visitor switch off.

**Architect review, 30 December.** Significant at the dual east return. Gold alone costs 770 triangles before Red against 413 projected free. Use Canterbury's chord bounds for both ballast tops, preserve both portal cuts and the oblique east clip, and charge the full resident pair through every swap. Check real Low corners and force an invalid fifth cell after a sharp swap. A failed capacity check must leave the full far road available on restore.

**Product design review, 30 December.** Significant when a leaf fails to arrive. Keep both branches on screen from the split to the board planes, with only the signed Lenox cover interval hidden. Inspect both ends and the split on High and Low. Exposed tops without supports or portal faces are intermediate work. Keep the switch off through detailed deck, station, terrain and train checks.

## First mount

On road overlay `9972984e`, the northern Red ballast from z −9372 to −11300 adds 264 triangles. Gold adds 120 through both Lenox approaches to x 3500. Combined with 390 for the bores and split, reserve 774 triangles in the shared batch. The 384 increment costs 36,864 bytes on the shared ticket and leaves **29 projected Low east triangles** from 413. No change to limits, draws, programs or textures. Whole replacement buffers on this pin cost 1,928,478 bytes Low and 4,842,666 High, with 4,766 and 12,584 approach triangles respectively. Retaining duplicate ring vertices broke High's 16-bit index. Sharing only matched position, packed normal and colour leaves 65,321 vertices on the all-supports High fixture. Run this guard again before adding any more resident geometry.

The indexed face test expands both tiers and compares every position at float precision. 89 focused tests and the separate Low way bake guard passed. The switch-off app build passed type checking and scanned 46 outputs with zero strip leaks. Rebuild the transport bake and app together for deployment.

Run `node web/scripts/tiles/rail-far.mjs CAMERA_TEST_BUILD REPORT_DIR` under the Studio lock. On Low the two-way walk published five different terrain pairs and had four sharp road cells in 45 frames. Peak indices were 44,877 of 46,749. Forcing all cells to coincide required 78,162 and threw only after restoring the visible 23,361-index far road. A separate test restores after upload loss. These counts apply to this pin only.

Captured seven views on both tiers at 14:00 and 22:00 with the clock pinned and clean UI. [High split approaches](../log/opening-far-rail/high-14-seam.jpg) and [Low at night](../log/opening-far-rail/low-22-seam.jpg). The transition to bare running surfaces is visible. No release signoff. Next mount the Red deck and taper, then the near Gold crossing and both station cuts. Check daylight between ballast rings at 2435,−8460,45,75,60. Before enabling freight paint list **every road above NS** and prove its deck stays clean. Then fit the Low NS ribbon, wire graded cars and Follow, repeat the road joins, failed detail returns and final phone gate on bake 3. No NS paint enabled here.

## NS paint gate — closed pending deck protection

The bake 2 Overture roads archive (2026-11-18.0) has 28 centreline intersections with the two signed NS routes. I projected its LineStrings into Five Points metres, intersected each segment with both route polylines, then checked the road's level and bridge flags at that fraction and the NS bridge intervals at the crossing z.

| Crossing above NS | Overture ID prefix | East track x,z | West track x,z |
|---|---|---|---|
| Lenox Road south footway | b96921a0 | 3077.8, −10120.8 | 3076.5, −10124.4 |
| Lenox Road | 2c932d71 | 3088.6, −10126.1 | 3087.2, −10129.7 |
| Lenox Road north footway | dbd3f5a9 | 3097.8, −10130.6 | 3096.6, −10134.4 |

All six hits are level +1 with a bridge flag, outside the five NS bridge intervals per track. The other 22 hits fall on NS bridges over Armour Drive, Lindbergh Drive and its two paths, both Piedmont carriageways and two paths, PATH400 and both GA 400 carriageways. This inventory covers the archived roads. Verify the final road input, deck edges, custom meshes and paint order before enabling paint. The six coordinates alone do not describe a safe mask.
