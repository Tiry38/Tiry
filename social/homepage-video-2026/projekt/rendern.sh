#!/bin/bash
# Rendert alle Fassungen neu. Aufruf: ./rendern.sh  (im Ordner projekt/)
set -e
cd "$(dirname "$0")"
OUT=..
TMP=$(mktemp -d)
npx remotion render src/index.ts Reel "$TMP/reel-roh.mp4" --codec=h264 --crf=16 --log=error
npx remotion render src/index.ts Feed "$TMP/feed-roh.mp4" --codec=h264 --crf=16 --log=error
# Lautheit auf -14 LUFS (zwei Durchgänge), Video unverändert kopieren
norm(){ in=$1; out=$2
  J=$(ffmpeg -hide_banner -i "$in" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
  mi=$(echo "$J" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['input_i'],d['input_tp'],d['input_lra'],d['input_thresh'],d['target_offset'])")
  set -- $mi
  ffmpeg -y -hide_banner -loglevel error -i "$in" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$1:measured_TP=$2:measured_LRA=$3:measured_thresh=$4:offset=$5:linear=true -ar 48000 -c:a aac -b:a 192k -movflags +faststart "$out"; }
tv(){ ffmpeg -y -v error -i "$1" -vf "scale=in_range=full:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 17 -profile:v high -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -an "$2"; }
tv "$TMP/reel-roh.mp4" "$TMP/reel-tv.mp4"; ffmpeg -y -v error -i "$TMP/reel-tv.mp4" -i "$TMP/reel-roh.mp4" -map 0:v -map 1:a -c copy "$TMP/reel-m.mp4"
tv "$TMP/feed-roh.mp4" "$TMP/feed-tv.mp4"; ffmpeg -y -v error -i "$TMP/feed-tv.mp4" -i "$TMP/feed-roh.mp4" -map 0:v -map 1:a -c copy "$TMP/feed-m.mp4"
norm "$TMP/reel-m.mp4" "$OUT/reel-9x16.mp4"
norm "$TMP/feed-m.mp4" "$OUT/feed-4x5.mp4"
# Stumme Fassung: gleiches Bild, Tonspur Stille (für Musik aus der Meta-Audiobibliothek)
ffmpeg -y -hide_banner -loglevel error -i "$OUT/reel-9x16.mp4" -f lavfi -i anullsrc=r=48000:cl=stereo -map 0:v -map 1:a -c:v copy -c:a aac -b:a 128k -shortest -movflags +faststart "$OUT/reel-9x16-stumm.mp4"
# Titelbilder = letztes Bild (Logo, Adresse, Aufruf)
npx remotion still src/index.ts Reel "$OUT/titelbild-9x16.jpg" --frame=1169 --jpeg-quality=92 --log=error
npx remotion still src/index.ts Feed "$OUT/titelbild-4x5.jpg" --frame=1169 --jpeg-quality=92 --log=error
rm -rf "$TMP"
echo FERTIG
