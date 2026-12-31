# Peachtree Road bus follow

Captured in City on `0fc983373` with the existing Buckhead road pack
`c6285d53ec10`. A local fixture sent two Route 23 GPS observations through
the live bus client. The rail endpoint was offline during the replay, so
the scene clock shows Timetable and the selected bus card shows Live. The
camera follows north from Midtown at z = −6468 to Buckhead at z = −6532.

| Tier and light | Midtown | At the join | Buckhead |
| --- | --- | --- | --- |
| Low, noon | [South](low-day-south.webp) | [Seam](low-day-seam.webp) | [North](low-day-north.webp) |
| Low, 9 p.m. | [South](low-night-south.webp) | [Seam](low-night-seam.webp) | [North](low-night-north.webp) |
| High, noon | [South](high-day-south.webp) | [Seam](high-day-seam.webp) | [North](high-day-north.webp) |
| High, 9 p.m. | [South](high-night-south.webp) | [Seam](high-night-seam.webp) | [North](high-night-north.webp) |

[High follow clip](follow.mp4). Condensed from the daytime replay.

All 1,863 sampled frames retained one instance and the same followed ID.
R16 was mounted on the approach and yielded to its far form on the way
north. The pose stayed on the drawn surface. The largest frame-to-frame
height change at the line was 6.8 cm on Low and 10.0 cm on High. The High
night seam still shows the headlight pool crossing the join.
