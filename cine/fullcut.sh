#!/bin/bash
# All pieces from full.sh in out/full: puts them together with the static, the logo and the sound (out/sound.wav from cut.sh). Gives out/opening.mp4, 1920x804
cd "$(dirname "$0")"; F=out/full; o=out/fullcut; mkdir -p $o out/s24 out/s25; : > $o/l
need=$(node edit.mjs jobs | while read s a b; do [ -f $F/${s}_$(printf %04d $a).mp4 ] || echo "$s $a $b"; done); [ "$need" ] && { echo "not there yet:"; echo "$need"; exit 1; }
png(){ mkdir -p out/f$1; for f in $F/$1_*.mp4; do a=$(basename $f .mp4); a=$((10#${a#*_})); ffmpeg -nostdin -v error -y -i $f -start_number $a out/f$1/%04d.png; done; }; png 24; png 25; PRE=f node static.mjs 1920 || exit 1
E="-c:v libx264 -crf 9 -preset medium -pix_fmt yuv420p -an"; k=0
while read s from n at; do case $s in
snow|title|boot) k=$((k+1)); ffmpeg -nostdin -v error -y -framerate 24 -i out/f$s/%04d.png -frames:v $n $E $o/$k.mp4; echo "file $k.mp4" >> $o/l;;
25) k=$((k+1)); cp out/f25x/*.png out/f25/; ffmpeg -nostdin -v error -y -framerate 24 -i out/f25/%04d.png -frames:v $n $E $o/$k.mp4; echo "file $k.mp4" >> $o/l;;
*) for f in $F/${s}_*.mp4; do echo "file ../full/$(basename $f)" >> $o/l; done;; esac; done < <(node edit.mjs list)
# The sound: one fixed gain to -12 LUFS and a limiter for the tops alone, so the calm start stays calm aac_pns 0: with it on, the packing itself makes peaks over full
# two passes, so the size is known: 4900k and sound is about 39 MB. RATE=... for another
V="-c:v libx264 -b:v ${RATE:-4900k} -maxrate 12M -bufsize 16M -preset slow -pix_fmt yuv420p -passlogfile $o/two"
ffmpeg -nostdin -v error -y -f concat -safe 0 -i $o/l $V -pass 1 -an -f null - && ffmpeg -nostdin -v error -y -f concat -safe 0 -i $o/l -i out/sound.wav -af "volume=0.3dB,aresample=192000,alimiter=limit=0.8:level=0:attack=1:release=60" -ar 48000 $V -pass 2 -movflags +faststart -c:a aac -aac_pns 0 -b:a 256k -shortest out/opening.mp4; ls -la out/opening.mp4; ffprobe -v error -show_entries stream=nb_frames,duration,width,height -of csv=p=0 out/opening.mp4
