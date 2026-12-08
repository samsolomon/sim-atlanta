#!/bin/zsh
# Tile spike: every export session (run inside the perf lock). Base URL: $BASE (dev server).
set -u
B=${BASE:-http://127.0.0.1:5391}
N='t=2026-12-01T22:00:00-05:00'
run() { echo "== $1"; timeout 900 node export-run.mjs "$2" 2>&1 | grep -v "^    at" | cut -c1-600; }
case "${1:-all}" in
  l1high) run "L1 High" "{\"url\":\"$B/?view=city&dev&stream=0&$N\",\"low\":false,\"wait\":110,\"steps\":[{\"view\":[0,1,3200,400,-2300],\"wait\":40},{\"export\":{\"form\":\"l1\",\"level\":1,\"mapPx\":512,\"lmPx\":128,\"tier\":\"high\"}}]}" ;;
  l0low) run "L0 Low" "{\"url\":\"$B/?view=city&dev&stream=0&houses=near&$N\",\"low\":true,\"wait\":150,\"steps\":[{\"export\":{\"form\":\"l0\",\"level\":0,\"mapPx\":512,\"lmPx\":128,\"tier\":\"low\"}}]}" ;;
  l1low) run "L1 Low" "{\"url\":\"$B/?view=city&dev&stream=0&$N\",\"low\":true,\"wait\":120,\"steps\":[{\"view\":[0,1,3200,400,-2300],\"wait\":40},{\"export\":{\"form\":\"l1\",\"level\":1,\"mapPx\":256,\"lmPx\":64,\"tier\":\"low\"}}]}" ;;
  far) run "Far (Low far boxes) for both tiers" "{\"url\":\"$B/?view=city&dev&stream=0&perf=inv&farm=0&spikefar=colour&$N\",\"low\":true,\"wait\":120,\"steps\":[{\"view\":[0,1,13000,400,-2300],\"wait\":45},
    {\"export\":{\"form\":\"l2\",\"level\":2,\"mapPx\":128,\"lmPx\":32,\"tier\":\"low\"}},{\"export\":{\"form\":\"l3\",\"level\":3,\"mapPx\":64,\"lmPx\":16,\"tier\":\"low\"}},{\"export\":{\"form\":\"l4\",\"level\":4,\"mapPx\":32,\"lmPx\":8,\"tier\":\"low\"}},{\"export\":{\"form\":\"l5\",\"level\":5,\"mapPx\":16,\"lmPx\":4,\"tier\":\"low\"}},
    {\"export\":{\"form\":\"l2\",\"level\":2,\"mapPx\":256,\"lmPx\":64,\"tier\":\"high\"}},{\"export\":{\"form\":\"l3\",\"level\":3,\"mapPx\":128,\"lmPx\":32,\"tier\":\"high\"}},{\"export\":{\"form\":\"l4\",\"level\":4,\"mapPx\":64,\"lmPx\":16,\"tier\":\"high\"}},{\"export\":{\"form\":\"l5\",\"level\":5,\"mapPx\":32,\"lmPx\":8,\"tier\":\"high\"}}]}" ;;
esac
