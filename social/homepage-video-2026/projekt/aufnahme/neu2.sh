#!/bin/bash
cd "$(dirname "$0")"
for s in "c10_maus" "c1_platte" "c11_desktop lager" "c11_desktop drei" "c11_desktop treffen" "c8_explo" "c6_drei" "c7_treffen"; do echo "== $s $(date +%T)"; node $(echo $s | cut -d" " -f1).js $(echo $s | cut -s -d" " -f2) 2>&1 | grep -v "/[0-9]*$" | tail -3; done
echo NEU2-FERTIG $(date +%T)
