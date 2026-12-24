# Measured City cuts

Frozen November daylight, 1440 × 900. The camera starts over Cherokee, backs out to 3 km, then targets the centre of the board at 10 km. These are rendered orbit distances. No forced uploads or shadow redraw. Every run opens a fresh Chrome process. The capture counts draw submissions, including empty calls, using City’s renderBufferDirect hook.

Tier | View | Arm | Triangles | Calls | Programs | Omitted cell triangles | Selection MiB | Time to first City colour (ms)
---|---|---|---:|---:|---:|---:|---:|---:
low | cherokee | Current | 936599 | 76 | 81 | — | — | —
low | cherokee | 1 Worker | 923745 | 77 | 81 | 30386 | 67.5 | 1272
low | cherokee | 2 Workers | 923745 | 77 | 81 | 30386 | 67.5 | 1218
low | 3km | Current | 733869 | 137 | 81 | — | — | —
low | 3km | 1 Worker | 730360 | 139 | 81 | 30687 | 72.0 | 1272
low | 3km | 2 Workers | 730360 | 139 | 81 | 30687 | 72.0 | 1218
low | 10km | Current | 1868128 | 321 | 81 | — | — | —
low | 10km | 1 Worker | 1845661 | 321 | 81 | 46601 | 72.0 | 1272
low | 10km | 2 Workers | 1845661 | 321 | 81 | 46601 | 72.0 | 1218
high | cherokee | Current | 1670653 | 111 | 96 | — | — | —
high | cherokee | 1 Worker | 1657799 | 112 | 96 | 30386 | 80.4 | 1160
high | cherokee | 2 Workers | 1657799 | 112 | 96 | 30386 | 80.4 | 1206
high | 3km | Current | 2212534 | 179 | 96 | — | — | —
high | 3km | 1 Worker | 2209025 | 181 | 96 | 30687 | 84.9 | 1160
high | 3km | 2 Workers | 2209025 | 181 | 96 | 30687 | 84.9 | 1206
high | 10km | Current | 5432858 | 378 | 96 | — | — | —
high | 10km | 1 Worker | 5410391 | 378 | 96 | 46601 | 84.9 | 1160
high | 10km | 2 Workers | 5410391 | 378 | 96 | 46601 | 84.9 | 1206

## Pass and category counts

Each triple is control, one Worker, two Workers. Values count triangles. A star marks a deviation over 20% in either direction. A dash indicates no control for a comparison.

Tier | View | Group | Triangles
---|---|---|---:
low | cherokee | Pass main | 936595 / 923741 / 923741
low | cherokee | Pass post | 4 / 4 / 4
low | cherokee | Category buildings | 178368 / 178368 / 178368
low | cherokee | Category landscape | 8887 / 8887 / 8887
low | cherokee | Category placeholder | 32763 / 32763 / 32763
low | cherokee | Category post | 4 / 4 / 4
low | cherokee | Category terrain | 359555 / 359555 / 359555
low | cherokee | Category transport | 110636 / 110636 / 110636
low | cherokee | Category trees | 214042 / 214042 / 214042
low | cherokee | Category untagged | 30280 / 17426 / 17426 *
low | cherokee | Category vehicles | 2064 / 2064 / 2064
low | 3km | Pass main | 733865 / 730356 / 730356
low | 3km | Pass post | 4 / 4 / 4
low | 3km | Category buildings | 254893 / 254893 / 254893
low | 3km | Category landscape | 9373 / 9373 / 9373
low | 3km | Category placeholder | 19155 / 19155 / 19155
low | 3km | Category post | 4 / 4 / 4
low | 3km | Category terrain | 70172 / 70172 / 70172
low | 3km | Category transport | 142836 / 142836 / 142836
low | 3km | Category trees | 163524 / 163524 / 163524
low | 3km | Category untagged | 55036 / 51527 / 51527
low | 3km | Category vehicles | 18876 / 18876 / 18876
low | 10km | Pass main | 1868125 / 1845658 / 1845658
low | 10km | Pass post | 3 / 3 / 3
low | 10km | Category buildings | 819930 / 819930 / 819930
low | 10km | Category landscape | 59994 / 59994 / 59994
low | 10km | Category placeholder | 103916 / 103916 / 103916
low | 10km | Category post | 3 / 3 / 3
low | 10km | Category terrain | 155602 / 155602 / 155602
low | 10km | Category transport | 225125 / 225125 / 225125
low | 10km | Category trees | 410800 / 410800 / 410800
low | 10km | Category untagged | 44798 / 22331 / 22331 *
low | 10km | Category vehicles | 47960 / 47960 / 47960
high | cherokee | Pass main | 1670643 / 1657789 / 1657789
high | cherokee | Pass post | 10 / 10 / 10
high | cherokee | Category buildings | 248543 / 248543 / 248543
high | cherokee | Category landscape | 84592 / 84592 / 84592
high | cherokee | Category placeholder | 32763 / 32763 / 32763
high | cherokee | Category post | 10 / 10 / 10
high | cherokee | Category terrain | 543312 / 543312 / 543312
high | cherokee | Category transport | 281109 / 281109 / 281109
high | cherokee | Category trees | 447980 / 447980 / 447980
high | cherokee | Category untagged | 30280 / 17426 / 17426 *
high | cherokee | Category vehicles | 2064 / 2064 / 2064
high | 3km | Pass main | 2212524 / 2209015 / 2209015
high | 3km | Pass post | 10 / 10 / 10
high | 3km | Category buildings | 412889 / 412889 / 412889
high | 3km | Category landscape | 90758 / 90758 / 90758
high | 3km | Category placeholder | 19155 / 19155 / 19155
high | 3km | Category post | 10 / 10 / 10
high | 3km | Category terrain | 750618 / 750618 / 750618
high | 3km | Category transport | 240888 / 240888 / 240888
high | 3km | Category trees | 602212 / 602212 / 602212
high | 3km | Category untagged | 55596 / 52087 / 52087
high | 3km | Category vehicles | 40408 / 40408 / 40408
high | 10km | Pass main | 5432849 / 5410382 / 5410382
high | 10km | Pass post | 9 / 9 / 9
high | 10km | Category buildings | 968858 / 968858 / 968858
high | 10km | Category landscape | 460105 / 460105 / 460105
high | 10km | Category placeholder | 103916 / 103916 / 103916
high | 10km | Category post | 9 / 9 / 9
high | 10km | Category terrain | 1653376 / 1653376 / 1653376
high | 10km | Category transport | 285576 / 285576 / 285576
high | 10km | Category trees | 1830256 / 1830256 / 1830256
high | 10km | Category untagged | 44798 / 22331 / 22331 *
high | 10km | Category vehicles | 85964 / 85964 / 85964
