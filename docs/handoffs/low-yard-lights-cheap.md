# Low yard lights A16 candidate

The Studio coordinator owns the next device gate for #1132. The pinned MAIN revision is `e1c4c4474603f69eb0c94c2181842f29cf6e43a3`. The Studio release directory holds the matched production archives, checksums and `dist-1132-README.md` with the five device URLs. Both trees use the R63 data and regenerate their downtown transport bakes.

## Restored-light diagnostic

An isolated copy of MAIN reinstated the R60 Low yard and fir geometry. The pixel pass took tagged triangles from the main draw, applied each draw's camera transform, clipped to the 384 × 692 viewport and counted pixel centers before scene depth. Repeat hits are total samples minus unique covered pixels. Depth can remove samples and GPU fragment quads can execute helper lanes. These counts measure geometry coverage, and leave hardware frame time to the A16.

| View | Yard glow samples | Fir glow samples | Solid yard samples | Unique added pixels | Repeat hits |
| --- | ---: | ---: | ---: | ---: | ---: |
| Default | 0 | 0 | 0 | 0 | 0 |
| Midtown | 0 | 0 | 0 | 0 | 0 |
| Board | 0 | 0 | 0 | 0 | 0 |
| Garden | 0 | 0 | 0 | 0 | 0 |
| Dense night | 694 | 0 | 988 | 719 | 963 |

The Midtown batch still submits 1,696 yard and fir triangles. The garden batch submits 12,826. All clip out at these cameras. At the dense night camera roughly 57% of the 1,682 added sample hits repeat an already covered pixel. Low uses an opaque double-sided facade material, and style −6 skips the procedural facade branch. The diagnostic points to stacked yard geometry in the dense view and leaves the earlier daylight FPS delta unexplained.

## Candidate

Low renders one compact yard figure and lights one nearby fir where the existing placement rules allow. Flat figures lose the stacked volume faces, and fir lights use at most 12 single-triangle bulbs. Houses pay for every added triangle by thinning the repeated roof lights on that house. The obstacle and fir lookup lives only as long as a Low near-tile build. High retains its full decorations.

The same pixel pass on the candidate still measures zero yard samples at each daylight device camera. At dense night it counts 6 yard glow samples and 293 solid yard samples, over 295 unique pixels with 4 repeat hits. The candidate cuts pre-depth yard and fir hits by 82% and repeat hits from 963 to 4 in that view. The two builds submit fir triangles outside this night crop.

## Matched production counts

Stable main-plus-post frames, excluding shadow refreshes. Heap is JS heap after a DevTools garbage collection, in MiB. Low uses 384 × 692 and High uses 960 × 720 with `nopass=grade`. Both builds adopted their own transport bakes. Of 110 staged data assets, 108 match byte for byte and the two transport bakes have matching data payloads with revision-specific fingerprints.

| View | Triangles MAIN → CANDIDATE | Draws | Programs | Heap MAIN → CANDIDATE |
| --- | ---: | ---: | ---: | ---: |
| Low default | 1,444,513 → 1,444,513 | 129 | 81 | 284 → 284 |
| Low Midtown | 1,526,917 → 1,526,685 | 77 | 82 | 296 → 295 |
| Low board | 1,569,581 → 1,569,581 | 348 | 80 | 285 → 285 |
| Low garden | 1,599,117 → 1,597,555 | 66 | 82 | 328 → 328 |
| Low dense night | 1,869,951 → 1,866,960 | 76 | 82 | 297 → 297 |
| Low dense day | 1,869,951 → 1,866,960 | 76 | 82 | 297 → 297 |
| High dense night | 3,603,048 → 3,603,048 | 105 | 96 | 374 → 374 |
| High dense day | 3,603,035 → 3,603,035 | 92 | 96 | 374 → 374 |

The candidate measured 1,526,685 median triangles in `low-christmas-midtown`, leaving 1,315 under the existing ceiling. The Studio coordinator owns the A16 ABBA and merge go.

The dense High capture at `cam=700,-4800,0,52,150` matched across all 691,200 RGB pixels at both 14:00 and 22:00. The capture held the clock and seeded the ambient-occlusion noise in Chrome, with `nopass=grade` to disable animated grain. The Low [night](../log/low-yard-lights-cheap/night.jpg) and [day](../log/low-yard-lights-cheap/day.jpg) pairs use the same camera with the normal post passes.

| Locked route | Geometry peak (MiB) | Post-GC heap (MiB) | Heap peak (MiB) |
| --- | ---: | ---: | ---: |
| Low seams | 197.8 / 210 | 322 / 370 | 346 / 400 |
| Low east walk, April | 179.3 / 190 | 329 / 345 | 359 / 380 |
| Low east walk, July | 179.6 / 190 | 330 / 345 | 362 / 400 |
| High east walk, one run | 282.5 / 300 | 424 / 460 | 440 / 460 |

The pairs are measured value / ceiling. Cross-review identified a plausible A16 loading cost from the index rebuild at the start of each near tile. The Low seams check reached its residency targets and bounds on Studio. It recorded no long task during the sample, and the A16 gate still needs to validate device loading.
