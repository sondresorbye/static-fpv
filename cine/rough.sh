#!/bin/bash
# rough.sh "2 3 4" [w] [samples] : the pictures of these shots, four at a time, into out/s2, out/s3 ... What is there is kept
cd "$(dirname "$0")"
for s in $1; do case $s in 1) n=210;; 2|3|5|7|12) n=90;; 4) n=45;; 6) n=135;; 13) n=68;; 8) n=156;; 9) n=132;; esac; for ((a=0;a<n;a+=24)); do echo "$s $a $((a+24<n?a+24:n))"; done; done |
xargs -P4 -L1 bash -c 'SHOT=$0 DIR=s$0 OPT="steps=9&rain=4500&ex=1.1" node render.mjs film '${2:-640}' '${3:-4}' $1 $2 2>&1 | grep -v "png\|slam"'
