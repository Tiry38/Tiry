#!/bin/bash
cd "$(dirname "$0")"
echo "== c3_showroom $(date +%T)"; SEED=7 node c3_showroom.js 2>&1 | tail -1
for s in c8_explo c7_treffen c6_drei c2_lager c9_reagiert c10_maus c1_platte; do echo "== $s $(date +%T)"; node $s.js 2>&1 | grep -v "/[0-9]*$" ; done
echo NEU-FERTIG $(date +%T)
