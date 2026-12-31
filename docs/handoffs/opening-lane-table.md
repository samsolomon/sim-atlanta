# Opening road lanes · 30 December 2026 · Refs #1309

Traffic owns the lane export on `samsolomon/opening-lane-table`, stacked on the road core (#1494). This is setup only. Keep the first road pack and any later ramp changes separate. No traffic switch, new geometry, strip pin or visitor build changes here.

## Rehearsal

On `d4fbf1131` the GA 400 study with bake 2 ground reproduced the owner's combined kit export (SHA-256 starting `e2a6dec51043`). Three study checks passed. The separate supports case was skipped. Compared with `949490fee`, 37 of 349 inferred lanes changed and none were added or removed. All 349 lane objects matched the road core baseline. The four High through paths and ground approach cuts were unchanged.

The raw plain export put all four corners of each post at one height. Running it alone would undo the road owner's fit at 112 bottom vertices. Seat the 14 posts against the actual overlay after rebuilding and audit the packed result. Repeat on bake 3 ground. The distant terrain can still differ from the near surface. This check does not clear a distant view for release.

On #1494 at `7c9445ec7`, the owner's mainline and I-85 hashes began `1b8a10b6` and `251746f5`. The current overlay and the original comparison table reproduced the lane table (`03cc9a0f`), paths (`3be8ece9`) and plain packet (`1ee1b0c3`, 472 triangles, 23,024 compressed bytes) byte for byte. The comparison against `949490fee` changed only the table's `since` record. A scratch write and read-only repeat passed, as did 22 lane, foot and plain tests and seven strip road tests. A deliberately wrong I-85 digest stopped the write.

## Freeze procedure

Use the integrated road tree, installed web dependencies and the pipeline Python environment. Register an untimed Studio job outside the release window. Obtain the matching combined kit export, both approved SHA-256 digests, world and drawn overlay from the road owner. A fresh kit comes from the mainline study's `GA400_OUT` prefix with `-lanes.json` appended. Use the study geometry export, not the supports run.

Keep the comparison table outside the output tree. To reproduce #1494's existing `since` record use the table at `1c795b561` (SHA-256 starting `4aea48beb7`). For the opening comparison use `949490fee`.

```sh
git show 949490fee:pipeline/prototypes/ga400/lane-table.json > "$BEFORE"
python3 pipeline/scripts/rebuild_road_lanes.py --kit "$KIT_LANES" --before "$BEFORE" \
  --world "$WORLD" --overlay "$OVERLAY" --mainline "$MAINLINE_SHA" --i85 "$I85_SHA" --check
```

The default compares three files. Review any changed lane IDs, archive the old table and repeat with `--write` in place of `--check` to install the table, freeway paths and plain packet. Run the check again. Changing the comparison table changes the recorded history even if geometry is identical.

The command stages all three outputs before copying them back. A pack mismatch, failed through path, changed ground approach cut, invalid foot or failing lane test stops installation. The existing lane snapshot test pins the reviewed geometry. If the ramp work changes it, review the connections and update the snapshot separately. Do not loosen the limits. Send the validated packet to the road owner for strip assembly.

## Lenox west follow-up · 31 December 2026

Traffic verified the signed kit on `ae73249d7` with the first drawn overlay. The 349 lanes, four through paths and ground cuts matched. All 14 plain feet passed and the 472-triangle plain packet matched main byte for byte (`3999f6f28d09`). Roads can use it independently.

On `samsolomon/traffic-lenox-continuity`, use `ae73249d7` for BEFORE. Read the packed #1508 replacement after removing its old throat. The two southbound lanes of 29347048 feed 678209709/1 and /2 within 16 cm. The two outer lanes open 24.4 and 24.5 m farther on. The table now has 351 inferred lanes, with two added and only the four ramp lanes changed. The path, cut and plain packet checks still match. All 35 lane, foot, plain, Lenox west and strip road tests passed with LENOX_OVERLAY set. The new continuity check fails on the old table because 29347048/0 is missing.

Keep this draft independent of the opening. The deck already draws on both tiers. No runtime, shader, traffic switch, geometry or bake changes. A later ramp fleet will need the inferred connections.
