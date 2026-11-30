#!/bin/bash
# Velo-TV-Fassung (1920×1080) neu rendern. Aufruf: ./rendern-tv.sh (im Ordner projekt/)
set -e
cd "$(dirname "$0")"
OUT=..
TMP=$(mktemp -d)
npx remotion render src/index.ts VeloTV "$TMP/tv-roh.mp4" --codec=h264 --crf=16 --log=error
ffmpeg -y -v error -i "$TMP/tv-roh.mp4" -vf "scale=in_range=full:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 17 -profile:v high -level 4.1 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -an "$TMP/tv-v.mp4"
J=$(ffmpeg -hide_banner -i "$TMP/tv-roh.mp4" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
set -- $(echo "$J" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['input_i'],d['input_tp'],d['input_lra'],d['input_thresh'],d['target_offset'])")
ffmpeg -y -v error -i "$TMP/tv-v.mp4" -i "$TMP/tv-roh.mp4" -map 0:v -map 1:a -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$1:measured_TP=$2:measured_LRA=$3:measured_thresh=$4:offset=$5:linear=true -ar 48000 -c:a aac -b:a 192k -movflags +faststart "$OUT/velo-tv-16x9.mp4"
ffmpeg -y -v error -i "$OUT/velo-tv-16x9.mp4" -an -c:v copy -movflags +faststart "$OUT/velo-tv-16x9-stumm.mp4"
rm -rf "$TMP"
echo FERTIG
