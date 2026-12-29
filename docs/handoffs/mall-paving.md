# Mall paving in the strip's ground paint · 28 December 2026 · Refs #1309

Branch `samsolomon/mall-paving`, from `origin/main` at 172d14837. **Needs the shared strip bake.** Until then nothing changes, and Buckhead is off for visitors.

The ground around Lenox Square and Phipps Plaza was painted as lawn up to the walls. The bake only paved 8.5 m either side of mapped parking aisles, in a box that stops at z −10800, so nearly all of Phipps was left out. It now paves the lots, drives and garage aprons at both malls and leaves the planted beds green.

![Lenox Square, before and after, beside the aerial](../log/mall-paving/lenox.jpg)
![Phipps Plaza, before and after, beside the aerial](../log/mall-paving/phipps.jpg)
![Phipps Plaza from the saved match camera; the aerial is north up](../log/mall-paving/phipps-match.jpg)

**Price:** no triangles, draws, programs or textures. Three squares change: 0/41/26, 0/41/27 and 0/39/26. Together their largest images get 17 KB smaller.

**How it works**
- `pipeline/prototypes/mall-paving/trace.py` writes `pipeline/scripts/tile_malls.json` (49 KB, not shipped). Site edges were traced by eye on the USGS NAIP aerial, to the middle of the streets around them. Beds are where its near infrared shows plants: 46 at Lenox, 15 at Phipps, none under 40 m² as traced. Rows of street trees are joined into one strip that runs out to the kerb. Tier: inferred.
- `tile_paving.py` `forecourts` paints it after the ground heights are cut, so no height moves. It is not part of the lot list, which would also grade the ground and add lamps. Streets, bays and stations are painted over it.

**Checked**
- The bake's paint steps, run in memory without the paving, repeat the archived Resurgens images exactly in those five squares. With it, the ground heights are identical. Rerun after the edge fix below.
- 21 strip tests (2 skipped, they need a bake), including one for this.
- Day and night, Low and High, at five cameras. The stills combine this branch with the two unmerged mall branches and the generic shells taken out.

**Edge fix, after the coordinator's review:** the first trace followed every tree crown, so the paving beside Phipps looked ragged. The outline is smoother now, small islands are gone, and Phipps's south lot is paved under its street trees. The lot at 894, −11253 is paved too: the aerial shows asphalt, and only the box had left it out.

**Cameras:** Phipps `2600,-11070,122,72,300` (the saved match) and `2690,-10990,215,52,800`. Lenox `2684,-10281,150,52,900`, matched by eye to its 02-site still, whose camera was not written down.

**Colour:** the lots use `#76787c`, the same value as Midtown's mapped lots; roads stay `#5d5f66`.

**Lawn left inside the two outlines, outside the beds:** 140 m² at Lenox and 157 m² at Phipps, down from 135,422 and 67,306.

**Not done:** the real bake, a phone, seasons and weather. Phipps has no stall marks. The Lenox stills and the Phipps match stills are from before the edge fix. In those stills the 192 px far images are an approximation; the bake makes the real ones.

## Other lots the box leaves as lawn, z −11300 to −10800

Listed, not changed. The coordinator left these five on #1309. Areas are mapped aisles widened to bay depth, without buildings.

| Centre | Area | Only the box limit? |
|---|---:|---|
| 1381, −10981 | 7,100 m² | Yes, but OpenStreetMap maps a garage here |
| 1257, −11046 | 4,300 m² | Yes, but OpenStreetMap maps a garage here |
| 761, −11075 | 4,000 m² | Half. The rest is not in commercial land |
| 2990, −11166 | 2,300 m² | No, not in commercial land |
| 981, −10838 | 2,300 m² | No, not in commercial land |
