# Strip camera A16 handoff · 27 December 2026

The City coordinator owns integration and the A16. Refs #1259 and #1255. The camera fix landed in #1288 (1d15fd902). This follow-up on samsolomon/strip-camera-kit adds only study tooling. It excludes #1289. Production still clamps at the board edge.

Use the full kit commit recorded in BUILD.json and the matching strip-camera-<commit> folder in the shared reports directory. Check the manifest against the digest delivered separately. [Commands, load counts and acceptance criteria](../../tools/strip-camera-kit/README.md) cover 30 fresh loads. Save all measurements outside the freeze. The separate Orbit return has to remount R16 even when the apparent camera position is already correct.

Studio checks include the Node gate, selection and camera tests, release suite, production build and six private Chrome row smokes. See strip-camera-1259/phone in shared reports for the smoke files and the parent directory for logs. No shipped code changed in this follow-up. The production performance budget remains unchanged. Only an A16 run can settle the gate. A failed row stays in the report even if a later retry passes.

Studio found a coverage miss on the direct return after Orbit. In v2-orbit/0-coverage.json, plain parent 0/39/31 occupied 39.53% of the viewport for three samples spanning 40 ms before the far standby published. R16 mounted after 3.04 s. Both rotations stayed below 0.4% bare. Keep the 5% gate on the jump and separate its result from rotation and return latency when reporting.
