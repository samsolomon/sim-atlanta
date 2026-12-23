# Low yard firs · #1118

The Studio lead owns integration. The Low near-house mesh draws every eligible standing fir with the full spiral and one triangle per bulb. The existing roof density, yard figures and 27 November–6 January season gate carry through. Release packaging needs `pnpm data:bake` and a fresh `pnpm build`.

[Phone at night](../log/low-yard-firs/01-night-phone.jpg) · [Desktop at night](../log/low-yard-firs/02-night-desktop.jpg) · [Virginia Highland](../log/low-yard-firs/03-second-angle.jpg) · [High reference](../log/low-yard-firs/06-high-reference.jpg)

The night comparisons use December 24, 2026 at 22:00 ET. The matched Ansley Park camera is `cam=866.5,-4718.5,0,56,150`, and the Virginia Highland camera is `cam=3148.5,-3266.5,115,56,150`. The phone viewport is 384 × 692. Desktop is 1440 × 900. The High night, July 14 daytime Low and January 7 nighttime Low controls each differ by zero RGB pixels at 1440 × 900, with the film-grain phase and ambient-occlusion noise held fixed.

A dev probe counted unique lit standing firs and emitted bulbs within 350 m of each survey focus and inside the mapped neighbourhood. Each count reflects the near-house meshes built at that camera, including trees outside the screenshot's frame.

| Neighbourhood and survey focus (x, z) | Main Low firs / bulbs | Main High firs / bulbs | Candidate Low firs / bulbs |
| --- | ---: | ---: | ---: |
| Ansley Park (700, −4800) | 8 / 90 | 25 / 3,377 | 9 / 1,901 |
| Virginia Highland (3000, −3200) | 11 / 122 | 21 / 2,901 | 12 / 2,313 |
| Morningside/Lenox Park (2850, −4700) | 20 / 240 | 33 / 3,994 | 21 / 3,221 |

Main `b9d194e6b` and the candidate used fresh bakes from the same staged inputs. Each adopted its bake. Both production builds and 39 focused tests passed. Three interleaved Low east-seams pairs held 35 draws and 82 programs. The geometry median was 168.7 → 169.2 MiB at the end and 196.8 → 198.2 MiB at peak. Main peak heap was 344/344/342 MiB and the candidate was 346/346/347 MiB. All six after-GC readings were 323 MiB.

The Christmas Midtown guard was 1,525,981 → 1,526,313 triangles on all three pairs, with 77 draws and 82 programs. On December 24 at the guard camera the daytime count was 1,523,373 → 1,523,705 and the night count was 1,525,197 → 1,525,529. The wider Midtown share camera has its own framing. It drew 1,817,578 → 1,821,040 by day and 1,822,702 → 1,826,164 by night, at the same draws and 82 programs on both builds.

High east-walk peak readings were 457/446/448 MiB on main and 457/449/459 MiB on the candidate (median 448 → 457, ceiling 460). The after-GC readings were 426/425/426 and 426/426/426 MiB (median 426 on both). Every run counted 85 draws and 97 programs.

The 384 × 692 Ansley Park night comparison changes 2,864 pixels, concentrated around the lit crown. The daytime crops show small dark bulb outlines around the lower tiers. The roof strings and yard figures keep their existing shapes. Season, clock and weather sweeps peaked at 82 programs on Low and 97 on High, with zero late compiles.

The two downtown bakes differ in their code and input fingerprints. The aligned geometry payloads match byte for byte, as do the other 108 staged data files.

## Seasonal Low east walks

Each row uses three interleaved main/head pairs. Memory is in MiB. The 345 MiB after-GC gate passed in December, April and July. Draw counts and program counts matched throughout. April and July also matched on triangles.

| Season | After-GC heap, main → candidate | Peak heap, main → candidate | Peak geometry, main → candidate | Draws / programs |
| --- | --- | --- | --- | --- |
| December | 337 → 337 (336/337/337 → 337/337/337) | 364 → 368 (364/366/364 → 366/373/368) | 185.8 → 187.2 | 68 / 82 |
| April | 329 → 329 (329/330/329 → 329/329/329) | 359 → 359 (359/359/359 → 359/359/360) | 178.2 → 178.2 | 68 / 81 |
| July | 329 → 329 (329/330/329 → 329/330/329) | 359 → 359 (359/359/359 → 359/360/359) | 178.7 → 178.7 | 63 / 81 |
