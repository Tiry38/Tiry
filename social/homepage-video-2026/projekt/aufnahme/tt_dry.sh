for s in home lager finder isy drei; do STAND=04.12.2026 CLOCK=2026-12-04T10:30:00+01:00 DRY=1 node tt_take.js $s > dry-$s.log 2>&1 & done; wait; tail -n3 dry-*.log
