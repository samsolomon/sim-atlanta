#!/bin/bash
# Study only (#1280): sheets2.sh STILLS OUT PYTHON : round 2, 4 January, today | round 1 | round 2.
T=$1; O=$2; PY=$3; H=$(dirname "$0")/sheet.py
for v in ansley sherwood loring; do case $v in ansley) P="Ansley Park";; sherwood) P="Sherwood Forest";; *) P="Loring Heights";; esac
 for c in "" -close; do [ -z "$c" ] && D="share camera, 640 m" || D="150 m"
  for q in high low; do n=$v$c-jan-$q; L=("$T/$n-a.png=BEFORE: today" "$T/$n-g.png=ROUND 1 (g)")
   if [ $v = ansley ]; then L+=("$T/$n-n1.png=AFTER, strength 1: enlarged crowns keep today's winter height" "$T/$n-n2.png=AFTER, strength 2: also fewer large trees, slimmer crowns"); C=2
   else L+=("$T/$n-n1.png=AFTER: round 2"); C=3; fi
   $PY $H $O/$n.jpg $C "$P, 4 January 2027, 14:00, $q, $D. Heights of large trees are estimates" "${L[@]}"
  done; done; done
