#!/bin/bash
# OLD=old film, MUSIC=wav, LINE=Bram's new line, CABLE=Odell's new line: ./cut.sh  gives out/rough-film-4.mp4. The order is in edit.mjs
cd "$(dirname "$0")"; o=out/cut; rm -rf $o; mkdir -p $o; V="scale=960:402,setsar=1,fps=24,format=yuv420p"; E="-c:v libx264 -crf 16 -preset medium -an"; k=0; node static.mjs ${SW:-960} || exit 1
while read s from n at; do k=$((k+1)); f=$o/$k.mp4; echo "file $k.mp4" >> $o/l
case $s in
*) ffmpeg -nostdin -v error -y -framerate 24 -start_number $from -i out/s$s/%04d.png -frames:v $n -vf "$V" $E $f;;
esac; if [ $s = 25 ]; then ffmpeg -nostdin -v error -y -i $f -framerate 24 -i out/s25x/%04d.png -filter_complex "[1]$V[a];[0][a]overlay=eof_action=pass,format=yuv420p" -frames:v $n $E $o/x.mp4 && mv $o/x.mp4 $f; fi; m=$(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 $f </dev/null); [ "$m" = "$n" ] || echo "shot $s has $m pictures, not $n"
done < <(node edit.mjs list)
python3 sound.py out/sound.wav $OLD ../voice/ "" $MUSIC $LINE $CABLE
ffmpeg -nostdin -v error -y -f concat -i $o/l -i out/sound.wav -af loudnorm=I=-14:TP=-1.5:LRA=16 -ar 48000 -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k -shortest out/rough-film-4.mp4; ffprobe -v error -show_entries stream=nb_frames,duration -of csv=p=0 out/rough-film-4.mp4
