# Graded branch trains · 30 December 2026

Refs #1309, row 10. Graded trains owner on `samsolomon/opening-graded-trains`, stacked on the track owner's #1492 at 5c24f6e2b. The lead owns combined review. Visitor strip stays off.

**Architect review, 30 December.** A single Lindbergh clip would erase every train north of the bore. Project each service on its own pair, retain the original Lindbergh turnback identity, and separate board cuts from local hood cuts. Reuse the CQ400 instance and outline budgets. Test the staged feed, both directions, endpoint bogies, the strip-off bundle and the Low road swap.

**Product design review, 30 December.** A covered lead car still steers Follow. A partial final car must keep the trip until the board cuts its last end. Keep picks on exposed parts, retain the selected outline under cover and suppress light pools in the tunnels. Leave the source and tier untouched.

## Draft #1495 · train integration

The existing strip connection stages both route pairs before changing the live line. Both Red shuttle paths keep the same line objects as the turnback planner. `branchBerths` appends station targets for scheduled and repeated service. A live position gets no timetable shift. The train's source, clock and livery are unchanged. Both mains cross the z −9372 join in one continuous projection. A 30 m extension supplies only wheelset poses beyond the last surveyed point.

Picks and solids use the same five planes. Four cover the Brookwood approach, the two outer edges and a spare plane for the shared outline material. Only the fifth changes between cars. It cuts the south hood, each staggered north back and the two oblique Lenox faces. Follow ignores the hood cut and aims at the retained length at an edge. The selected car outline uses the same board planes. The Lenox island uses the adapter's rail spacing and depth below the bus deck. No ambient train outlines.

## Evidence

The camera-test app used the 9972984e road overlay on bake 2 and the 29 December feed. Run [the replay](../../web/src/city/tiles/buckhead-car.replay.mjs) with the built app and an output directory. It opens at `2930,-9372,0,55,400` on each tier at 14:05:46 and 20:49:46 EST. A mouse click on the third Gold car opens the card. The replay starts Follow with the card button and rewinds the same trip. The clocks are shifted. Live coverage here is a staged input test only.

Follow uses bearing −148°, tilt 26°, distance 300 m at 1200 × 750. Day and night target the same lead car. Gold follows trips 11-48960 and 11-73200. Red starts directly in Follow on 26-48600 and 26-73800. All four trip dates are 20261229.

The four contact sheets are in `docs/log/opening-graded-trains/`. All 40 original stills and their camera index are in the Studio reports folder `opening-graded-trains-stills`.

Each of the eight outer-edge samples retained only car 5, then transitioned to `outside`. On Gold the status line also said the train left the board. The current sample records are in [the replay log](../log/opening-graded-trains/replay.jsonl). The reservation peaked at 107 draws Low and 158 High across these sampled frames, before the uncharged split draws.

Both Gold directions preserved all six car positions before, during and after a forced 503 on terrain row 0/41/28. For [the existing dev replay](../../web/src/city/tiles/buckhead-gold.replay.mjs), wait until `stripTest.northCars()?.some(c => c.userData.trainId === 'marta:trip:11-48960-20261229')` before taking the baseline. The terrain can arrive first, which made the unmodified replay compare an empty train with six cars. A temporary copy with that readiness check passed on Low (two failed fetches) and High (one).

## Cost and open gates

One full six-car set has 11,288 body and 2,736 running gear triangles. The selected outline reuses just the bodies. The 12-triangle Lenox box fits the unused gear allowance with 2,724 triangles left. The 84,232 Low and 98,312 High reservations are unchanged. No new shader program, texture or service. No credit claimed against the 29 projected Low east triangles. The eight-hour timetable sweep reached four passenger trains across the network, at most three in the Low full-detail radius including hysteresis.

A car within 14 m of a hood moves to a clipped batch, with the same geometry. It is submitted once. An in-view cut can add one draw per occupied form at that plane, typically one distant or a body and gear. Off-camera cuts draw nothing. The selected Lenox platform adds one draw. Price those draws again alongside stations and the detailed decks on the combined return. No ceiling changes.

The [Low corner walk](../../web/scripts/tiles/rail-far.mjs) crossed five terrain pairs in both directions. Four sharp cells appeared in 45 frames. Peak 44,877 of 46,749 road indices. No capacity error during the walk. The deliberate all-cell overlap after it restored and rendered all 23,361 far indices before continuing.

The images show the train layer on resident ballast with the detailed stations and final bridge work still absent. Recheck their contact, tunnel masks and pick occlusion in the combined build. Keep the visitor switch off through bake 3, the phone check and release signoff. Deployment needs the downtown transport bake and a rebuilt web app. The lead runs cross-review.

## Checks on cba5eff2c

91 focused tests passed. The full run passed 32 Rust, 4,198 web and 31 worker tests with 28 web skips. The Python runner initially skipped for lack of an environment. The separate strict run completed 222 tests with 7 skips and found no changed building bakes. The transport bake, type check, camera build and default app build passed. The visitor scan found zero strip leaks in 46 outputs. No live API or phone run.

The replay assertions now require just the sixth car at both exits. The eight saved samples meet that stronger check. The parent PR is still in draft. Rebase this patch from 5c24f6e2b onto main once #1492 lands.

## Train card follow-up after #1495

On `samsolomon/opening-train-card`, the Drawn track row says “Estimated alignment” for both Midtown and the branches. The inferred track chip stays separate from Position. Gold and Red card tests cover the wording and keep the row hidden outside City or without an inferred track.
