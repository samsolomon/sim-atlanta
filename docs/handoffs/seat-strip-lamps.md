# GA 400 bank lamps stand on their banks · 31 December 2026 · Refs #1309

Branch `samsolomon/seat-strip-lamps`, from `main`. Strip only.

**Seen on what ships.** On the R88 pack (road pin `c6285d53`, road overlay on), 24 street lamps stand on the
terrain under the corridor road's embankment, 2.5 to 11.7 m below its surface: cut to stubs or hidden.

**Fix.** Their surface height is a fourth value in `street-spots.json`, written by `strip_street_spots.py`, and
`street-lamps.ts` stands the post there. All 24 heights land on the R88 embankment (checked to 1 cm). No strip
rebuild is needed: an app build carries it. Same posts and draws on both tiers.

[R88 as shipped and with the fix](../log/seat-strip-lamps/r88-before-after.webp), same R88 overlay input and data,
`cam=2440,-10125,0,55,220` and `cam=2000,-11010,90,60,220`.

**The strip bake reads it too.** `strip_pools.py` draws the ground pools from the same list, so it and the
four-value records go into a bake together (an older `strip_pools.py` stops on them). Pool places are unchanged.

Checked: `test_strip_street_spots`, `test_strip_junctions`, `street-lamps.test.ts`, `tsc`; the list regenerates
byte-identical from the pinned inputs. Two Codex review rounds: a P1 (the pool reader) and a P3 (a deck lamp's
kerb height) are fixed; the P3 fix is tested, not re-reviewed. The still was made at `7524c73bd`, and nothing the
app draws has changed since. Night stills wait for the combined build. #1442 stays held. Signal heads still stand on the terrain.
