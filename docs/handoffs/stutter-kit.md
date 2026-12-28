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

## 2026-12-28 · Studio rehearsal at 636

Ran `f89635e43` under the untimed `r16-trace-rehearsal-636` ticket.
The runner started at 18:22:03 EST, finished at 18:24:29 EST, and took
146.25 s. One headless load at 384 × 636 and DPR 2.8125 completed with one
startup tab and no cleanup errors. The worst second-build gap was 30.6 ms
at z −6673 during Follow.

The external kit holds the trace and results in `studio-rehearsal-636/`
and the timing and CPU samples in `studio-rehearsal-636.log` and
`studio-rehearsal-636.cpu.jsonl`. Sampled peak CPU was 1.1% for
`spotlightknowledged`, 99.5% for `Virtualization.VirtualMachine`, 76.1%
for `mediaanalysisd`, 74.4% for `textunderstandingd`, and 56.5% for
`opencode`. The runner used headless Chrome and accessed no phone
transport.
