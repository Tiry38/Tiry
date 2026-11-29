#!/bin/bash
cd "$(dirname "$0")"
while pgrep -f neu.sh >/dev/null; do sleep 5; done
for w in treffen lager drei karte; do echo "== $w $(date +%T)"; node c11_desktop.js $w 2>&1 | grep -v "/[0-9]*$"; done
echo DESK-FERTIG $(date +%T)
