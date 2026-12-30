#!/bin/bash
# the pairs: before from BASE (0.9.0), after from the build in DIST. PICK=1,5 only some
set -e
cd "$(dirname "$0")"; B=${BASE:-/tmp/look/base}; O=$PWD/tmp/pairs_$(basename "$DIST"); A=$PWD/tmp/pairs_before
export RES=1080 JOBS=1 HIGH=high
R=$ROOT; ROOT=/home/user/static-fpv DIST=$B node pair_shots.mjs $A "$PICK"
ROOT=$R node pair_shots.mjs $O "$PICK"
mkdir -p pairs; python3 pairs.py $A $O pairs
