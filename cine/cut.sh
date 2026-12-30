#!/bin/bash
# OLD=old film, TITLE=picture of the title, MUSIC=wav, LINE=Bram's new line, CABLE=Odell's new line: ./cut.sh  gives out/rough-film-3.mp4. The order is in edit.mjs
cd "$(dirname "$0")"; o=out/cut; rm -rf $o; mkdir -p $o; V="scale=960:402,setsar=1,fps=24,format=yuv420p"; E="-c:v libx264 -crf 16 -preset medium -an"; k=0
while read s from n at; do k=$((k+1)); f=$o/$k.mp4; echo "file $k.mp4" >> $o/l
case $s in
words) ffmpeg -nostdin -v error -y -f lavfi -i color=black:s=960x402:r=24 -frames:v $n -vf "drawtext=text='It doesn’t hunt drones. It hunts pilots.':fontcolor=0xf2efe8:fontsize=24:x=(w-tw)/2:y=(h-th)/2:alpha='min(1,max(0,(t-0.15)*4))*min(1,max(0,(2.15-t)*8))',format=yuv420p" $E $f;;
title) ffmpeg -nostdin -v error -y -loop 1 -framerate 24 -i $TITLE -frames:v $n -vf "scale=1100:-2,crop=960:402,$V" $E $f;;
boot) ffmpeg -nostdin -v error -y -f lavfi -i "nullsrc=s=320x134:r=24,geq=lum='16+(random(1)*215)*(between(T,1.4,1.5)*0.5+gte(T,1.75)*min(1,(T-1.75)*1.6))':cb=128:cr=128,scale=960:402:flags=neighbor,setsar=1,format=yuv420p" -frames:v $n $E $f;;
*) ffmpeg -nostdin -v error -y -framerate 24 -start_number $from -i out/s$s/%04d.png -frames:v $n -vf "$V" $E $f;;
esac; m=$(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 $f </dev/null); [ "$m" = "$n" ] || echo "shot $s has $m pictures, not $n"
done < <(node edit.mjs list)
python3 sound.py out/sound.wav $OLD ../voice/ "" $MUSIC $LINE $CABLE
ffmpeg -nostdin -v error -y -f concat -i $o/l -i out/sound.wav -af loudnorm=I=-14:TP=-1.5:LRA=16 -ar 48000 -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k -shortest out/rough-film-3.mp4; ffprobe -v error -show_entries stream=nb_frames,duration -of csv=p=0 out/rough-film-3.mp4
