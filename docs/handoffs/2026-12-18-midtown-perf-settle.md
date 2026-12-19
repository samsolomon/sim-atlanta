# Midtown Christmas performance sampler

Issue #1134. The sampler change is `c2f1bee3a` with follow-up `ad8b0af6b`, based on main at `94adaa6fa`. The coordinator owns integration and merge approval.

The shared sampler waits for nine matching readings on distinct rendered frames, polling every 250 ms. Each reading compares the renderer's GL geometry count and the sorted mounted area IDs. The existing prewarm, sliced-build and phase checks still apply. A still sample with a frozen clock also checks for changes while it measures. A load settle failure or numeric ceiling miss prints the load state and a subsequent frame's draw breakdown. Midtown's ceiling remains 1,528,000 triangles.

Area mounts queue shader prewarm, which uploads buffers in scratch passes. The near-house builder attaches a tile after its slices finish. Vertex indexing keeps the primitive sequence intact. The LOD change and the next shadow refresh can be a frame apart, and Low batches shadow refreshes behind a 250 ms gap. In one run with the old sampler, 540 uploaded geometries and 39 shadow updates still produced 1,527,145 triangles. The archived 1,532,755 reading has no draw breakdown, so the extra 5,610 triangles remain unattributed.

All 22 focused tests passed, including a same-size area swap, a late geometry change and a settle timeout. Claude Sonnet's first review caught the stationary `motion=fullboard` case. Round two returned MERGEABLE.

`pnpm build` passed and generated 253 share entries. In six fresh Chrome profiles under the Studio lock, the sample read 1,527,145 triangles, 77 draws and the same 12 areas every time. The GL geometry counts were 539, 538, 537, 537, 537 and 539, with each count stable through its sample. No shadow refresh landed inside any of the six samples. The [first capture](../log/midtown-perf-settle/midtown.jpg) shows the frozen Low view.

Restoring the R60 yard decorations on this base raised the measured triangle count by 1,696 to 1,528,841. The budget rejected the sample at the unchanged 1,528,000 ceiling and printed 77 counted draws and 537 GL geometries with triangles by category and pass. The original R60 build in #1133 measured 1,528,949.

The first `high-visit` check had all 13 areas throughout but uploaded one more GL geometry during its advancing-clock sample. The follow-up preserves the shared pre-sample gate and limits monitoring inside the sample to frozen still views. It leaves the Midtown rule used for the six readings intact.
