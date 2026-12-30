#!/bin/bash
# The whole film from one build, with one command. It can be stopped and started again: what is made already is kept.
#   ROOT=<worktree> bash /tmp/look/film/run.sh draft     960x540, 10 pictures a second   -> draft.mp4 and sheet.jpg
#   ROOT=<worktree> bash /tmp/look/film/run.sh film      1920x1080, 30 pictures a second -> film.mp4 and film_sheet.jpg
#   ROOT=<worktree> bash /tmp/look/film/run.sh pairs     the pictures before and after   -> pairs/
# NEW=1 throws away what is made from before (use it when the build is another one). Built game: DIST, or it is built here from ROOT.
set -e
H=$(cd "$(dirname "$0")" && pwd); cd "$H"
export ROOT=${ROOT:?say which worktree: ROOT=...}
if [ -z "$DIST" ]; then
  K=$(cd "$ROOT" && { git rev-parse HEAD; git diff HEAD -- src build.mjs; } | sha1sum | cut -c1-10); export DIST=$H/build/$K
  [ -f "$DIST/static.html" ] || { mkdir -p "$DIST"; (cd "$ROOT" && OUT=$DIST node build.mjs); }
fi
K=$(basename "$DIST"); WHAT=${1:-draft}
if [ "$WHAT" = pairs ]; then exec bash pairs.sh; fi
if [ "$WHAT" = draft ]; then export W=960 FPS=10 FAST=1; else export W=1920 FPS=30; fi
export OUT=$H/tmp/${WHAT}_$K; [ -n "$NEW" ] && rm -rf "$OUT"; mkdir -p "$OUT"
S=$(sed -n '/window.FILM/,$p' shots.js | grep -o "\['[a-z0-9]*'" | tr -d "['")
for s in $S; do
  [ -f "$OUT/$s.f32" ] || node film.mjs sound $s
  n=0; until node film.mjs shot $s; do n=$((n + 1)); [ $n -gt 3 ] && exit 1; echo "again: $s"; sleep 5; done
done
if [ "$WHAT" = draft ]; then python3 cut.py "$OUT" 10 "$H/draft.mp4" "$H/sheet.jpg"; else python3 cut.py "$OUT" 30 "$H/film.mp4" "$H/film_sheet.jpg"; fi
