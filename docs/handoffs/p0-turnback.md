# Lindbergh turnback · 28 December 2026

Refs #1347. The dispatched builder owns the turnback branch from `5df68244c`. The lead owns review and publication.

The staged Red timetable has 14 southbound arrivals that match a northbound departure nine minutes later and one unmatched arrival at 21:07 EST. City matches directional terminal calls within one GTFS service day and a maximum of 15 minutes. Lindbergh needs at least two minutes to move between its berths. Each departure is used once. City carries the selection through the inferred movement and restores the published departure's card when its trip starts.

All six cars clear the running lines on the 293 m NX pocket while the active cab changes. The 21:07 arrival reverses on its berth track and enters the mapped bore in a 58-second estimated move. The position is inferred in both cases. Running trips keep their published IDs and times. The real-time rail source retains its own positions. A future terminal can reuse the timetable rule with different stops and bearings.

The price is one extra visible train in the gap, up to 14,024 triangles using three existing draws. The JavaScript allowance is 128 KiB. The train uses the existing geometry, draw, program and texture reservations. The branch reuses the staged station strip and has no baked data edits. Rebuild the City application from this source. The release transport bake will also need its normal refresh because its fingerprint includes application source.

The implementation is `a92c122e8`. TypeScript, 104 focused tests and both app builds passed. The switch-off scan found zero leaks. The strict Mac run passed 32 Rust, 3,560 web and 31 Worker tests, plus the Python checks. Six web tests skipped. A browser pick opened the inferred card, and Follow carried through both links in either scrub direction. The paired arrival clips show the station control losing the train after 21:47:00 while the turnback retains six cars. The cab change produced zero car-centre displacement at the measured samples.

[High night hold at 540 m](../log/p0-turnback/night-hold.webp). The shared report at `reports/p0-trains/turnback` has High and Low day and night stills at 540 m, with daytime lighting applied to the same evening timetable. The orbit targets are `1931,-7290,47,59,540` for the hold, `2030,-7590,40,62,540` for the return and `2041,-7700,58,64,540` for the departure and unmatched exit.

| Occupied stills | Peak charged bytes | Charged triangles | Charged draws | Renderer programs |
| --- | ---: | ---: | ---: | ---: |
| Low | 63,141,316 | 809,528 | 125 | 82 |
| High | 112,084,272 | 1,130,928 | 129 | 96 |

The reused data passed the Low R16 join at 102,519,308 B, 1,464,223 triangles and 220 draws. The next Low case reported `S1 admission on reverse`. With S2 mounted, the fallback S1 reservation requested 1,609,905 total triangles against a 1.5M limit. After S2 released, validation measured S1 at 13,510,036 B, 331,095 triangles and 29 draws, an exact match for the station control. The verified station control retained S2 and admitted the overlap at 1,471,000 triangles and 199 draws. The candidate and control traces are in `LOW-S1-REVERSE.md` in the shared report. The mask owner needs to refresh the proof manifests against the integrated source and rerun the combined joins.

The High daytime endpoint clips show a visible disappearance and reappearance at King Memorial at 14:10 and 14:14 EST on 9 January. Centennial Olympic Park shows the same at 14:14 and 14:18. These are observations for separate work. The clips and all 16 stills are indexed in `PROOF.md` in the shared report.

The refreshed proofs passed all eight join rows on the original station pair. Low admitted S1 with S2 still mounted in spring and December. The later review changes affect the card and view transitions. They have the focused regression and Mac browser checks below.

## Review round

The Map now carries the linked published departure and shows when it has no timetable position. The card resumes with that trip as soon as it starts. Shared train links use a published ID, which City can also resolve to the inferred turn. During a Graphics rebuild, Follow retains the last position as a loading destination and waits for the new renderer to supply the current pose.

The browser regression reproduced both findings on the prior candidate. On the corrected build, the Map card recovered after 21:56 and City share links used the published departure. Follow resumed after the Station row request was deliberately held past the Low reveal. The 74 focused tests, 60 Mac browser tests, type check, and strip-off scan passed. Run the strip-specific regression with `node web/tests/turnback-carry.mjs PATH_TO_CAMERA_TEST_BUILD`.

[Full turn with the card visible](../log/p0-turnback/high-day-full-turn.mp4). The High daytime clip compresses the nine-minute evening timetable interval. Both linked trips show the timetable tier, and the movement between them shows **Inferred**.

## Return from Map during the hold

During the gap, the Map card carries the published departure. On return, City uses the last known turnback position to load the track and restores the inferred card and Follow when its renderer supplies the current pose. The strip browser regression switched to Map and back at 21:50 EST on January 8. It reproduced the missing card on `16531ccb7` and verified the visible inferred card and active Follow on the corrected build. The shared report contains `return-before.log`, `return-after.log`, and `map-return-proof/map-return-follow.jpg`. A Graphics rebuild that takes more than 20 seconds remains outside the verified case.

The gap card now reads **Turning back at Lindbergh Center** in City, on Map, and when opening either view from a frozen share link. City still describes the position as estimated movement between timetable trips and marks it **Inferred**. The full-turn clip and the card stills in the shared report’s `title-proof` folder were re-shot. The 540 m stills and the arrival, cab reversal, departure and unmatched-exit comparison clips have no card in frame.

The Map card and the temporary Graphics loading card now use the same position estimate and **Inferred** chip as the drawn City card. The browser regression checks the title and chip together on Map, in frozen links, and while the Station request is held during a Graphics rebuild. The shared report’s `inferred-proof/shared-map-title.jpg` and `inferred-proof/graphics-loading.jpg` show the corrected states.
