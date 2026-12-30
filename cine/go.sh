#!/bin/bash
# go.sh <machine 1..4>: one machine's part of the full film, all of it: installs, fetches what is saved and what the film is drawn from, draws, saves every piece at once.
# The same line starts it again, here or on a fresh machine: what is done is kept. Only one at a time on a machine.
cd "$(dirname "$0")"; me=$1; case $me in 1|2|3|4) ;; *) echo "go.sh 1, 2, 3 or 4"; exit 1;; esac; mkdir -p out/full; exec 8> /tmp/intro2-draw.lock; flock -n 8 || { echo "a job is drawing on this machine already"; exit 1; }
command -v ffmpeg > /dev/null || { (apt-get update && apt-get install -y ffmpeg) > out/apt.log 2>&1; command -v ffmpeg > /dev/null || { echo "no ffmpeg, see out/apt.log"; exit 1; }; }
[ -d ../node_modules/three ] || (cd .. && npm ci --no-audit --no-fund) || exit 1
[ -f assets/.whole ] || { git fetch -q --depth 1 origin media/assets && mkdir -p assets && git -C .. archive FETCH_HEAD | tar -x -C assets && touch assets/.whole; } || exit 1
if git fetch -q origin media/intro2-full-$me 2> /dev/null; then git update-ref refs/full/$me FETCH_HEAD; git -C .. archive FETCH_HEAD | tar -x --skip-old-files -C out/full; fi
for try in 1 2 3; do SAVE=1 ./full.sh $me 4; left=$(LIST=1 ./full.sh $me 4 | while read s a b; do [ -f out/full/${s}_$(printf %04d $a).mp4 ] || echo $s $a; done | wc -l); [ $left = 0 ] && break; echo "$left pieces missing, once more"; done
./save.sh $me; [ $left = 0 ] && [ ! -f out/unsent ] && echo "MACHINE $me IS DONE" || { echo "MACHINE $me IS NOT WHOLE: $left missing"; exit 1; }
