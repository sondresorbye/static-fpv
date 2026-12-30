#!/bin/bash
# save.sh <machine>: puts every finished piece, and one still of each, on the branch media/intro2-full-<machine>. go.sh and full.sh call it after each piece
cd "$(dirname "$0")"; me=$1 D=out/full$2 in=${2:+$2/}; B=media/intro2-full-$me; exec 9> out/save.lock; flock 9; export GIT_INDEX_FILE=$PWD/$D.index; rm -f $GIT_INDEX_FILE; [ "$in" ] && git rev-parse -q --verify refs/full/$me > /dev/null && git read-tree refs/full/$me # the second round lies in a folder of its own beside the first
for f in $D/[0-9]*_[0-9][0-9][0-9][0-9].mp4; do [ -f $f ] || continue; j=${f%.mp4}.jpg; [ -f $j ] || ffmpeg -nostdin -v error -y -i $f -vf "select=eq(n\,5)" -frames:v 1 -q:v 3 $j; for x in $f $j; do [ -f $x ] && git -C .. update-index --add --cacheinfo 100644,$(git hash-object -w --no-filters $x),$in$(basename $x); done; done
P=$(git rev-parse -q --verify refs/full/$me); T=$(git write-tree); [ "$P" ] && [ "$(git rev-parse $P^{tree})" = $T ] && [ ! -f $D.unsent ] && exit 0
C=$(git commit-tree $T ${P:+-p $P} -m "Pieces of the opening from machine $me" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01TF4LA3shuP4xasQoMJkbwA") && git update-ref refs/full/$me $C; touch $D.unsent
for i in 2 4 8 16; do git push -q origin refs/full/$me:refs/heads/$B 2> out/push.log && { rm -f $D.unsent; echo "saved $(git ls-tree --full-tree --name-only $C $in | grep -c mp4) pieces on $B${in:+ in $in}"; exit 0; }; sleep $i; done; echo "NOT SENT, tried again after the next piece: $(tail -1 out/push.log)"
