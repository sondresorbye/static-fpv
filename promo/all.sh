#!/bin/bash
# all the cuts, one browser each: a browser draws everything in one process, so four at a time is four times as fast. all.sh [cut ...]
cd "$(dirname "$0")"
[ $# = 0 ] && set -- $(node -e 'console.log(JSON.parse(require("fs").readFileSync("cut.json"))[process.env.FILM==="stand"?"stand":"lie"].filter(c=>c.shot).map(c=>c.id).join(" "))')
printf '%s\n' "$@" | xargs -P ${JOBS:-4} -I{} node film.mjs shot {}
