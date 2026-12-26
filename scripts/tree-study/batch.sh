#!/bin/bash
# Study only (#1280): batch.sh OUT "TIER DATE VARIANT VIEWS" ... Four browsers at a time; prints failures.
H=$(cd "$(dirname "$0")" && pwd); O=$1; shift; mkdir -p "$O"; N=$#; JOBS=("$@")
slot() { for ((i=$1; i<N; i+=4)); do set -- "$1" ${JOBS[$i]}; timeout 100 node "$H/shoot.mjs" "$O" "$2" "$3" "$4" "$5" > "$O/log-$2-$3-${4/:/-}.txt" 2>&1 || echo "FAILED $2 $3 $4"; done; }
for s in 0 1 2 3; do slot $s & done; wait
