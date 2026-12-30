#!/usr/bin/env bash
# From repository root under the Studio lock. Keep the input and both kit logs for review.
# bash pipeline/prototypes/ga400/rj85.sh WORLD OVERLAY OLD_PIERS REPORT
set -euo pipefail
world=$1 overlay=$2 old=$3 report=$4
mkdir -p "$report"
scratch=$(mktemp -d "$report/study.XXXXXX")
out=$(cd "$scratch" && pwd)/i85
road=pipeline/prototypes/ga400
python=${PYTHON:-.venv/bin/python}
"$python" "$road/mainline.py" "$world" "$out.json" i85
for suffix in '' .supports; do
    GA400_MAINLINE=i85 GA400_OUT="$out-kit$suffix" ROAD_STUDY="$out$suffix.json" \
        pnpm --dir web exec vitest run --config scripts/tiles/roads/config.ts mainline.study 2>&1 | tee "$out$suffix.log"
done
piers="$out-kit.supports-piers.json"
"$python" "$road/i85_bents.py" "$out.supports.json" "$piers"
"$python" "$road/mainline_pack.py" "$out-kit-low.json" "$piers" "$out.json" i85
"$python" "$road/i85_feet.py" "$overlay" "$old" "$piers" "$report" --seat
"$python" "$road/i85_feet.py" "$overlay" "$old" "$piers" "$report"
