# Low corner paint · 30 December 2026

Refs #1309. Squares owner, branch `samsolomon/low-corner-paint`. Keep the visitor switch off. Refresh the strip pack, transport bake and candidate app together. Bake the world, pack its sheets, stage the assets and regenerate the road overlay against the new pin. Old pins still load the original pair and overview. No new server work.

A 512 px sheet made for detailed geometry loses small roofs and some roads without the corresponding mesh. Bake a second 512 px sheet from the overview source with those features and the lamp alpha. The 36 extra static PNGs total 6,599,140 bytes. Fetch at most two per selection. Replay seasonal crowns from the atlas indices over each clean bitmap. Charge each retained bitmap through release. A missing optional PNG leaves its original atlas square visible and the detailed pair intact.

The two closest squares keep their terrain, street lamps, buildings and trees. Where three or four squares come within 400 m, each gets 512 px paint. The other sheets reuse coarse land with the existing ground shader and the same lighting and wetness. Group the remaining atlas faces together first so each extra sheet costs one draw. Preserve each original UV chart until release. The previous selection stays on screen during upload.

Against b3b8e590 with only the new sheets and references added (40187308), all 25 matched Low phone views at 384 × 692 settled with the same sharp pair, four painted squares, two extra draws, unchanged triangles and no program growth. Resident savings ranged from 37,380 to 40,716 bytes. The Peachtree pan from x 1740 to 2300 at z −10445 retained detail on all 605 sampled frames. Exactly at x 1800 only two squares fall inside the radius. The 29 stills show no blank frame. These are desktop simulations of a phone viewport. The extra sheets do not add near buildings or sharpen terrain silhouettes.

[Phone comparisons](../log/low-corner-paint/phone.jpg)

Under exceptional pressure the compact pair takes priority. The bridge checks for room again on a stationary camera and restores the other sheets when the full staging ticket fits. Moving or reclaiming cancels the check.

After #1500, optional sheets get a separate fetch and decode ticket with a 1.5 s deadline. A 404, bad hash, invalid image or timeout falls back to the original 800 px pair with its own deadline. If that pair cannot fit, the existing pressure fallback still uses 512 px. A late decode keeps its charge until it drains. Missing artwork retries on the next selection. Reordering just the paint-only pair no longer replaces the detailed squares.

The apparent eight-byte overrun in the fixture belonged to the seasonal repaint. Its four-byte PNG is charged twice during a fetch. The test holds that fetch while checking the exact corner refund. Required tests now run a one-cell strip bake and verify the staged PNG through the packet reader.

A superseded native decode can still hold the input slot after cancellation. The replacement pair now remembers the pending sheets and completes them when the slot and budget are free, even if the camera stops. A draining child upload keeps the last published detail visible. Low keys on older pins ignore squares without optional sheets beyond the sharp pair.
