# Buckhead approach during a drag · 31 December 2026

Refs #1545. Track owner on `samsolomon/rail-approach-cache`, stacked on the southbound Follow change at `3382188f0`. The coordinator owns the candidate and phone. Rebuild the app. No terrain, paint, feed, pin or worker change.

## What took the time

Low fits ballast edges to the drawn ground at 25 cm intervals. At Buckhead, changing just the 100 m freight cell repeated 83,656 ground samples across two draws of the same approach. An off-leaf sample scanned up to 3,528 coarse faces. The local freight overlay itself samples its fitted profile. A cold link also does the first fit after publication. This explains a synchronous stall in Node. Phone attribution and the remaining startup cost need the coordinator's profile.

The moving index keeps intersecting triangle bounds in packet order, including vertical skirts. A dense patch falls back to the full list. Shared edges still prefer sharp ground. Surface streets, the cross-board join, freeway traffic and High freight support placement use this sampler too.

One recording holds the packed approach for this way, terrain revision and four section flags. Changes to the freight cell overwrite only its tail. Refusal leaves the far geometry active. R16, reclamation and disposal release the recording. The atlas reserves 1,536 B Low or 3,072 B High for sampler windows including staging. Low West would retain 88,892 B of its former 90,428 B. The Buckhead recording added 678,912 B while near, including the freight height cache. The full near ticket including recording was 3,498,234 B at the first pose. No additional draws, triangles or programs.

## Node comparison

The probe used the shipping `c6285d53` mesh packets, Low, the two nearest sharp leaves and coarses in their own local origins. It held those leaves fixed during each 100 m move. Figures are elapsed milliseconds for approachDetail alone, under the Studio queue, excluding rendering, GPU upload and network. Single runs, with Buckhead first. No frame slicing.

| Pose | Before | After | Fixed recording | Freight | Allocation + copy |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2880, −9372 | 2258.5 | 46.5 | 41.06 | 4.32 | 0.54 |
| To −9472 and back, three moves | 1626–1738 | 2.2–2.6 | 0 | 1.75–1.94 | 0.32–0.56 |
| 2740, −10400 | 673.1 | 21.2 | 20.90 | 0 | 0.14 |
| 2800, −9825 | 800.9 | 19.6 | 18.05 | 1.26 | 0.21 |

The old first count and fill alone were 1191.59 and 1058.24 ms. Indexing alone brought the first total to 73.5 ms. The packet test compared 216,931 grid and 83,976 Low and High approach heights to an exhaustive scan with exact equality. The independent writer compared all four geometry buffers across 335 active Low cells at a fixed approach mask and grade. The City call-site test fails against `37bb7cbfc` and passes with the Follow fix. Check the same drags and fresh links on A16 for gaps over 250 ms and confirm West admission and release.
