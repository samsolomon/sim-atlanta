# Resurgens Plaza above the Lenox tunnel

The main roof sits about 97 m above the surrounding street, with a mechanical room another 6 m higher. A blanket exclusion removed the entire office because much of it stands directly above the tunnel. The strip now admits only the measured footprints above covered track. The east wing loses its corner at the portal and the low annex stops before the platform.

## Evidence and estimates

The source is [USGS Georgia Statewide B3 2018](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B3_2018/ept.json), sampled in Five Points coordinates with the corridor EPT reader. B2 yielded no points here. The B3 rectangle from (2960, −10440) to (3410, −10060) contained 944,163 points. Elevations are in metres NAVD88. Ground-class returns within eight metres outside the mapped parent have a median of 281.8 m. The two ends differ in street grade by about two metres.

| Part | Evidence | Adopted elevation |
|---|---|---:|
| Centre of 1afb2077 | 7,547 returns two metres inside the slab between the wing joints, median 379.18 | 379.2 |
| Mechanical room | 1,875 points between 384 and 387 m across the parent, median 385.01 | 385 |
| West and east bd4d183d | 1,394 and 1,731 inset returns, medians 324.16 and 323.79 | 324.2 and 323.8 |
| Adjoining 43f85062 | 1,404 returns at 295.4–295.8 m and 517 at 290.7–291.3 m, medians 295.57 and 290.95 | 295.6 and 291 |

The [daylight view from Zeller](https://zeller.us/portfolios/resurgensplaza/) shows an estimated 63 × 38 m central slab on a 101 × 38 m base, stone piers around dark bays and a setback rooftop room estimated at 30 × 22 m. [The terrace at dusk, page 2](https://platform.reverecre.com/api/project-file/26a12c2d-f4ac-47ec-b8ed-383c06dc8351/Investment%20Summary_Resurgens%20Plaza.pdf#page=2) shows warm light at the foot of the piers and scattered lit offices. Full-night coverage remains uncertain. The existing stone palette and procedural windows give illustrative lighting. The solid base simplifies the open parking levels. No photo or new texture ships.

The annex has two distinct roofs over 926 m². Extending solid walls along the narrow link would fill the platform. Keep generic extrusions off Lenox 276210dc and Buckhead 0290f672 and 4fb86057 to preserve platforms, the concourse and median openings. Lindbergh d7741291 and 30c315dd would duplicate the hall or fill the cut. The small e805d949 and cbb37a6b remain clear of track. Armour belongs to the yard build.

## Reproduction

This is opt-in strip pipeline work. Regenerate the strip from the pinned 18 November 2026 archive, audit the paired release and run the staged tests in `pipeline/scripts/test_tile_strip.py` with `STRIP_WORLD`, `I285_STRIP` and `TILE_INDEX`. Repack the candidate against the application proofs and rebuild with the new pin. Normal builds keep the strip off.

## Lindbergh north cover

[Georgia Statewide B2 2018](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) class 2 returns show a street on either side of the cut and a level crossing above the closed bores. These medians use 6 m across by 10 m along the tracks. Offsets are relative to the plaza centre, positive east and south. A dash means no ground sample.

| Along | 24 m west | 12 m west | 6 m west | Centre | 6 m east | 12 m east | 24 m east |
|---|---:|---:|---:|---:|---:|---:|---:|
| −150 m | 265.9 | 266.1 | 266.2 | 266.2 | 266.3 | 266.3 | 266.5 |
| −140 m | 266.0 | 266.1 | 266.3 | 266.3 | 266.3 | 266.3 | 266.6 |
| −130 m | 266.0 | 266.3 | 259.7 | 259.8 | — | 266.2 | 266.3 |
| −120 m | 265.6 | — | 259.7 | 259.7 | — | 265.8 | 266.3 |

The old excavation continued roughly 110 m beyond the back wall. The new excavation ends one sample behind it. The rest stays reserved as covered ground. The two mouths remain 30 m apart along z. The cover continues the station street 6.4 m above the bed with vertical returns. Both soffits keep 4.7 m clearance.

The apparent paint smudge south of the platforms survived switching off the sun shadow. Resetting the surface normals removed it. The terrain was lowered at runtime but still shaded like the former step from 259.7 to 264 m. Lowered vertices at the station now use the rail grade for their normals. This leaves surrounding street slopes alone.

At the west lip the old steep triangle produced a detached ink line. The retaining apron now reaches the mouth. The cover and apron share vertices at each change of grade so the ink pass cannot see through a seam. The bed colour runs under the apron and stops beneath the road deck, preventing surface path paint from crossing the exposed floor.

## Matched views

[Lenox by day](../log/resurgens/lenox-high-day.webp) and [at night](../log/resurgens/lenox-high-night.webp) use `cam=3300,-10315,45,58,650`. [GA 400 by day](../log/resurgens/ga400-high-day.webp) and [at night](../log/resurgens/ga400-high-night.webp) use `cam=3300,-10315,133,54,740`. The [annex](../log/resurgens/entrance-high-day.webp) and [portal](../log/resurgens/portal-high-day.webp) show the footprint limits. The [north mouth](../log/resurgens/west-115-high-day.webp), [approach](../log/resurgens/west-95-high-day.webp) and bed at [80](../log/resurgens/west80-high-day.webp), [115](../log/resurgens/west115-high-day.webp) and [140 m](../log/resurgens/west140-high-day.webp) repeat the bank inspection. The [gallery](../log/resurgens/) has Low and High pairs for 14:04 and 21:11 EST on 8 January 2027.

## One combined strip bake

Based on Armour 8004d34cb, before the distant masses cut. Pair strip `d19c259c3898f80af04e052d2ff657178346d7706d5672632c6d71f160f218bf` with look `ac1b43dda6cf4da371a467c57ff94c0d56f26a298a535b5ea89e04f4e3b8c670`. The sharp and coarse checks for 0/40/30 must move together. Both levels cleared all 516 North Line and 522 Armour bed faces. The smallest measured gaps were 130 and 110 mm respectively.

The 0/42/27 skyline adds 58 triangles. Detail adds 78 at either tier. The combined increase for two resident copies is 9,448 bytes Low or 9,440 High. Allow another 31,500 or 31,460 bytes respectively at five times the base64 transfer size for staging. The fallback adds 10 triangles and 720 resident bytes. The hood uses the existing rail allocation. No extra draws, textures, programs or tree changes.

Eight untimed Studio join rows admitted S1 beside S2 on both returns at both tiers. Independent peaks were 100,074,416 bytes and 1,477,901 triangles Low, 194,685,104 bytes and 2,421,819 triangles High. Both reached 220 draws. High reached 98 programs. Low sampled up to 765.5 MiB of raw JS heap and 340.5 MiB after collection. These are camera-test samples, including temporary allocations. The raw peak exceeds 400 MiB. This run gives no production heap or phone clearance. Leave the strip off.
