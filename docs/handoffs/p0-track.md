# North Line over the Buckhead join · 27 December 2026

Refs #1309. The candidate needs `__CITY_STRIP__` and the paired strip data. Normal builds leave the extension off. Run `pnpm data:bake` after changing source or staged inputs, then rebuild the candidate. No feed change, server change or deployment.

[![Six cars crossing the seam, High in daylight](../log/p0-track/high-day-west.jpg)](../log/p0-track/high-day-west.jpg)

Each pair shows the previous strip on the left and the through line on the right. The west view looks across all six cars. The north view looks along the two running tracks at Armour Drive.

| View | Low day | Low night | High day | High night |
|---|---|---|---|---|
| West, 1428, −6505, −90°, 70°, 230 m | [Day](../log/p0-track/low-day-west.jpg) | [Night](../log/p0-track/low-night-west.jpg) | [Day](../log/p0-track/high-day-west.jpg) | [Night](../log/p0-track/high-night-west.jpg) |
| North, 1428, −6525, 0°, 53°, 400 m | [Day](../log/p0-track/low-day-join.jpg) | [Night](../log/p0-track/low-night-join.jpg) | [Day](../log/p0-track/high-day-join.jpg) | [Night](../log/p0-track/high-night-join.jpg) |

Use 1440 × 900, clear weather, speed 0.001 and 8 January 2027 at 14:02:22 or 21:09:22 EST. The cameras match. Background loading can differ between captures.

## What owns the track

The North Line keeps the same timetable, path and per-car poses when R16 leaves. The one indexed mesh draws 3,240 triangles north of z −6500. With R16 absent it also draws the 600 m approach, bringing the total to 5,460. Both directions share the measured R16 port heights. The northern section uses the 24 December OpenStreetMap axes and USGS 3DEP B2 heights, with interpolated grades under cover. It ends at z −8040 inside the mapped tunnels. Four switch legs join the NX pocket. No scheduled yard moves or new boarding assignments. The two surveyed leaves reject replacement terrain until the crossing is checked again. Their coarse and sharp surfaces share a cut at −7300. Four interior R16 backing vertices are limited under the tracks.

[Armour Drive](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/209764/139263), [north approach](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/17/52440/34816), [older oblique, p. 52](https://www.tpl.org/wp-content/uploads/2022/11/The_Beltline_Emerald_Necklace.pdf#page=52), [east span](https://www.openstreetmap.org/way/144485853) and [west span](https://www.openstreetmap.org/way/319512617) inform the separate bridge ends. The 1.5 m slab, 6 m wing taper, concrete finish and creek piers are estimates. Model clearance over the painted 9 m road is about 6.1 m at centre and 5.6–5.7 m across the deck widths. Daylight sources show vegetation around the approaches. Night lighting was unverified. The renders use existing City illumination and train lights.

## What fits

The ledger adds 792 KiB, 95,240 triangles and eight draws. That includes 6,144 for track, 104 for lights, three full six-car sets at 14,024 each, 17 distant at 1,664 each, 32 box sets at 144 each and a full ghost. The 53rd set triggers a warning and another block, which can exceed that physical envelope. No train is discarded. The selected or followed set takes priority. Other full sets retain their slot to 6.5 CSS pixels of car width and regain it at 8. Full gear uses a single draw with independent pivot and axle poses. Keeping axles separate required 221 draws and stranded the camera. Each distant car now draws 230 triangles with both coupling ends and a free cab nose.

The free Low S1 peak comes from 367 days × three canopy modes × two far styles at validation, before tree transfer. After [phasing the winter veil](winter-point.md), the independent maxima are 331,095 triangles, 29 draws and 14,467,502 bytes. Only triangles change in the ticket. Missing or stale proof, legacy ground or active or mounted R16 keeps the 470,000 Low allowance. The recomputation test checks drift. Actual validation still enlarges or rejects a ticket before publication.

| Low construction overlap | Spring triangles | December triangles | Max bytes | Max draws |
|---|---:|---:|---:|---:|
| S1 with S2 held | 1,478,068 | 1,435,804 | 85,976,860 | 199 |
| R16 from the strip | 1,468,507 | 1,446,126 | 102,740,592 | 220 |

The two overlaps are separate. R16 had only 19,856 bytes and no draws left. The spring R16 validation increased its triangle reservation to 822,381. The matched sequence including the mounted and unloaded views peaked at 83 Low and 98 High programs. Both control and candidate reached 85 Low and 103 High textures. No new texture asset or raised ceiling.

## Remaining work

The neighbouring freight and yard rails still end at the join. The grey Armour reservation awaits placement. Recheck ridge ink with the adjacent tracks in place. The station, full rider sweep and device qualification are later gates.

## Studio checks and time

The Low camera went from (2000, −6900) to (2000, −5300), held S2 for 20 frames, then reversed at 10 m per frame. Four alternating pairs per season gave first sharp S1 on frames 38, 34, 37, 44 in spring versus 104, 105, 104, 97 previously. One load showed three coarse frames over S1, down from 56–64. December gave 38, 38, 37, 37 versus 34, 39, 37, 34, within the repeat spread, with no coarse frames over S1. All eight requests admitted on frame 2 with S2 still present.

The bake, strict release suite and production build passed. Use separate browser ports for the snow, Christmas and holiday tests on a shared machine. The camera build reused the pinned tile pair. These untimed Studio samples do not qualify the phone or heap. Approximately 1.3 builder-hours including the shared kit and proof, excluding lock waits, against 10 / 15 / 23 hours through first crossing, 15 / 25 / 40 for proof and fleet work and 0.5 / 1 / 2 for the bridge ends.


## First review · 27 December

| Camera | Low day | Low night | High day | High night |
|---|---|---|---|---|
| Creek, 1700, −6865, −90°, 70°, 250 m | [Day](../log/p0-track/low-day-creek.webp) | [Night](../log/p0-track/low-night-creek.webp) | [Day](../log/p0-track/high-day-creek.webp) | [Night](../log/p0-track/high-night-creek.webp) |
| NX, 1930, −7300, 0°, 50°, 500 m | [Day](../log/p0-track/low-day-nx.webp) | [Night](../log/p0-track/low-night-nx.webp) | [Day](../log/p0-track/high-day-nx.webp) | [Night](../log/p0-track/high-night-nx.webp) |
| Tunnel end, 2125, −8030, 0°, 60°, 200 m | [Day](../log/p0-track/low-day-end.webp) | [Night](../log/p0-track/low-night-end.webp) | [Day](../log/p0-track/high-day-end.webp) | [Night](../log/p0-track/high-night-end.webp) |

At full size the creek view exposed uncapped ends on the first pass. Each mapped span now has closed end faces and estimated 6 m returns, adding 126 triangles inside the original allowance. The four pier pairs reach the deck. Trees partly obscure the middle piers. The NX branches converge without a visible gap at the ground seam. The tunnel view shows a road and continuous ground above the buried ends. I saw no floating rail or obvious overlapping surfaces in the twelve stills. Still images cannot rule out flicker in motion.

The staged timetable includes 14 northbound trips on 155225 and 15 southbound on 155238. Both Lindbergh shapes share only the northern portal with the through line. Their stops keep the six car centres on the inferred running track through R16 changes. The stop and shape end differ by about 180 m southbound. No published southern short turn was present, so the test also truncates a through shape at Lindbergh. This assigns no platform or yard movement.

Both Vite studies opened and each rendered a 218-triangle test car with the CQ400 shader. The road page can bypass the Vite client, so the shader also guards a missing switch. The S1 bake warns on count drift and writes the measured value. The candidate rejects a mismatched value and uses 470,000. The strict CI recomputation now expects exactly 331,095 after the winter update. The bake, 144 focused tests, type check and switch-off Vite build passed. The seasonal table above predates this review round. About 0.09 builder-hour for this round.
