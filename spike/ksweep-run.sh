#!/bin/zsh
# Tile spike 0b, part two: tiles at K against part one's all-level-0 stills. KS_low / KS_high list the
# K values; clock 13:00 and 22:00. BR is this branch's frozen build; OUT the output root. KX adds URL options
# (the 0b sweep lifts the tile budget with it, so K alone sets the look and its cost is read off).
set -u
for tier in low high; do
  ks=${(P)${:-KS_$tier}}
  for clock in ${=${CLOCKS:-13:00 22:00}}; do for k in ${=ks}; do
    EXTRA="&K=$k&spikefog=0${KX:-}" timeout 1500 node opener.mjs $BR $OUT/K$k $tier $clock tiles
  done; done
done
