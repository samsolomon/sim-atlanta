#!/bin/zsh
# Tile spike measurements against a frozen preview build ($B). Run each case inside the perf lock.
#   rungs-low | rungs-high : the five rungs, day and 22:00 (one load per clock)
#   routes-low | routes-high: ?perf=run on the two routes, day and 22:00
#   mounted-high | mounted-low: rungs with today's board kept (migration price), day only
set -u
B=${B:-http://127.0.0.1:4790}
O=${O:-/private/tmp/claude-501/-Users-samsolomon-orca-workspaces-sim-atlanta-tile-spike/d4c795f5-3b65-4a58-bdf7-cbe829eb454d/scratchpad/m}
mkdir -p $O
DAY='t=2026-12-01T13:00:00-05:00'; NIGHT='t=2026-12-01T22:00:00-05:00'
U="$B/?view=city&stream=0&perf=on&speed=0.001&cam=400,-2300,0,60,1000"
R="$B/?view=city&stream=0&perf=run&peak=1&spikeearly=1"
case "$1" in
  rungs-low)  for c in day night; do T=$DAY; [ $c = night ] && T=$NIGHT; timeout 1500 node rungs.mjs --out $O/rungs.jsonl --low --cpu 6 --hold 12 --label low-$c --shots $O/shots "$U&tiles=1&$T"; done ;;
  rungs-high) for c in day night; do T=$DAY; [ $c = night ] && T=$NIGHT; timeout 900 node rungs.mjs --out $O/rungs.jsonl --hold 12 --label high-$c --shots $O/shots "$U&tiles=1&$T"; done ;;
  mounted-low)  timeout 1500 node rungs.mjs --out $O/rungs.jsonl --low --cpu 6 --hold 12 --label low-mounted-day "$U&tiles=mounted&$DAY" ;;
  mounted-high) timeout 900 node rungs.mjs --out $O/rungs.jsonl --hold 12 --label high-mounted-day "$U&tiles=mounted&$DAY" ;;
  routes-low)  for r in spikepan spikezoom; do for T in $DAY $NIGHT; do timeout 1500 node measure.mjs --out $O/routes.jsonl --low --cpu 6 --label low-$r-${T:16:2} "$R&tiles=1&motion=route:$r&$T"; done; done ;;
  routes-high) for r in spikepan spikezoom; do for T in $DAY $NIGHT; do timeout 900 node measure.mjs --out $O/routes.jsonl --label high-$r-${T:16:2} "$R&tiles=1&motion=route:$r&$T"; done; done ;;
  base-high) timeout 900 node measure.mjs --out $O/routes.jsonl --label high-base-day "$B/?view=city&perf=run&peak=1&$DAY" ;;
  base-low)  timeout 1500 node measure.mjs --out $O/routes.jsonl --low --cpu 6 --label low-base-day "$B/?view=city&perf=run&peak=1&$DAY" ;;
esac
