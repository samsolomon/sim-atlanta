# Buckhead roads on High · R91 proposal

1 January 2027 · Roads owner · Refs #1517 and #1565

**Decision requested** — approve integration work with the feature off. R90 stays unchanged. The camera study cannot enable visitor roads. R91 is the earliest estimate, subject to Sam approving the look, the checks below passing and the coordinator approving release. If any step slips, ship paint and defer the feature.

## Delivery

1. **Gate.** Move the camera transforms into typed strip code behind a default-off build flag. Require the strip, High quality and the matching marked road pack. Remove the study URL override from the visitor path. Off and Low keep the existing paint, deck colours, rail batch and height sampler. Verify zero new asset requests or road reservations on both paths.
2. **Pack.** Generate versioned, content-addressed packets per sharp leaf from the same source, terrain, paint and road overlay as the release. Include surfaces, markings, masks, cut faces, grades and bounds. Include both Lenox leaves as a single publication group. Bind references and cost metadata to the strip index and its release pin. Reject an enabled build with missing or mismatched assets or a missing lenox-v1 marker. Rebuild and verify the strip, app and release manifest together. Serve immutable files through the existing reader. Keep the previous complete pin for rollback.
3. **Load.** Reserve with `selection.replace` before fetching. Count transfer buffers, decode scratch, night readback, saved paint including lamp alpha, replacement terrain, CPU and GPU geometry, triangles and draws. Include the old resident copy during replacement. Validate hash, length, layout, indices and current publication identity. Publish the mesh, masks, cut and traffic heights together only when ready. Keep each pixel under one mask owner. Cancel stale loads and retain their charges until drained.
4. **Fallback.** Paint stays visible during loading and on refusal, missing packets or failed validation. On eviction or tier change, restore original pixels and terrain, reset traffic heights, invalidate lane caches and release the mesh and ticket before reusing the sheet. Never restore into a newer publication. Retry on a new eligible publication. Rebuild after context restore from the current pin.

## Evidence required before enabling

- Compare candidate off/on on the same pin. Repeat Phipps, station, Wright and the 1,190–1,210 m switch. Pan across leaf boundaries and replay Highland 2,240 → 2,260 → 2,160 → 2,140 → 150 m. Force denial, delayed completion, corrupt data and context loss. Require intact paint, no floating cars, missing approaches, stale masks, visible marking jump or growing reservations over repeated cycles.
- Run dusk and dawn while stationary and moving, including removal and re-entry during a light change. Check lamp pools, lines, shadows and underpass heights on day and night pairs. Use Low as the unchanged control.
- Replay West, the busiest High views and the phone rows. Hold High to 5.5 million triangles, 208 MiB and 220 draws, with at most 98 programs at West. Keep Low within its existing limits. The R89 Phipps study peaked locally at 1,173,220 reserved triangles, 127.94 MiB, 160 draws and 95 programs. West previously reached 218 draws and 98 programs without this detail. Neither sample proves release capacity.
- After plan approval, request a timing and phone slot behind R90 and long-gap work. Compare cold and warm High loads, transferred bytes, first drawn frame, Ready, first complete road detail, and frame-time p50, p95 and worst frame through pan, swap and twilight. Match device, viewport, route and clock. Report both runs and medians. No timing result exists yet.

**Architect review · 1 January.** Group the station pair and guard against late writes to recycled sheets. Keep the existing packet reader and reservation lifecycle.

**Product design review · 1 January.** Keep the map usable on paint throughout slow or denied loads. No new controls, prompts or service claims. Signal and queue data remain [separate work](https://github.com/samsolomon/sim-atlanta/issues/1517#issuecomment-8273616545).
