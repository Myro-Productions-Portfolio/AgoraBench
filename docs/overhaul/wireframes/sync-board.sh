#!/bin/bash
# Mirror the committed wireframe pages to the copy Nic views at localhost:4517.
# The board copy links ../layout.html where the repo links ../home-layout-v1.html.
# A board file newer than its repo file is never overwritten: it is reported instead.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/pages" && pwd)"
DST="${BOARD:-/private/tmp/claude-501/s/688704391058/scratchpad/design-board/pages}"
[ -d "$DST" ] || { echo "board folder missing: $DST" >&2; exit 1; }
copied=0; held=0
for f in "$SRC"/*; do
  [ -f "$f" ] || { echo "skipped folder: $(basename "$f")"; continue; }
  n=$(basename "$f")
  want=$(sed 's#\.\./home-layout-v1\.html#../layout.html#g' "$f"; printf x)
  if [ -f "$DST/$n" ]; then
    have=$(cat "$DST/$n"; printf x)
    [ "$want" = "$have" ] && continue
    if [ "$DST/$n" -nt "$f" ]; then echo "HELD (board copy is newer): $n"; held=$((held+1)); continue; fi
  fi
  printf '%s' "${want%x}" > "$DST/$n"; echo "synced: $n"; copied=$((copied+1))
done
echo "done: $copied synced, $held held"
[ "$held" -eq 0 ]
