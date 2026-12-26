#!/bin/bash
# Study only (#1280): sheets.sh STILLS OUT PYTHON
T=$1; O=$2; PY=$3; H=$(dirname "$0")/sheet.py
for v in sherwood ansley; do [ $v = sherwood ] && P="Sherwood Forest" || P="Ansley Park"
 for c in "" -close; do [ -z "$c" ] && D="share camera, 640 m" || D="150 m"
  for d in jan june; do [ $d = jan ] && W="4 January 2027" || W="21 June 2027"
   for q in high low; do n=$v$c-$d-$q
    $PY $H $O/pair-$n.jpg 2 "$P, $W, 14:00, $q, $D" "$T/$n-a.png=BEFORE: today" "$T/$n-g.png=AFTER (g): higher crown base, full winter height, tallest as large old trees" &
    $PY $H $O/all-$n.jpg 2 "$P, $W, 14:00, $q, $D. Oak species are illustrative" "$T/$n-a.png=BEFORE (a): today" "$T/$n-b.png=AFTER (b): higher crown base, visible trunk, full winter height" "$T/$n-c.png=AFTER (c): lab oak models on the tallest crowns only" "$T/$n-d.png=AFTER (d): b and c together" "$T/$n-g.png=AFTER (g): b, tallest crowns as large old generic trees" &
   done; wait; done
  for q in high low; do n=$v$c-jan-$q
   $PY $H $O/veil-$n.jpg 2 "See-through crown strength on (g). $P, 4 January 2027, $q, $D" "$T/$n-a.png=BEFORE: today, 56%" "$T/$n-g-veil0.3.png=AFTER: 30%" "$T/$n-g-veil0.56.png=AFTER: 56% (today's strength)" "$T/$n-g-veil0.75.png=AFTER: 75%" &
  done; wait
 done; done
