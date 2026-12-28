# R82 South phone trace · #1378

`samsolomon/stutter-kit` adds opt-in `trace=r16` User Timing marks to R82
(`476dde0cb5f841a77335adb05c8929b3c8da5456`). The phone gate's City timeline
reads the same marks. The off path adds no per-render callback, trace clock
reads, or mark allocations. At build boundaries it checks an optional callback.

The coordinator owns the phone recording. The external kit is in
`~/Developer/sim-atlanta-releases/r82/trace-kit`, with the South camera and
Follow route, the recording settings, and the Studio serve command on port
5584 in its README. It uses the gate's frozen South study assets.
The kit pins R82's transport bake fingerprint. A regular release build needs
transport bakes staged with its own source fingerprint.

The coordinator can run the whole South sequence with the single command in
`tools/r16-trace/README.md`. The external kit carries the same runner.
