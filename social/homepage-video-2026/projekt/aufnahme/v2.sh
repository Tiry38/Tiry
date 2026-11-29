#!/bin/bash
cd "$(dirname "$0")"
while pgrep -f c20_lager_take.js >/dev/null; do sleep 5; done
for s in c21_home c22_drei; do echo "== $s $(date +%T)"; node $s.js 2>&1 | grep -v "/[0-9]*$" | tail -3; done
echo V2-FERTIG $(date +%T)
