# R82 South trace kit · #1378

```sh
node ~/Developer/sim-atlanta-releases/r82/trace-kit/run.mjs --out ~/Developer/sim-atlanta-releases/r82/south-trace-$(date +%Y%m%d-%H%M%S)
```

Use Node 24 and an unlocked, awake Android device with USB debugging enabled.
If more than one device is attached, set `ANDROID_SERIAL`. Leave Chrome at a
blank or New Tab page. The runner rejects foreign pages and does not close
them. The phone must report a viewport of **384 × 692 CSS pixels at DPR 2.8125**.

The runner serves the kit on Studio loopback port **5584**, opens Chrome on
Android, and makes its own USB reverse and temporary CDP forward mappings.
`--port` selects a different dedicated site port. `--url` uses an already
reachable trace-kit site instead of serving it or setting up USB reverse.
The runner restores the two saved screen-rotation settings and removes its
mappings on completion, error, SIGINT, or SIGTERM. Existing mappings are kept.
Only the tabs created for the trials are closed.

## What the command records

Each trial uses the South gate's warm, eviction, and Follow sequence. It
records a fresh Chrome Performance trace with JavaScript samples, Main and
GPU activity, and no CPU or network throttling. Screenshot and optional
Web Vitals collection are off. The output folder receives one
`load-NN.json.gz` per recorded trial and one JSON line per load in
`results.jsonl`. Standard output repeats those lines and ends with a summary.

The runner pairs the second `r16:build-start` with its `r16:built` mark.
It reports the first frame gap strictly over 250 ms whose preceding frame
was inside that interval. If none qualifies, it reports the worst gap in the
interval. The line contains the preceding frame's z and phase, the build
number, and the trace file. The runner stops after the first qualifying load
or eight loads. Use `--loads` for a shorter run. An invalid load ends the run
with an error and retains any trace Chrome was able to save.

Open the matching file in DevTools Performance and zoom to about three
seconds around the gap. Use the Main stack and GPU track alongside the
r16 timing marks. [Chrome DevTools Performance reference](https://developer.chrome.com/docs/devtools/performance/reference/)

## Build and timing marks

The unminified site uses R82 source `476dde0cb5f841a77335adb05c8929b3c8da5456`,
the trace patch, JavaScript source maps, and the South gate's frozen study
data and downtown transport bakes. The runner code lives under
`tools/r16-trace` in the repository. The three files under `gate/` are
unmodified copies from `phone/kit-476dde0c`.

- [South route's parked start pose](http://127.0.0.1:5584/?view=city&clean=1&east=1&q=low&speed=0&t=2026-11-20T13:20:00-05:00&tiles=candidate&cam=1000,-7500,180,53,1600&trace=r16)
- [South gate's opening pose](http://127.0.0.1:5584/?view=city&clean=1&east=1&q=low&speed=0&t=2026-11-20T13:20:00-05:00&tiles=candidate&cam=2650,-6100,-90,53,540&trace=r16)

`r16:build-start` marks the start of the main patch generator.
`r16:slice-overrun:<label>:<ms>ms` records a slice that went over budget,
including ramp study slices before the main patch generator. `r16:built`
marks the end of build and seam preparation. `r16:attach`,
`r16:shadow-redraw-requested`, and `r16:first-frame` bracket scene
attachment and the first main-camera scene draw.

The trace can attribute a pause. Recording and the unminified build can
change its timing. Outside the runner, removing `trace=r16` disables
the marks and adds no renderer callback or extra timing reads.

## Studio rehearsal

One fresh headless Chrome load on Studio completed the South Follow and
remount with the expected emulated viewport. Its worst second-build gap was
25.8 ms at z −6673 during Follow. The trace and summary are in the external
kit's `studio-rehearsal/`. Chrome used its own profile and an automatically
assigned debug port. Cleanup reported no errors.

The rehearsal could not verify USB ADB reverse or forward mappings,
physical screen rotation and restoration, or whether A16 Chrome reports the
expected viewport and DPR without CDP emulation. Desktop CPU, GPU and
frame-gap timings do not establish a phone reproduction.
