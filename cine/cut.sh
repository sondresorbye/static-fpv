#!/bin/bash
# cut.sh old_film.mp4 : the shots with sound. TITLE and MUSIC are files, out/rough-film.mp4. The truck comes from the old film, with a red dot put in where the hunter will be
cd "$(dirname "$0")"; o=out/cut; mkdir -p $o; V="scale=960:402,setsar=1,fps=24,format=yuv420p"; E="-c:v libx264 -crf 17 -preset medium -an"
ffmpeg -v error -y -framerate 24 -i ${ONE:-out/s1/%04d.png} -vf "$V" -frames:v 210 $E $o/1.mp4
for s in 2 3 4 5 6 7 8 9 12 13; do ffmpeg -v error -y -framerate 24 -i out/s$s/%04d.png -vf "$V" $E $o/$s.mp4; done
ffmpeg -v error -y -f lavfi -i color=black:s=960x402:r=24:d=0.12 -loop 1 -framerate 24 -t 2.38 -i $TITLE -filter_complex "[1]scale=1100:-2,crop=960:402,format=yuv420p,fps=24,setsar=1[a];[0]format=yuv420p,setsar=1[b];[b][a]concat=n=2,trim=end_frame=60" $E $o/10.mp4
ffmpeg -v error -y -i $1 -filter_complex "[0]split=3[a][b][c];[a]trim=51:53,setpts=PTS-STARTPTS[a];[b]trim=59.2:60.9,setpts=PTS-STARTPTS[b];[c]trim=62.05:66.35,setpts=PTS-STARTPTS[c];[a][b][c]concat=n=3,crop=960:402:0:36,fps=24[v];color=c=0xff2a18:s=30x30:r=24:d=8,format=rgba,geq=r=255:g=60:b=40:a='255*lt(hypot(X-15,Y-15),4.5)+190*between(hypot(X-15,Y-15),4.5,15)*(1-hypot(X-15,Y-15)/15)'[d];[v][d]overlay=x='610+40*(t-3.7)+6*sin(t*5)':y='34+5*sin(t*3)':enable='between(t,3.72,5.4)+between(t,1.99,2.6)',setsar=1,format=yuv420p" -t 8 $E $o/11.mp4
for s in 1 2 3 4 12 5 13 6 7 8 9 10 11; do echo "file $s.mp4"; done > $o/l
python3 sound.py out/sound.wav $1 ../voice/ "51,2,52.333;59.2,1.7,54.333;62.05,4.3,56.033" $MUSIC
ffmpeg -v error -y -f concat -i $o/l -i out/sound.wav -af loudnorm=I=-15:TP=-1.5:LRA=14 -ar 48000 -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k -shortest out/rough-film.mp4; ffprobe -v error -show_entries stream=nb_frames,duration -of csv=p=0 out/rough-film.mp4
