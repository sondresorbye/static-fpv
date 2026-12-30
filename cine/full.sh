#!/bin/bash
# The film in full quality, on several machines. ./full.sh 1 4  is machine 1 of 4: four pieces at a time, 1920x804, N part-pictures (default 16: beside 24 no difference to see, and an hour less)
# Every piece (at most half a second) becomes out/full/<shot>_<from>.mp4, with very little loss. A piece that is there is kept, so it can be started again.
# ./full.sh 1 4 b  is the second round: shots 2 and 7 again, in out/fullb, never mixed with the first. c: shots 17 and 25
# LIST=1 ./full.sh 1 4  only prints the pieces. When all are in one folder: ./fullcut.sh
cd "$(dirname "$0")"; me=${1:-1}; of=${2:-1}; export N=${N:-16} ME=$me SET=$3; mkdir -p out/full$SET; case $SET in b) only=2,7;; c) only=17,25;; *) only=;; esac
job(){ s=$1 a=$2 b=$3 f=out/full$SET/${1}_$(printf %04d $2).mp4; [ -f $f ] && exit 0
SHOT=$s DIR=full${SET}_$s OPT="steps=24&rain=9000&ex=1.1" node render.mjs film 1920 $N $a $b > out/full$SET/${s}_$a.log 2>&1
[ $(for i in $(seq $a $((b-1))); do ls out/full${SET}_$s/$(printf %04d $i).png; done 2>/dev/null | wc -l) = $((b-a)) ] || { echo "MISSING $s $a $b"; exit 0; }
ffmpeg -nostdin -v error -y -framerate 24 -start_number $a -i out/full${SET}_$s/%04d.png -frames:v $((b-a)) -c:v libx264 -crf 14 -preset medium -pix_fmt yuv420p $f.tmp.mp4 && mv $f.tmp.mp4 $f && echo "done $s $a $b $(date +%H:%M)" && { [ -z "$SAVE" ] || ./save.sh $ME $SET; }; }; export -f job
node edit.mjs jobs $only | sort -s -k1,1n | awk '{print $3-$2, $0}' | sort -s -k1,1nr | cut -d' ' -f2- | awk -v m=$me -v o=$of '{i=(NR-1)%(2*o); if((i<o?i:2*o-1-i)==m-1) print}' | if [ "$LIST" ]; then cat; else xargs -P${P:-4} -L1 bash -c 'job $0 $1 $2'; fi
