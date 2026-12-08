#!/bin/zsh
# Tile spike 0b, part one stills: release 35 (twice), this branch without tiles, and this branch with
# every tile in view at level 0, at the three opening shots and Show full board, both tiers, day and night.
# R35 and BR are base URLs (release 35 bundle, this branch's frozen build). OUT is the output root.
set -u
for tier in low high; do for clock in 13:00 22:00; do
  for d in r35 r35b; do timeout 1500 node opener.mjs $R35 $OUT/$d $tier $clock base; done
  timeout 1500 node opener.mjs $BR $OUT/control $tier $clock base
  EXTRA='&force=0&spikefog=0&forcefoot=1' timeout 1500 node opener.mjs $BR $OUT/tiles $tier $clock tiles
  EXTRA='&force=0&spikefog=0&forcefoot=1' timeout 1500 node opener.mjs $BR $OUT/tilesb $tier $clock tiles
done; done
