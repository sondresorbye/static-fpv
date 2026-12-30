#!/bin/bash
# rough.sh [shots, with commas] [w] [samples] : the pictures of these shots (all without a name), four at a time, into out/s20, out/s1 ... What is there is kept
# On several machines: give each its own shots. node edit.mjs jobs prints the ranges.
cd "$(dirname "$0")"; node edit.mjs jobs $1 | xargs -P4 -L1 bash -c 'SHOT=$0 DIR=s$0 OPT="steps=${STEPS:-10}&rain=4500&ex=1.1" node render.mjs film '${2:-640}' '${3:-3}' $1 $2 2>&1 | grep -v "png\|slam"'
