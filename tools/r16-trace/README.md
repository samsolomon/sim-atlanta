# R82 South trace kit · #1378

```sh
node ~/Developer/sim-atlanta-releases/r82/trace-kit/run.mjs --out ~/Developer/sim-atlanta-releases/r82/south-trace-$(date +%Y%m%d-%H%M%S)
```

Use Node 24 and an unlocked, awake Android device with USB debugging enabled.
If more than one device is attached, set `ANDROID_SERIAL`. The runner records
the identities and URLs of Chrome's existing tabs before the first load.
Those tabs can stay open with their original URLs. A new or changed foreign
tab ends the run. The runner closes only its own trial tabs.

The runner measures the phone at the start of the run and accepts
**384 × 636** or **384 × 692 CSS pixels at DPR 2.8125**. Chrome can switch
heights between sessions. The measured height is required for every load
in the current run. Use `--viewport 636` or `--viewport 692` to require a
specific height from the start. Each result and the summary report the
selected viewport. The summary also counts the tabs present at startup.

The runner serves the kit on Studio loopback port **5584**, opens Chrome on
Android, and makes its own USB reverse and temporary CDP forward mappings.
`--port` selects a different dedicated site port. `--url` uses an already
reachable trace-kit site instead of serving it or setting up USB reverse.
The runner restores the two saved screen-rotation settings and removes its
mappings on completion, error, SIGINT, or SIGTERM. Existing mappings are kept.

## What the command records

Each trial uses the South gate's warm, eviction, and Follow sequence. It
records a fresh Chrome Performance trace with JavaScript samples, Main and
GPU activity, and no CPU or network throttling. Screenshot and optional
Web Vitals collection are off. The trace omits V8 source rundown and GPU
service events, waits up to 240 seconds for Chrome to flush, and downloads
the stream in 1 MiB chunks. The output folder receives one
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

The earlier **384 × 692** headless Chrome rehearsal on Studio completed the
South Follow and remount with the expected emulated viewport. Its worst second-build gap was
25.8 ms at z −6673 during Follow. The trace and summary are in the external
kit's `studio-rehearsal/`. Chrome used its own profile and an automatically
assigned debug port. Cleanup reported no errors.

The updated runner completed one **384 × 636** load on Studio in 146.25 s.
It accepted the startup tab and saved the trace in `studio-rehearsal-636/`.
The worst gap during the second build was 30.6 ms at z −6673. Cleanup
reported no errors. The untimed reproduction command uses
`--headless --viewport 636 --port 0 --loads 1` through the Studio
performance lock.

The rehearsal could not verify USB ADB reverse or forward mappings,
physical screen rotation and restoration, or whether A16 Chrome reports the
expected viewport and DPR without CDP emulation. Desktop CPU, GPU and
frame-gap timings do not establish a phone reproduction.
