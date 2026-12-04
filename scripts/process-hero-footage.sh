#!/usr/bin/env bash
# Reproducible processing of the FLUX hero footage (Phase 03F).
# Reads originals from $RAW (never modified), writes encodes, posters and a JSON record to $OUT.
# Usage: scripts/process-hero-footage.sh [--with-4k]
set -euo pipefail

RAW="${RAW:-$HOME/Projects/FLUX-assets/footage/raw}"
OUT="${OUT:-$HOME/Projects/FLUX-assets/footage/processed}"
WITH_4K="${1:-}"
mkdir -p "$OUT/web" "$OUT/4k" "$OUT/review"

# id | source file | trim start (s) | duration (s) | output fps | grade (ffmpeg filter, applied at output size) | retouch
# Grades are deliberately restrained: deepen blacks slightly, roll off hot highlights, lift only what is underexposed.
# Retouch "soft:x,y,w,h,blur,darken;..." (frame fractions) softens advertising panels with a feathered local blur and a
# slight darkening (≈10 %), so they read as defocused, still-glowing screens while brands and faces are no longer legible.
SCENES=(
  "tokyo|15034370_3840_2160_60fps.mp4|13.0|9.0|30|curves=master='0/0 0.06/0.045 0.5/0.47 0.85/0.8 1/0.92',eq=saturation=1.0|soft:0.885,0.0,0.115,0.44,30,0.1;soft:0.58,0.0,0.05,0.2,16,0.06"
  "singapore|13090962_3840_2160_60fps.mp4|4.0|9.0|30|curves=master='0/0 0.07/0.05 0.5/0.46 0.82/0.74 1/0.88',eq=contrast=1.03:saturation=1.0|soft:0.755,0.09,0.077,0.28,28,0.1;soft:0.905,0.0,0.095,0.38,28,0.1;soft:0.607,0.125,0.052,0.135,16,0.06"
  "expressway|16450085_1920_1080_25fps.mp4|9.0|9.0|25|curves=master='0/0 0.06/0.09 0.3/0.38 0.7/0.76 1/1',eq=saturation=1.03|none"
  "mumbai|17631719_3840_2160_60fps.mp4|3.5|8.5|30|curves=master='0/0 0.08/0.075 0.4/0.44 1/1',eq=saturation=1.05|none"
)
# Local review only: source and location unverified, so it is never placed in a production manifest.
REVIEW=("reserve-unverified|de0dd72e55.mp4|0.0|6.8|25|curves=master='0/0 0.07/0.055 0.5/0.5 1/1'|none")

# Build "[v0] … [v]" for the soften boxes. Each box blurs and darkens only its own (feather-padded) crop.
retouch_filter() { # $1 spec, $2 width, $3 height
  python3 - "$1" "$2" "$3" <<'PY'
import sys
spec, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
boxes = [b.split(':', 1)[1].split(',') for b in spec.split(';') if b.startswith('soft:')]
if not boxes: print('[v0]null[v]'); sys.exit()
feather = max(3, round(H / 60)); pad = feather * 3; parts = []; cur = 'v0'
for i, (x, y, w, h, blur, darken) in enumerate(boxes):
    bx0, by0 = int(float(x) * W), int(float(y) * H)
    bx1, by1 = int((float(x) + float(w)) * W), int((float(y) + float(h)) * H)
    x0, y0 = max(0, bx0 - pad), max(0, by0 - pad)
    x1, y1 = min(W, bx1 + pad), min(H, by1 + pad)
    cw, ch = (x1 - x0) // 2 * 2, (y1 - y0) // 2 * 2
    # Mask the box itself; a box touching the frame edge reaches that edge (no inset there).
    left, top = bx0 - x0, by0 - y0
    mw, mh = min(cw, bx1 - x0) - left, min(ch, by1 - y0) - top
    sigma = round(float(blur) * H / 1080, 1)
    nxt = 'v' if i == len(boxes) - 1 else f'r{i}'
    parts.append(f"[{cur}]split[b{i}][c{i}];[c{i}]crop={cw}:{ch}:{x0}:{y0},gblur=sigma={sigma},eq=brightness=-{darken}:saturation=0.85[blur{i}];"
                 f"color=c=black:s={cw}x{ch},drawbox=x={left}:y={top}:w={max(2, mw)}:h={max(2, mh)}:color=white:t=fill,gblur=sigma={feather * 2},format=gray[m{i}];"
                 f"[blur{i}][m{i}]alphamerge[p{i}];[b{i}][p{i}]overlay={x0}:{y0}:shortest=1[{nxt}]")
    cur = nxt
print(';'.join(parts))
PY
}

encode() { # id file start dur grade retouch width height outdir suffix codec [crf maxrate bufsize] ; FPS from caller
  local id=$1 file=$2 start=$3 dur=$4 grade=$5 retouch=$6 w=$7 h=$8 dir=$9 suffix=${10} codec=${11}
  set -- "$@" "" "" "" ""   # pad optional rate arguments
  local chain="[0:v]fps=${FPS},scale=${w}:${h}:flags=lanczos,${grade},format=yuv420p[v0]"
  chain="$chain;$(retouch_filter "$retouch" "$w" "$h")"
  local target="$dir/${id}-${suffix}"
  case "$codec" in
    vp9) ffmpeg -hide_banner -loglevel error -y -ss "$start" -t "$dur" -i "$RAW/$file" -filter_complex "$chain" -map "[v]" -an \
           -c:v libvpx-vp9 -crf 34 -b:v "${13:-4M}" -row-mt 1 -deadline good -cpu-used 2 -g $((FPS * 2)) "$target.webm" ;;
    h264) ffmpeg -hide_banner -loglevel error -y -ss "$start" -t "$dur" -i "$RAW/$file" -filter_complex "$chain" -map "[v]" -an \
           -c:v libx264 -preset slow -profile:v high -crf "${12:-23}" -maxrate "${13:-5M}" -bufsize "${14:-10M}" -g $((FPS * 2)) -movflags +faststart "$target.mp4" ;;
    poster) ffmpeg -hide_banner -loglevel error -y -ss "$start" -i "$RAW/$file" -filter_complex "$chain" -map "[v]" -frames:v 1 "/tmp/flux-poster-${id}.png" \
           && cwebp -quiet -size 140000 -pass 6 "/tmp/flux-poster-${id}.png" -o "$target.webp" ;;
  esac
}

record="$OUT/processing-record.json"
echo "{\"generated\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\", \"ffmpeg\": \"$(ffmpeg -version | head -1)\", \"scenes\": [" > "$record"
first=1
for line in "${SCENES[@]}" "${REVIEW[@]}"; do
  IFS='|' read -r id file start dur FPS grade retouch <<<"$line"
  dir="$OUT/web"; [[ "$id" == reserve* ]] && dir="$OUT/review"
  echo "→ $id ($file, ${start}s +${dur}s)"
  encode "$id" "$file" "$start" "$dur" "$grade" "$retouch" 1920 1080 "$dir" 1080 vp9 "" 4M
  encode "$id" "$file" "$start" "$dur" "$grade" "$retouch" 1920 1080 "$dir" 1080 h264 23 5M 10M
  encode "$id" "$file" "$start" "$dur" "$grade" "$retouch" 1280 720 "$dir" 720 h264 25 2500k 5M
  encode "$id" "$file" "$start" "$dur" "$grade" "$retouch" 1920 1080 "$dir" poster poster
  src_w=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$RAW/$file" | head -1)
  if [ "$WITH_4K" = "--with-4k" ] && [ "$src_w" -ge 3840 ]; then
    encode "$id" "$file" "$start" "$dur" "$grade" "$retouch" 3840 2160 "$OUT/4k" 2160 h264 22 16M 32M
  fi
  [ $first -eq 0 ] && echo "," >> "$record"; first=0
  printf '{"id": "%s", "source": "%s", "trimStart": %s, "duration": %s, "fps": %s, "grade": "%s", "retouch": "%s"}' \
    "$id" "$file" "$start" "$dur" "$FPS" "$(echo "$grade" | sed 's/"/\\"/g')" "$retouch" >> "$record"
done
echo "]}" >> "$record"
echo "Done. Record: $record"
