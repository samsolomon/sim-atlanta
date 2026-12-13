# iPhone 15 Pro check: two east rows on Low

For route A ([plan](../plans/row-seams.md)). Manual device gate, [docs/perf.md](../perf.md#device-gate-commands).
The build is the frozen `web/dist` of the switch PR: `~/Developer/ref/codex-batch/seams-build/pr1-dist`
on the Studio. **Serve it only when the coordinator says the phone is ready.** It is a timed run.

This tests holding two rows under today's rules (the most recently viewed pair). It does not test
building the partner row ahead of an edge; that is the rule PR.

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
  "$w" "$w&eastcap=2" "$w" "$w&eastcap=2" \
  "$s" "$s&eastcap=2" "$s" "$s&eastcap=2" \
  "$s&eastcap=2" "$s&eastcap=2" "$s&eastcap=2" "$s&eastcap=2" "$s&eastcap=2"
```

## On the phone

The tool prints one URL at a time. Paste it into Safari, in **the same tab** every time, and keep
the tab in front until the green result box appears (about 2½ to 4 minutes). Then paste the next.
Keep the phone unlocked, not charging from flat, and not hot; turn Low Power Mode off.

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
run. The same routes on the Studio at the sheet's clock (384×692, untimed, one run each, 2026-12-12)
ended with these rows built:

| Route | Rows | Built at the end | Peak heap | Peak geometry |
| --- | --- | --- | ---: | ---: |
| east walk | one | S3 | 351 | 175 |
| east walk | two | S2, S3 | 350 | 188 |
| row seams | one | S8 | 334 | 183 |
| row seams | two | S7, S8 | 343 | 200 |
