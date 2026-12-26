#!/bin/bash
# Study only (#1280): peak.sh BASE_DIST STUDY_DIST OUT : most live heap seen (perf-run --peak with &peak=1). Run it under the timed perf lock.
R=$(cd "$(dirname "$0")/../.." && pwd); O=$3; mkdir -p "$O"; cd "$R/web"
node_modules/.bin/vite preview --outDir "$1" --host 127.0.0.1 --port 4951 --strictPort >/dev/null 2>&1 & A=$!
node_modules/.bin/vite preview --outDir "$2" --host 127.0.0.1 --port 4952 --strictPort >/dev/null 2>&1 & B=$!
trap 'kill $A $B 2>/dev/null' EXIT INT TERM
sleep 3; kill -0 $A && kill -0 $B || { echo "a preview server did not start"; exit 1; }
AN="&cam=1128,-4347,-162,48,640"; WK="&cam=1750,-4150,-170,55,300"
for q in low high; do for n in 1 2; do for s in "jan 2027-01-04T14:00:00-05:00 $AN" "mar 2027-03-28T14:00:00-04:00 $AN" "walk 2027-01-04T14:00:00-05:00 $WK"; do set -- $s
  for v in today n1; do D=""; P=4952; X="&treestudy=$v"; [ $q = high ] && D=--desktop; [ $v = today ] && { P=4951; X=""; }
    F=$1-$q-$v-$n; timeout 120 node "$R/scripts/perf-run.mjs" $D --peak --out "$O/$F" "http://127.0.0.1:$P/?view=city&perf=run&peak=1&speed=0.001&q=$q&t=$2$3$X" > "$O/$F.log" 2>&1
    echo "$F $(python3 -I -c 'import json,sys; s=json.load(open(sys.argv[1]))[0]["summary"]; print("peak",s.get("heapPeakMB"),"afterGC",s.get("heapAfterGcMB"))' "$O/$F/results.json" 2>&1 | tail -1)"
  done; done; done; done; echo done
