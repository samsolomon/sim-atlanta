#!/bin/bash
# Study only (#1280): perf2.sh BASE_DIST STUDY_DIST OUT : round 2 cost runs. Run it under the perf lock; it stops only the two servers it starts.
R=$(cd "$(dirname "$0")/../.." && pwd); O=$3; mkdir -p "$O"; cd "$R/web"
node_modules/.bin/vite preview --outDir "$1" --host 127.0.0.1 --port 4951 --strictPort >/dev/null 2>&1 & A=$!
node_modules/.bin/vite preview --outDir "$2" --host 127.0.0.1 --port 4952 --strictPort >/dev/null 2>&1 & B=$!
trap 'kill $A $B 2>/dev/null' EXIT INT TERM
sleep 3; kill -0 $A && kill -0 $B || { echo "a preview server did not start"; exit 1; }
one() { # view variant tier time extra. "today" is the untouched main build.
  local D="" P=4952 X="&treestudy=$2"; [ $3 = high ] && D=--desktop; [ $2 = today ] && { P=4951; X=""; }
  timeout 100 node "$R/scripts/perf-run.mjs" $D --peak --out "$O/$1-$3-$2" "http://127.0.0.1:$P/?view=city&perf=run&speed=0.001&q=$3&t=$4$5$X" > "$O/$1-$3-$2.log" 2>&1; echo "$1-$3-$2 $(grep '^#' "$O/$1-$3-$2.log" | cut -c1-330)"
}
J=2027-01-04T14:00:00-05:00; N=2027-11-28T14:00:00-05:00; M=2027-03-28T14:00:00-04:00; U=2027-06-21T14:00:00-04:00
SH="&cam=911,-5151,-170,48,640"; AN="&cam=1128,-4347,-162,48,640"; WK="&cam=1750,-4150,-170,55,300"
for q in high low; do
  for v in today n1 n2; do one ansley-jan $v $q $J "$AN"; done
  for v in today n1; do one sherwood-jan $v $q $J "$SH"; one ansley-nov $v $q $N "$AN"; one ansley-mar $v $q $M "$AN"; one sherwood-june $v $q $U "$SH"; one walk-jan $v $q $J "$WK"; one fullboard-jan $v $q $J "&motion=fullboard"; done
done; echo done
