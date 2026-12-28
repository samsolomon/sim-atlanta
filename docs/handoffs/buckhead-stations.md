# Buckhead and Lenox stations for City · 28 December 2026 · Refs #1309 and #1228

Branch `samsolomon/buckhead-stations` from `94eece258`. The builders are not imported by City. The track owner calls them when the rails land.

## Price before building

Estimates, per view, for one station each. The near form draws only when the camera is within 800 m of the island centre. Otherwise the far form draws. Both go into the existing North Line vertex-colour batch, with lamps as brightened vertex colours, so each view adds 0 draws, 0 programs and 0 textures.

| View | Buckhead Low / High | Lenox Low / High |
| --- | ---: | ---: |
| Join, Lindbergh | 80 / 80 | 60 / 60 |
| Buckhead station | 1,750 / 3,900 | 60 / 60 |
| Lenox | 80 / 80 | 1,400 / 3,000 |
| Phipps, GA 400 mid-strip, worst case with both near | 1,750 / 3,900 | 1,400 / 3,000 |
| Strip-wide | 80 / 80 | 60 / 60 |

Memory is about 48 B per triangle for one indexed copy and 96 B with the upload copy. With both near forms and both far forms resident that is about 0.30 MiB Low and 0.65 MiB High. No generic shell draws at either site today, so nothing has to leave when a station appears.
