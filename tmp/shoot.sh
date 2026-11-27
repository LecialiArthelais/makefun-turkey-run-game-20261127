#!/bin/bash
# Shoot 4 staged screenshots via headless Chromium + local server.
# Usage: ./shoot.sh [outdir] [shot...]  (default outdir repo/screenshots, all 4 shots)
set -e
REPO=~/workspace/makefun/turkey-run-game-20261127/repo
OUT=${1:-$REPO/screenshots}
shift || true
CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome
mkdir -p "$OUT"
cd "$REPO"
PORT=8091 node serve.ts --port 8091 > "$REPO/tmp/serve.log" 2>&1 &
SRV=$!
trap "kill $SRV 2>/dev/null || true" EXIT
sleep 1
SHOTS=${*:-title run chase escaped}
i=0
for s in $SHOTS; do
  i=$((i+1))
  "$CHROME" --headless=new --disable-gpu --no-sandbox --window-size=1280,720 \
    --hide-scrollbars --virtual-time-budget=10000 \
    --screenshot="$OUT/$i-$s.png" \
    "http://localhost:8091/index.html?shot=$s&seed=7" > /dev/null 2>&1
done
kill $SRV 2>/dev/null || true
# PNG -> JPEG q88 + 768px check versions (PIL).
# The 768px versions are QA artefacts only: they live in tmp/ (never in
# screenshots/), because buildDossier counts every file in screenshots/
# against the 4-screenshot cap and would refuse the entry.
python3 - "$OUT" "$REPO/tmp" <<'EOF'
import sys, os
from PIL import Image
out, tmp = sys.argv[1], sys.argv[2]
for png in sorted(os.listdir(out)):
    if not png.endswith('.png'):
        continue
    stem = png[:-4]
    img = Image.open(os.path.join(out, png)).convert('RGB')
    img.save(os.path.join(out, stem + '.jpg'), quality=88)
    img.resize((768, 432), Image.LANCZOS).save(os.path.join(tmp, stem + '-768.jpg'), quality=88)
    os.remove(os.path.join(out, png))
    print(stem + '.jpg', os.path.getsize(os.path.join(out, stem + '.jpg')), 'bytes')
EOF
ls -la "$OUT"
