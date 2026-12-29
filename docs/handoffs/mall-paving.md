# Mall paving in the strip's ground paint · 28 December 2026 · Refs #1309

Branch `samsolomon/mall-paving`, from `origin/main` at 172d14837. **Needs the shared strip bake.** Until then nothing changes, and Buckhead is off for visitors.

The ground around Lenox Square and Phipps Plaza was painted as lawn up to the walls. The bake only paved 8.5 m either side of mapped parking aisles, in a box that stops at z −10800, so nearly all of Phipps was left out. It now paves the lots, drives and garage aprons at both malls and leaves the planted beds green.

![The outlines before and after the correction, on the aerial](../log/mall-paving/outlines.jpg)

**Correction, 28 December.** In every head up to 626b6c584 the outlines and beds sit too close to the middle of each mall, north to south: up to about 66 m off at the ends of Lenox and 39 m at Phipps. East to west was right. The aerial server keeps square pixels in degrees. Asked for a picture of any other shape, it returns more ground without saying so, and I read 842 m as 700 m.
- `trace.py` now asks for the size in degrees, and stops if the server's reported edges are more than 0.5 m from the box. A test sends a stretched answer through the request and expects it to stop.
- The hand-traced points were moved by the known stretch, then checked by eye. Phipps's south lot and the lot at 894, −11253 were adjusted on the corrected picture.
- Against mapped buildings, which do not come from the aerial, the picture fits within 1 m north to south and 1.5 m east to west at six of seven. The seventh, a deck with little contrast, gave no usable answer.
- The five other lots listed below come from mapped aisles, so they stand.
- The City stills showed the old paving and are removed. New ones wait for the Studio.

**Price:** no triangles, draws, programs or textures. Three squares change: 0/41/26, 0/41/27 and 0/39/26. Together their largest images get 32 KB smaller.

**How it works**
- `pipeline/prototypes/mall-paving/trace.py` writes `pipeline/scripts/tile_malls.json` (49 KB, not shipped). Site edges were traced by eye on the USGS NAIP aerial, to the middle of the streets around them. Beds are where its near infrared shows plants: 55 at Lenox, 14 at Phipps, 3 at the third lot, none under 40 m² as traced. Rows of street trees are joined into one strip that runs out to the kerb. Tier: inferred.
- `tile_paving.py` `forecourts` paints it after the ground heights are cut, so no height moves. It is not part of the lot list, which would also grade the ground and add lamps. Streets, bays and stations are painted over it.

**Checked**
- The bake's paint steps, run in memory without the paving, repeat the archived Resurgens images exactly in those five squares. With it, the ground heights are identical. Rerun after the correction.
- 23 strip tests (2 skipped, they need a bake), including three for this. One has a point of asphalt near the north and south end of each mall, and fails on the old outlines.
- **Not checked since the correction:** any City render.

**Edge fix, after the coordinator's review:** the first trace followed every tree crown, so the paving beside Phipps looked ragged. The outline is smoother now, small islands are gone, and Phipps's south lot is paved under its street trees. The lot at 894, −11253 is paved too: the aerial shows asphalt, and only the box had left it out.

**Cameras:** Phipps `2600,-11070,122,72,300` (the saved match) and `2690,-10990,215,52,800`. Lenox `2684,-10281,150,52,900`, matched by eye to its 02-site still, whose camera was not written down.

**Colour:** the lots use `#76787c`, the same value as Midtown's mapped lots; roads stay `#5d5f66`.

**Not done:** the real bake, a phone, seasons and weather. Phipps has no stall marks.

## Other lots the box leaves as lawn, z −11300 to −10800

Listed, not changed. The coordinator left these five on #1309. Areas are mapped aisles widened to bay depth, without buildings.

| Centre | Area | Only the box limit? |
|---|---:|---|
| 1381, −10981 | 7,100 m² | Yes, but OpenStreetMap maps a garage here |
| 1257, −11046 | 4,300 m² | Yes, but OpenStreetMap maps a garage here |
| 761, −11075 | 4,000 m² | Half. The rest is not in commercial land |
| 2990, −11166 | 2,300 m² | No, not in commercial land |
| 981, −10838 | 2,300 m² | No, not in commercial land |
