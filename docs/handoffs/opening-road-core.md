# Opening road core · 30 December 2026

Road integration owner, samsolomon/opening-road-core from 949490fee. Refs #1244, #1309.
Port the street run-outs, lane contract and plain I-85 plus pier fixes from d4fbf1131. Keep the current Low buffer limits. Stack the ramp and GA 13 geometry after the helpers deliver their standalone packets. Traffic owns final lane regeneration. Studio owns shared bake 3 and the pin.

Architect review, 30 December. Significant at the Low capacity limit. Preserve the rail owner's write and restore guards when suppressing covered plain indices. Count every fixed tail even with lane paint enabled. Keep the original 26,100 source cap because the final pack fits.

Product design review, 30 December. Significant at 2200,−6500,22,47,480. The strip requests no near squares there on either tier. Require a continuous far I-85 deck and a separate far GA 13 continuation. Check both at night and by day, while loading and settled. Keep the switch off until the second road change and joined checks pass.

## Admission on the opening overlay

I reran the overlay from the same bake 2 input, pin 9972984e. The worst road block starts at 0/41/29. Its ticket went from 15,583 triangles to 15,671 with the ends and 16,143 with plain I-85. Far ground gained 64. Simplifying the median barrier reduced the ticket to 15,989, or 15,461 under the Low camera paint trial. The trial costs 42,006 bytes for intervals. Net change with ground is +470 with full paint or −58 in the trial. Neither number includes GA 13 or ramp links. Repeat on the combined pin.

The mainline source with beds and bank had 26,233 triangles. Using 4 cm vertical and 8 cm horizontal tolerances on the independent median barrier brings it to 25,905. Both tread edges retain their original accuracy. The table still has the same 349 lane records as the tested 90f6eefd set. Its pack hashes follow the new geometry.

Before release run the two kit passes on final ground, check all pier feet again, regenerate lanes and verify the four freeway paths, run the strip bake, repin and rebuild web/dist. The current Low lane paint flag is a camera experiment. The combined release requires a separate admission check and approval.

## Second change, stacked on the core

The road integrator owns samsolomon/opening-road-joins. It takes the GA 13 packets from #1498 and will take the links from #1499. Sharp GA 13 mounts with I-85 and the two distant packets share that swap. A scratch overlay measured +248 road triangles and +8 coarse ground on Low east. The paint intervals now cost 42,741 bytes. Hold for the shoulder correction, approach paint masks, ground checks, both end views and the shared bake. Keep the opening switch off.

## Joined preview and shared bake instructions

Road owner, #1494 at 0f074f8d0 and #1500 stacked on it. Preview 3233bf49 supersedes 6160d73b. East S1 now carries GA 13 asphalt across the diagonal rim with a 32 m marking fade. The change from mesh to soft paint remains visible at 2200,−6500,22,47,480. At 2702,−7170,22,45,180 the plain shoulder overlaps the incoming GA 400 stripe by 0.9 m. A tiny paint fleck is visible under magnification. No new faces. Look for fixed-* captures in the opening-road-core report. Recheck on bake 3 with fresh downtown streets. The Lenox western off-ramp continues as ground paint beyond way 678209709 (#1309).

The Low east ledger reserves 1,309 triangles for roads. Ends +152, plain I-85 +472, median −154, GA 13 +256 and compact links +29 total +755 with full paint. On the trial alone it is +227. Nine extra terrain samples under Sidney Marcus add 18 triangles and 227 bytes including alignment. Full paint therefore adds 773 and leaves 536 at 1,499,464. The wedge (+28) and Lenox hood (+30) leave 478. Low R16 keeps all eight dividers to the landing. After 84 m the pattern changes from 3 m every 12 m to 4 m every 16 m, keeping 187 of 227 white dashes and saving 80 triangles and 7,680 bytes. High keeps all 227. Projected Low east before the Lenox exit is 1,499,442 with 558 spare. Leave the camera paint trial off. The raw High mesh in 0/41/31 used 64,909 vertices before removing the GA 400 prefix, leaving 626. Recheck it on every combined pack.

Bake 3 requires a **full world paint pass in a fresh world directory** even with unchanged `cleanByWay`. Run `tile_strip.py ARCHIVE INDEX WORLD --ramp-links` as in strip-mask.md. The Lenox feature filter removes the old exit paint north of z −11255 independently of the masks. Reusing the 3233bf49 world would leave duplicate paint under the shifted exit. This pass also removes the seven mapped GA 13 features and the two fallback ramp features before compositing. Preserve the original grading mask and compare both terrain hashes in both North Line squares. Keep any other shared bake flags.

After the kit, lane table and plain I-85 have been regenerated on that world, run these commands from pipeline/prototypes/ga400 with WORLD pointing to the absolute world directory.

```sh
python3 ramp_links.py i85-plain.json.gz "$WORLD" ramp-links.json.gz --compact
RAMP_LINKS_PLAIN="$PWD/i85-plain.json.gz" RAMP_LINKS_WORLD="$WORLD" python3 -m unittest test_ramp_links test_ga13
```

If regeneration changes cleanByWay, repeat the world paint pass before packing. Build strip-bake.mjs, strip-assets.mjs and strip_road.py in order. Re-seat I-85 feet against the installed overlay and repeat packing when bottoms change. Refresh the lane table pack digests and check freeway paths. Run ramp_edge_audit.py with --strip-root pointing at the overlay and --ga13 ga13.json.gz. The 6160d73b preview passed 110 sharp and 14 plain feet. All four North Line hashes matched. Traffic owns the final lane check. The shared bake, pin, rebuild and release gates remain with Studio.

## Lenox west exit, stacked on #1500

Road owner, preview b2d5e2be. The original ramp (678209709) narrowed to six metres for a ground-paint join. Replace its last three panels with a permanent two-lane continuation along 29347048 to z −11300. The axis eases west approaching GA 400 to keep the two decks separate. The shoulder colour and position change where the old four-lane ramp meets the two-lane section. This inferred kit overlay adds no traffic movements. The traffic owner must check the old paint stop when regenerating lanes.

Run `python pipeline/prototypes/ga400/lenox_west.py` if the 0/40/26 kit changes. Keep the shared `--ramp-links` mask and the existing strip bake order. Set `LENOX_OVERLAY` to the finished pin directory when running `test_lenox_west`. On the preview the 16 skirts clear both grounds by at least 0.26 m below grade across 81 samples per side panel. No piers needed. Low east and High peak each gain 42 road triangles and save 16 coarse ground triangles, net +26. Near 0/40/26 gains 10 road triangles. With the 16 m R16 pattern Low east projects to 1,499,468 (532 spare). Reprice on bake 3. See the opening-road-core report, leg3 captures at 2025,−11200,0,55,350 and 1983,−11194,9,65,210.


At the 150 m minimum orbit, tilt 70°, the S1 join has a narrow pale diagonal below the mesh. The 20 m inspection view (58.48 m orbit, local camera limit override) makes that edge clearer. See the review-low-day-closest and review-high-day-lowangle captures in roads-go-b2d5e2be. The Lenox exit reaches the board edge at both 210 m and 2,200 m. The Low west backing comparisons use camera 1801,−6360,−23,35,470. The 16 m version has a less obvious spacing change than the 24 m trial.
