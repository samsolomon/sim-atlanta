# iPhone 15 Pro check: two east rows on Low

For route A ([plan](../plans/row-seams.md)). Manual device gate, [docs/perf.md](../perf.md#device-gate-commands).
The build is the frozen `web/dist` of the rule PR (#968, rebased onto `main` with the season work):
`~/Developer/ref/codex-batch/seams-build/pr1-dist` on the Studio. The head it was built from is in
`pr1-dist.sha` beside it. **Serve it only when the coordinator says the phone is ready.** It is a timed run.

This tests #968's rule, which is the default under `?east=1` on Low: keep the two rows either side of
the nearest row edge, asking for the partner within 300 m. So a URL with no `&eastcap` is the
**two-row** arm, and the one-row arm needs `&eastcap=1`.

## Serve

```sh
cd <a checkout with tools/device-gate.mjs>
studio_ip=$(/Applications/Tailscale.app/Contents/MacOS/Tailscale ip -4)
d="$HOME/Developer/ref/codex-batch/seams-build"
base='/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=bofa&east=1'
w="$base&motion=route:eastwalk"; s="$base&motion=route:eastseams"
python3 -I ~/Developer/ref/codex-batch/perf-lock.py run --timed --name "row seams iPhone" -- \
  node tools/device-gate.mjs --mode manual --dist "$d/pr1-dist" --bind "$studio_ip" --host "$studio_ip" \
  --port 5406 --output "$d/iphone.jsonl" \
  "$w&eastcap=1" "$w" "$w&eastcap=1" "$w" \
  "$s&eastcap=1" "$s" "$s&eastcap=1" "$s" \
  "$s" "$s" "$s" "$s" "$s"
```

## On the phone

The tool prints one URL at a time. Paste it into Safari, in **the same tab** every time, and keep
the tab in front until the green result box appears (about 2½ to 4 minutes). Then paste the next.
The tool waits 10 minutes for each run, then moves to the next URL. Keep the phone unlocked, not charging from flat, and not hot; turn Low Power Mode off.

| # | Route | Rows | What to watch |
| --- | --- | --- | --- |
| 1–4 | east walk (S1 → S3) | one, two, one, two | result box appears |
| 5–8 | row seams (S4 → S8) | one, two, one, two | result box appears |
| 9–13 | row seams | two, five runs in a row | no page reload or "A problem repeatedly occurred" page |

## Pass rule

All four must hold.

1. All 13 runs send a result, and none was restarted. The overlay's "prev run died" line is **not
   enough**: it shows only for a tab killed before `ready`, and these kills would come during the
   walk. Check the recorded results instead. A run whose previous trail is its own was reloaded:

   ```sh
   python3 -I -c "
   import json,sys
   for n,l in enumerate(open(sys.argv[1]),1):
       r=json.loads(l); prev=((r['data'] or {}).get('result') or {}).get('previousRun') or {}
       print(n, r['status'], 'RELOADED' if r['run'] in prev.get('url','') else 'ok')
   " "$HOME/Developer/ref/codex-batch/seams-build/iphone.jsonl"
   ```
2. Medians, two rows against one, on each route: FPS no more than 3 lower.
3. Medians, two rows against one, on each route: the worst frame gap after `ready` is no more than
   100 ms longer.
4. In runs 9–13 the worst gap and FPS do not get steadily worse from run to run.

One failure in 1 is a stop. For 2–4, rerun that pair once before deciding.

## What it cannot show

Safari gives no JS heap, long tasks, forced GC or process memory, so this says nothing about how
close the phone is to its tab limit; only that 13 runs survived. FPS is the last 30 s or so of each
run. The same routes and URLs on the Studio (384×692, untimed, one run each, all four at once,
2026-12-14, from the frozen build at `a5cc8db7c`, with `&peak=1` added to sample the peaks) ended
with these rows built:

| Route | Rows | Built at the end | Peak heap | Peak geometry |
| --- | --- | --- | ---: | ---: |
| east walk | one (`&eastcap=1`) | S3 | 351 | 175 |
| east walk | two | S2, S3 | 369 | 188 |
| row seams | one (`&eastcap=1`) | S8 | 330 | 183 |
| row seams | two | S7, S8 | 351 | 200 |

## Seen on the phone

- 2026-12-14, east walk, run 3 (one row) or run 4 (two rows): Sam saw a seam between the existing
  map and the east extension while areas were loading. Most likely
  (Studio captures of the same URLs): the rows east of x = 1800 still stand white when the camera
  crosses over, until S1 builds. Low makes no coloured far form while R16 is mounted. Both arms show
  it, so #968 does not remove it; it needs its own fix.

## Phone run notes (2026-12-14)

- Run 2 (east walk, two rows) sent nothing: it was not opened within the 10 minutes.
- Run 4 (east walk, two rows) did load (ready at 20.7 s, last report at 193.8 s) but was opened about
  7 minutes into the window, which closed mid-walk. Run 5 records it as the tab's previous run,
  completed, at 250 s: it finished on the phone without a crash, but its numbers were not collected.
- Both are served again after the 13, run 2 first, with a 30-minute window.
- An Orca restart stopped the server while run 7 was waiting (`interrupted` in the results; not a
  phone failure). Runs 7–13 were served again, then 2 and 4, with 30 minutes each, so
  `iphone.jsonl` is not in table order: match each line to its row by its requested URL.

## Results (iPhone 15 Pro, 2026-12-14, build `a5cc8db7c`)

All 13 table rows sent a result and none was reloaded. Each ended with the rows its column says.

| Run | Route | Rows | FPS | Ready, s | Worst gap after `ready`, ms |
| --- | --- | --- | ---: | ---: | ---: |
| 1 | east walk | one | 54.5 | 29.9 | 790 |
| 2 | east walk | two | 51.5 | 30.6 | 481 |
| 3 | east walk | one | 51.7 | 26.3 | 446 |
| 4 | east walk | two | 51.3 | 25.7 | 474 |
| 5 | row seams | one | 50.3 | 19.9 | 1099 |
| 6 | row seams | two | 50.7 | 21.1 | 1068 |
| 7 | row seams | one | 50.1 | 20.5 | 1112 |
| 8 | row seams | two | 52.7 | 28.8 | 989 |
| 9 | row seams | two | 53.0 | 20.7 | 982 |
| 10 | row seams | two | 51.5 | 20.9 | 1010 |
| 11 | row seams | two | 52.3 | 23.0 | 1017 |
| 12 | row seams | two | 48.3 | 21.9 | 1040 |
| 13 | row seams | two | 52.8 | 26.9 | 976 |

- Rule 1: passes.
- Rule 2 (FPS, two against one): passes. East walk 51.4 against 53.1; row seams (runs 5–8) 51.7
  against 50.2.
- Rule 3 (worst gap): passes. East walk 478 against 618; row seams (runs 5–8) 1029 against 1106.
  The gaps are every recorded frame gap that starts after `ready`, from the run's raw list, not the
  per-phase summary (a gap filed under `lod:swap` can be from the walk). Both arms of the row seams
  have one gap of about 1 s during the walk.
- Rule 4: passes. Runs 9–13 do not get steadily worse.
