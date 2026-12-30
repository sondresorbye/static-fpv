#!/bin/bash
# look.sh "2:0.5,3,6 3:1,2" out.png : a few moments of several shots on one sheet, four at a time
cd "$(dirname "$0")"; rm -f out/t/*.png
echo $1 | tr ' ' '\n' | xargs -P4 -I{} bash -c 's={}; SHOT=${s%%:*} OPT="steps=8&rain=4000&ex=1.1" node render.mjs still ${s#*:} ${W:-640} ${N:-3} 2>&1 | grep -v "png\|slam"'
ls out/t/*.png | sort -V > out/t/l; n=$(wc -l < out/t/l); ffmpeg -v error -y $(sed 's/^/-i /' out/t/l) -filter_complex "$(for ((i=0;i<n;i++)); do printf "[$i]"; done)concat=n=$n:v=1,tile=${TC:-3}x$(((n+${TC:-3}-1)/${TC:-3}))" -frames:v 1 $2; cat out/t/l | tr '\n' ' '
