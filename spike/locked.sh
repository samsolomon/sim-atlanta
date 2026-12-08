#!/bin/zsh
# Run a command inside the Studio perf lock: wait for it, own it, release on any exit.
L=~/Developer/perf.lock
until mkdir $L 2>/dev/null; do sleep 15; done
echo "tile-spike $(date) — $1" > $L/owner
cleanup() { rm -rf $L; }
trap cleanup EXIT INT TERM HUP
shift
"$@"
