#!/bin/bash
# Study only (#1280): perf.sh BASE_DIST STUDY_DIST OUT [VARIANTS, default all]. Run it under the perf lock; it stops only the two servers it starts.
R=$(cd "$(dirname "$0")/../.." && pwd); O=$3; ONLY=${4:-a b c d g base}; mkdir -p "$O"; cd "$R/web"
node_modules/.bin/vite preview --outDir "$1" --host 127.0.0.1 --port 4951 --strictPort >/dev/null 2>&1 & A=$!
node_modules/.bin/vite preview --outDir "$2" --host 127.0.0.1 --port 4952 --strictPort >/dev/null 2>&1 & B=$!
trap 'kill $A $B 2>/dev/null' EXIT INT TERM
sleep 3; kill -0 $A && kill -0 $B || { echo "a preview server did not start"; exit 1; }
SH=911,-5151,-170,48,640; AN=1128,-4347,-162,48,640; J=2027-01-04T14:00:00-05:00; U=2027-06-21T14:00:00-04:00
one() { # name port tier date extra
  case " $ONLY " in *" ${1%%-*} "*) ;; *) return ;; esac
  local D=""; [ $3 = high ] && D=--desktop
  timeout 100 node "$R/scripts/perf-run.mjs" $D --peak --out "$O/$1" "http://127.0.0.1:$2/?view=city&perf=run&speed=0.001&q=$3&t=$4$5" > "$O/$1.log" 2>&1; echo "$1 $(grep '^#' "$O/$1.log" | cut -c1-330)"
}
for q in high low; do
  one base-$q-sherwood-jan 4951 $q $J "&cam=$SH"
  for v in a b c d g; do one $v-$q-sherwood-jan 4952 $q $J "&cam=$SH&treestudy=$v"; done
  for v in a b c d g; do one $v-$q-ansley-jan 4952 $q $J "&cam=$AN&treestudy=$v"; done
  for v in a c g; do one $v-$q-sherwood-june 4952 $q $U "&cam=$SH&treestudy=$v"; done
  for v in a c g; do one $v-$q-fullboard-jan 4952 $q $J "&motion=fullboard&treestudy=$v"; done
done
