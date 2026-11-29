#!/bin/bash
cd "$(dirname "$0")"
while pgrep -f c2_lager.js >/dev/null; do sleep 5; done
for s in c4_karte c8_explo c7_treffen c6_drei c9_reagiert c1_platte; do echo "== $s $(date +%T)"; node $s.js 2>&1 | grep -v "/[0-9]*$" ; done
echo "== c3_showroom $(date +%T)"; SEED=7 node c3_showroom.js 2>&1 | tail -2
echo ALLE-FERTIG $(date +%T)
