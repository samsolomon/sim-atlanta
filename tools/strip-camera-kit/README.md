# Strip camera A16 gate for #1259 and #1255

Run on one unlocked A16 in foreground Chrome. Allow 45–65 minutes plus setup for 30 fresh loads. Keep the phone idle, portrait, CSS 384 × 692 at DPR 2.8125. No other phone jobs or page interaction during a row. This local camera-test build uses tiles=candidate and simulated fixes. Never deploy it. Production clamps at the board edge.

## Verify and run

Use Node 24 in the frozen folder. Set EXPECTED to the SHA256SUMS digest received separately and check BUILD.json against the approved commit. Confirm one intended device and free ports before mapping. Save all results outside this directory. Run each row separately, serially. Each starts and stops its own loopback server, creates one tab per load, activates it, disables cache, bypasses service workers and closes and checks its owned target even on errors.

    KIT=tools/strip-camera-kit
    node "$KIT/verify.mjs" "${EXPECTED:?set the independent digest}"
    cat BUILD.json
    node --test "$KIT/gate.test.mjs"
    adb devices
    adb forward --list
    adb reverse --list
    adb forward --no-rebind tcp:9222 localabstract:chrome_devtools_remote
    adb reverse --no-rebind tcp:5589 tcp:5589
    OUT="$HOME/strip-results-$(date +%s)"
    mkdir "$OUT"

    timeout 3000 node "$KIT/run.mjs" 9222 join "$OUT/join"
    timeout 3000 node "$KIT/run.mjs" 9222 south "$OUT/south"
    timeout 1080 node "$KIT/run.mjs" 9222 north "$OUT/north"
    timeout 1080 node "$KIT/run.mjs" 9222 pinch "$OUT/pinch"
    timeout 1080 node "$KIT/run.mjs" 9222 orbit "$OUT/orbit"
    timeout 1080 node "$KIT/run.mjs" 9222 cold "$OUT/cold"

Remove only mappings created here, including after failure. If the outer watchdog fires, close any surviving test tab for 127.0.0.1 port 5589 and check Chrome before proceeding. Keep incomplete directories. Rerun invalid rows into new ones.

    adb reverse --remove tcp:5589
    adb forward --remove tcp:9222

A load has a 300 s deadline plus cleanup. Navigation readiness gets 120 s, selection 90 s, return observation 65 s, individual CDP calls at most 30 s. Exit 0 requires all loads to pass, 2 records measured misses (including observation timeouts on an instrumented page) and finishes the row, other nonzero exits mean an invalid or incomplete run. Retain the individual JSON files including failures, raw frame times and summary.json. Never substitute a retry for a measured miss.

## Pass rules

Low day, Atlanta 2026-11-20 13:20 at speed zero. Each movement row starts with one projected coverage load. Remaining loads measure frame gaps without projection. Each named phase spans the action through settle. Setup camera cuts between exercises are excluded. Require trusted canvas touch input, actual movement, expected residency and no stale pending target. No hidden frames, strip errors or admission over 98 MiB, 1.5 million triangles or 220 draws. Program and texture counts are diagnostic. This gate does not replace production performance checks.

* **Join, 1 + 8.** Drag at x 1000 from z −6400 to −6850 and back. Evict R16 and remount. Coverage also verifies north at z −6450, bearing 0, tilt 53. Only far 0/39/31 at 540, 800 and 1600 m, plus far 0/39/30 at 2200 m.
* **South, 1 + 8.** Follow fixes from −7500 to −6000 at 25 m/s and take over by touch.
* **North, 1 + 2.** Follow −6400 to −7900, take over and drag across an interior selection from (200, −9300).
* **Pinch, 1 + 2.** Drag across the edge, then use two fingers at (1000, −6850) and (200, −9300). Cross 2250 m, hold between 2150 and 2250 m for 20 s without a switch, then cross 2150 m. Require 36 overview leaves and a smaller sharp selection on return. Coverage also holds a strip fetch and reverses before publication at both locations.
* **Orbit, 1 + 2.** Drag across the edge and rotate 360° in 12 s at each fixed target, join and interior. Require changed projection, refreshed selection with no center moves, and a direct return from Buckhead to (1000, −6400) with R16 remounted.
* **Cold, 3 functional.** Direct URL to (1000, −6400), then two fresh east starts at (2650, −6100) with S1 mounted before dispatch. Inject one 503 in the last load and require two fetches at least 900 ms apart. If the retry starts early, hold it until dispatch for at most 4 s. A successful response must arrive between dispatch and landing. Require continuous S1 backing during the jump. Record direct navigation separately.

Projected bare share ≤5% moving and zero settled. Each projected leaf must have one backing, with no visible standby lost before replacement or exit. Zero unrounded gaps over 250 ms on cost loads. Require R16 area and ticket at the actual target within 1 m and within 10 s of observed drag stop, final south fix or direct dispatch for east and Orbit. An already mounted row counts immediately at the stop. Review every miss separately.

## Assembly and Studio smoke

From a clean checkout with installed dependencies, matching baked web/public/data, a fresh production pnpm build and I285_TILES and I285_STRIP pointing at the old-board and move/release packet roots, run under the Studio performance lock. Use a new external destination for each freeze. BUILD.json pins the web source tree, bake fingerprints, data inventory, manifest hashes and full commit. SHA256SUMS covers every other file. Keep its digest independently.

    timeout 300 node tools/strip-camera-kit/freeze.mjs "$REPORTS"
    FROZEN="$REPORTS/strip-camera-$(git rev-parse HEAD)"
    timeout 720 node tools/strip-camera-kit/run.mjs studio join "$OUT/studio-join" "$FROZEN/serve"

Substitute each row name with a new output directory. Studio runs one coverage and one cost load per movement row and all cold cases on private headless Chrome. Its timing cannot clear the A16 gate.
