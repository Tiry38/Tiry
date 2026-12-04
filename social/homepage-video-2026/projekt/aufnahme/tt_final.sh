#!/bin/bash
cd "$(dirname "$0")"; export STAND=04.12.2026 CLOCK=2026-12-04T10:30:00+01:00
for k in lager home finder; do node tt_take.js $k > fin-$k.log 2>&1 & done; wait
for k in isy drei; do node tt_take.js $k > fin-$k.log 2>&1 & done; wait
echo ALLES FERTIG
