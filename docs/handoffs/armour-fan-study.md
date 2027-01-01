# Armour Yard · layout study · 1 January 2027

Refs #1611 and #1309. The track owner is holding the draft on `samsolomon/armour-fan-1611` for the choice of Low treatment. No release change. The camera-test build on `603adec80` uses R90 release data from `9e22357b3` and the marked `8b9ecacd` strip. Choose `q=high&fan=high`, `q=low&fan=ribbon` or `q=low&fan=paint`. Omit fan for the control. The [lab survey](armour-shop.md) supplies the alignments. Both Low choices use four additional illustrative parked pairs and five stops. High uses a wider index in the shared draw.

The southeast view is `1925,-6668,-16,43,780`. The east view is `2105,-6670,-71,68,750`, with the doors closer at `2045,-6680,-74,60,570`. The west view is `1720,-6680,68,57,540`. Clear weather, 8 January 2027 at 15:01:05 and 23:01:05 EST. The coordinator has the original images and paired Low sheets.

## Low West return

The first runs with the copied release bakes timed out waiting for R16 in all three cases. The build flagged stale street bakes. With transport baked for the study code, all three runs from (1000, −6900) to (1000, −6400) passed. Each peaked at 214 draws and 83 programs. The limit is 102,760,448 bytes.

| Study | Added resident geometry bytes | Added triangles | Peak charged bytes | Bytes free | Peak triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Control | 0 | 0 | 102,471,525 | 288,923 | 1,493,601 |
| Thin ribbons | 88,920 | 1,110 | 102,566,165 | 194,283 | 1,494,711 |
| Ground paint | 24,192 | 252 | 102,501,165 | 259,283 | 1,493,853 |

The cars and stops account for 24,192 bytes and 252 triangles. The ribbons add 64,728 bytes and 858 triangles. Paint draws into the existing ground sheet with zero added texture or track mesh allocation. The charged totals include reservation margin. Prefer ribbons because the painted tracks blur together at the door approaches.

## Before release

The first two east approaches in the lab meet at local (154.93, 14.48) with no onward chord. Verify that connection before finishing. Check the western stop and grade, remove unsupported blue drives, and review ballast and night visibility. Check all fourteen door sills, the control bridge, shunt and card, R16 continuity and matched weather views on both tiers after approval. The small green roofs are separate.
