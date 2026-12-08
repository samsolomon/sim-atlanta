
## A16 bc74b47ea (coordinator msg_703324ff321c, 2026-12-08; raw on the Air gate/spikebc7.{txt,jsonl})
- Matched cams: invalid for tiles (runs end ~49-56 s, before/at tile first colour 50.6-55.8 s; spike:start 39.5-42.9 s without early start).
- Pan x6: fps 56.4-68.4 (median ~59 vs ~68 on 647a), ready 9.4-10.6 s, spike:start 41.3-44.3 s, first colour 48.8-52.2 s (7.0-7.9 s after start), geo 128-143 MB, 35 calls.
- Worst gaps: ready->start 489-522 ms (old board area mounts); start->colour none >100 in 4 runs, 122 and 356 in two; after colour (tile streaming) 122-200 ms (go 150, stop 400).
- Running on df13c6460: pan early x6, pan late x2, cams x3, east walk x3 pairs, zoom early x2 (~75 min).

## A16 df13c6460 spikeearly (coordinator msg_3549c73a173d; raw gate/spikedf1.{txt,jsonl}); heap unreadable on A16
1. First colour: tile start at ready 9.4-10.9 s (one 24.3 s outlier); start->colour 7.3-9.5 s (pan/east/zoom), 12.4-14.8 s (park, 1 km cams). Nav->colour 17.9-20.6 s / 22.3-25.5 s vs 9.4 s first frame today. Strip 570-1130 ms.
2. STOP: east walk early tiles 26.7/22.2/24.1 fps (geo 68-71 MB, 13-31 calls) vs no tiles 85.3/86.4/85.8.
3. Pan early x6: fps 56.8-66.1 (late x2: 65.8/67.1). Worst after colour 289-433 (late 111-122); before colour 689-1289.
4. Park cam early tiles 74.4/75.1/73.6 vs 51.9/51.2/51.8 without (+44%). 1 km 57.8/55.9/56.5. After colour gaps park 300-400, 1 km 167-267.
5. Zoom early x2: fps 68.8/58.3, worst after colour 600/422, max calls 293.

## A16 ec0b28fa7 pan early x3 (gate/spikeec0.*)
fps 64.6/56.6/66.0; first colour 18.8/19.5/21.3 s (start 10.0-11.5, +8.7-9.9); strip 683-891 ms; upload p95 22-29, forced p95 17-20; build p95 ~1.6 s; worst after colour 455/378/344; NEW single 3.1-3.5 s gap before colour + a 1.4-1.6 s one (forced upload compiles at first upload).

## A16 df13c6460 east walk late x2 (gate/spikedf1b.*): no frame window (tiles never reached colour; timed motion waits for it).

## A16 f0176c987 route:spikeeast, 3 pairs (gate/spikef01.*)
early tiles 58.7/66.1/61.0 (mean 61.9) vs same build no tiles 84.9/85.2/85.5 (mean 85.2) = 73%. p50 frame 11.1 ms both; render p50 4.1-4.7 vs 4.7-4.8; update 2.3-2.5 vs 2.8-2.9; p95 33.2-33.4 vs 22.1-22.2. Tris p50 35-43k vs 998k. First colour 19.2-25.9 s; gaps before colour 3.0-3.4 s and 1.6 s; worst after colour 356/378/422.
