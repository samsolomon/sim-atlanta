#!/bin/zsh
# Tile spike: every export session (run inside the perf lock). Base URL: $BASE (dev server).
set -u
B=${BASE:-http://127.0.0.1:5391}
N='t=2026-12-01T22:00:00-05:00'
run() { echo "== $1"; timeout ${TO:-900} node export-run.mjs "$2" 2>&1 | grep -v "^    at" | cut -c1-600; }
case "${1:-all}" in
  l1high) run "L1 High" "{\"url\":\"$B/?view=city&dev&stream=0&$N\",\"low\":false,\"wait\":110,\"steps\":[{\"view\":[0,1,3200,400,-2300],\"wait\":40},{\"export\":{\"form\":\"l1\",\"level\":1,\"mapPx\":512,\"lmPx\":128,\"tier\":\"high\"}}]}" ;;
  l0low) run "L0 Low" "{\"url\":\"$B/?view=city&dev&stream=0&houses=near&$N\",\"low\":true,\"wait\":150,\"steps\":[{\"export\":{\"form\":\"l0\",\"level\":0,\"mapPx\":512,\"lmPx\":128,\"tier\":\"low\"}}]}" ;;
  l1low) run "L1 Low" "{\"url\":\"$B/?view=city&dev&stream=0&$N\",\"low\":true,\"wait\":120,\"steps\":[{\"view\":[0,1,3200,400,-2300],\"wait\":40},{\"export\":{\"form\":\"l1\",\"level\":1,\"mapPx\":256,\"lmPx\":64,\"tier\":\"low\"}}]}" ;;
  far) run "Far (Low far boxes) for both tiers" "{\"url\":\"$B/?view=city&dev&stream=0&perf=inv&farm=0&spikefar=colour&$N\",\"low\":true,\"wait\":120,\"steps\":[{\"view\":[0,1,13000,400,-2300],\"wait\":45},
    {\"export\":{\"form\":\"l2\",\"level\":2,\"mapPx\":128,\"lmPx\":32,\"tier\":\"low\"}},{\"export\":{\"form\":\"l3\",\"level\":3,\"mapPx\":64,\"lmPx\":16,\"tier\":\"low\"}},{\"export\":{\"form\":\"l4\",\"level\":4,\"mapPx\":32,\"lmPx\":8,\"tier\":\"low\"}},{\"export\":{\"form\":\"l5\",\"level\":5,\"mapPx\":16,\"lmPx\":4,\"tier\":\"low\"}},
    {\"export\":{\"form\":\"l2\",\"level\":2,\"mapPx\":256,\"lmPx\":64,\"tier\":\"high\"}},{\"export\":{\"form\":\"l3\",\"level\":3,\"mapPx\":128,\"lmPx\":32,\"tier\":\"high\"}},{\"export\":{\"form\":\"l4\",\"level\":4,\"mapPx\":64,\"lmPx\":16,\"tier\":\"high\"}},{\"export\":{\"form\":\"l5\",\"level\":5,\"mapPx\":32,\"lmPx\":8,\"tier\":\"high\"}}]}" ;;
  east) L='["41,36","40,35","41,35","40,36","41,37","42,36"]'
    run "East L0/L1 High (samples)" "{\"url\":\"$B/?view=city&dev&east=1&$N\",\"low\":false,\"wait\":120,\"steps\":[{\"view\":[0,50,1000,2200,-3300],\"wait\":60},{\"export\":{\"form\":\"l0\",\"level\":0,\"mapPx\":1024,\"lmPx\":256,\"tier\":\"high\",\"leaves\":$L}},{\"view\":[0,1,3200,2200,-3300],\"wait\":40},{\"export\":{\"form\":\"l1\",\"level\":1,\"mapPx\":512,\"lmPx\":128,\"tier\":\"high\",\"leaves\":$L}}]}"
    run "East L0/L1 Low (samples)" "{\"url\":\"$B/?view=city&dev&east=1&houses=near&$N\",\"low\":true,\"wait\":150,\"steps\":[{\"view\":[0,50,1000,2200,-3300],\"wait\":60},{\"export\":{\"form\":\"l0\",\"level\":0,\"mapPx\":512,\"lmPx\":128,\"tier\":\"low\",\"leaves\":$L}},{\"view\":[0,1,3200,2200,-3300],\"wait\":40},{\"export\":{\"form\":\"l1\",\"level\":1,\"mapPx\":256,\"lmPx\":64,\"tier\":\"low\",\"leaves\":$L}}]}" ;;
  east5) L='["41,36","42,36"]'; A='{"eval":"JSON.stringify(__perf.report(false).areas)"}'
    for tier in high low; do
      if [ $tier = high ]; then lo=false; px=1024; lm=256; p1=512; l1=128; x=''; else lo=true; px=512; lm=128; p1=256; l1=64; x='&houses=near'; fi
      run "East S5 $tier" "{\"url\":\"$B/?view=city&dev&east=1$x&$N&cam=2600,-2900,0,50,900\",\"low\":$lo,\"wait\":150,\"steps\":[$A,{\"view\":[0,50,900,2600,-2900],\"wait\":90},$A,{\"export\":{\"form\":\"l0\",\"level\":0,\"mapPx\":$px,\"lmPx\":$lm,\"tier\":\"$tier\",\"leaves\":$L}},{\"view\":[0,1,3200,2600,-2900],\"wait\":40},$A,{\"export\":{\"form\":\"l1\",\"level\":1,\"mapPx\":$p1,\"lmPx\":$l1,\"tier\":\"$tier\",\"leaves\":$L}}]}"
    done ;;
  far5) L='["41,36","42,36"]'; A='{"eval":"JSON.stringify(__perf.report(false).areas)"}'; st=''
    for lv in 2 3 4 5; do for tier in low high; do base=512; [ $tier = high ] && base=1024; px=$(( base >> lv )); st="$st{\"export\":{\"form\":\"l$lv\",\"level\":$lv,\"mapPx\":$px,\"lmPx\":$(( px / 4 )),\"tier\":\"$tier\",\"leaves\":$L}},"; done; done
    run "Far S5" "{\"url\":\"$B/?view=city&dev&east=1&perf=inv&farm=0&spikefar=colour&$N&cam=2600,-2900,0,50,900\",\"low\":true,\"wait\":150,\"steps\":[{\"view\":[0,1,2500,2600,-2900],\"wait\":60},$A,${st%,}]}" ;;
  east0b) # 0b: east rows S1–S5 (z −6500…−2500, leaf rows j 32–36) at L0/L1 for cols 40–42, one stop per row:
    # City keeps one east row resident at a time. Streaming on (east=1). Written as forms e0/e1.
    for tier in ${=TIERS:-low high}; do
      if [ $tier = high ]; then lo=false; px=1024; lm=256; p1=512; l1=128; else lo=true; px=512; lm=128; p1=256; l1=64; fi
      st=''
      for j in 32 33 34 35 36; do
        z=$(( -32100 + 800 * j + 400 ))
        L="[\"40,$j\",\"41,$j\",\"42,$j\"]"
        st="$st{\"view\":[0,50,900,2650,$z],\"wait\":100},{\"eval\":\"JSON.stringify(__perf.report(false).areas?.map?.(a => a.id ?? a) ?? null).slice(0, 400)\"},{\"export\":{\"form\":\"e0\",\"level\":0,\"mapPx\":$px,\"lmPx\":$lm,\"tier\":\"$tier\",\"leaves\":$L}},{\"export\":{\"form\":\"e1\",\"level\":1,\"mapPx\":$p1,\"lmPx\":$l1,\"tier\":\"$tier\",\"leaves\":$L}},"
      done
      run "East 0b $tier" "{\"url\":\"$B/?view=city&dev&east=1&houses=near&$N&cam=2650,-6100,0,50,900\",\"low\":$lo,\"wait\":150,\"steps\":[${st%,}]}"
    done ;;
  r16) # 0b: R16 (z −6500…−5700, leaf row j 32, x −1000…1800), which stream=0 never builds and an east row
    # evicts: streaming on, no east rows, the camera on R16. Written as forms r0/r1; the splice takes 40,32's
    # west half from here and its east half from the east export.
    for tier in ${=TIERS:-low high}; do
      if [ $tier = high ]; then lo=false; px=1024; lm=256; p1=512; l1=128; else lo=true; px=512; lm=128; p1=256; l1=64; fi
      L='["37,32","38,32","39,32","40,32"]'
      run "R16 0b $tier" "{\"url\":\"$B/?view=city&dev&houses=near&$N&cam=400,-6100,0,50,900\",\"low\":$lo,\"wait\":150,\"steps\":[{\"view\":[0,50,900,400,-6100],\"wait\":100},{\"eval\":\"JSON.stringify(__perf.report(false).areas?.map?.(a => a.id ?? a) ?? null).slice(0, 400)\"},{\"export\":{\"form\":\"r0\",\"level\":0,\"mapPx\":$px,\"lmPx\":$lm,\"tier\":\"$tier\",\"leaves\":$L}},{\"export\":{\"form\":\"r1\",\"level\":1,\"mapPx\":$p1,\"lmPx\":$l1,\"tier\":\"$tier\",\"leaves\":$L}}]}"
    done ;;
  sigmap) E="{\"eval\":\"__tileSpike.sigmap('NAME').then(r => JSON.stringify(r))\"}"
    run "Sigmap High east" "{\"url\":\"$B/?view=city&dev&east=1&$N&cam=2600,-2900,0,50,900\",\"low\":false,\"wait\":150,\"steps\":[${E/NAME/high-east}]}"
    run "Sigmap Low east" "{\"url\":\"$B/?view=city&dev&east=1&houses=near&$N&cam=2600,-2900,0,50,900\",\"low\":true,\"wait\":150,\"steps\":[${E/NAME/low-east}]}"
    run "Sigmap High board" "{\"url\":\"$B/?view=city&dev&stream=0&$N\",\"low\":false,\"wait\":110,\"steps\":[${E/NAME/high-board},{\"view\":[0,1,3200,400,-2300],\"wait\":40},${E/NAME/high-board-top}]}"
    run "Sigmap Low board" "{\"url\":\"$B/?view=city&dev&stream=0&houses=near&$N\",\"low\":true,\"wait\":150,\"steps\":[${E/NAME/low-board},{\"view\":[0,1,3200,400,-2300],\"wait\":40},${E/NAME/low-board-top}]}"
    run "Sigmap far" "{\"url\":\"$B/?view=city&dev&east=1&perf=inv&farm=0&spikefar=colour&$N&cam=2600,-2900,0,50,900\",\"low\":true,\"wait\":150,\"steps\":[{\"view\":[0,1,13000,400,-2300],\"wait\":45},${E/NAME/low-far}]}" ;;
  sigmap16) E="{\"eval\":\"__tileSpike.sigmap('NAME').then(r => JSON.stringify(r))\"}" # 0b: R16's materials (the board maps never saw R16)
    run "Sigmap High R16" "{\"url\":\"$B/?view=city&dev&$N&cam=400,-6100,0,50,900\",\"low\":false,\"wait\":150,\"steps\":[{\"view\":[0,50,900,400,-6100],\"wait\":100},${E/NAME/high-r16}]}"
    run "Sigmap Low R16" "{\"url\":\"$B/?view=city&dev&houses=near&$N&cam=400,-6100,0,50,900\",\"low\":true,\"wait\":150,\"steps\":[{\"view\":[0,50,900,400,-6100],\"wait\":100},${E/NAME/low-r16}]}" ;;
esac
