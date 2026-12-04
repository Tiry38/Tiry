#!/bin/bash
# TikTok-Fassung (65 s). Aufruf: ./rendern-tt.sh (im Ordner projekt/)
set -e
cd "$(dirname "$0")"
OUT=..; TMP=$(mktemp -d); COMP=${1:-ReelTT}; NAME=${2:-tiktok-65s}
npx remotion render src/index.ts $COMP "$TMP/roh.mp4" --codec=h264 --crf=16 --concurrency=4 --log=error
ffmpeg -y -v error -i "$TMP/roh.mp4" -vf "scale=in_range=full:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 17 -profile:v high -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -an "$TMP/tv.mp4"
ffmpeg -y -v error -i "$TMP/tv.mp4" -i "$TMP/roh.mp4" -map 0:v -map 1:a -c copy "$TMP/m.mp4"
J=$(ffmpeg -hide_banner -i "$TMP/m.mp4" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
set -- $(echo "$J" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['input_i'],d['input_tp'],d['input_lra'],d['input_thresh'],d['target_offset'])")
ffmpeg -y -hide_banner -loglevel error -i "$TMP/m.mp4" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$1:measured_TP=$2:measured_LRA=$3:measured_thresh=$4:offset=$5:linear=true -ar 48000 -c:a aac -b:a 192k -movflags +faststart "$OUT/$NAME.mp4"
[ "$COMP" = ReelTT ] && ffmpeg -y -hide_banner -loglevel error -i "$OUT/$NAME.mp4" -f lavfi -i anullsrc=r=48000:cl=stereo -map 0:v -map 1:a -c:v copy -c:a aac -b:a 128k -shortest -movflags +faststart "$OUT/tiktok-65s-stumm.mp4"
[ "$COMP" = ReelTT ] && npx remotion still src/index.ts ReelTT "$OUT/tiktok-titelbild.jpg" --frame=40 --jpeg-quality=92 --log=error
rm -rf "$TMP"; echo FERTIG $NAME
