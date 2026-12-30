# How often a pilot gets silver and gold, from what TALLY=1 wrote:  TALLY=1 node tower/pilot.mjs whole knows n=20 2>t.txt; python3 medaltally.py t.txt
# Only whole missions: a flight that ends in a failure counts as not won, for these pilots do not go on from the checkpoint.
import sys,re
L={m[0]:tuple(map(float,m[1:])) for m in re.findall(r"^  (\w+): \{ silver: \{ t: ([\d.]+), lost: (\d+) \}, gold: \{ t: ([\d.]+), lost: (\d+)",open('../src/medals.js').read(),re.M)}
for f in sys.argv[1:]:
    R=[l.split() for l in open(f) if l.startswith('TALLY')]
    if not R: print(f,'nothing counted');continue
    m=R[0][1];k=max(map(len,R));W=sorted((float(r[3]),int(r[4])) for r in R if r[2]=='ok' and len(r)==k);a,b,c,d=L[m]
    print(m,'counted',len(R),'won',len(W),'silver or better',sum(t<=a and l<=b for t,l in W),'gold',sum(t<=c and l<=d for t,l in W),W)
