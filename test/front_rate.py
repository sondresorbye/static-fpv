# How often a part of The Front Line is won by the scripted pilot in ACRO (frontpilot.js). SEED=1 to 4 gives other flights, 240 are needed to see 5 points.
#   python3 front_rate.py [attack dig duel waits hunt] n=60 [lv=1] [pi='weave:1,miss:.6,late:.28']
# The duel, waits and hunt: with JOBS=1 only. Nightjar remembers from one flight to the next, and with several games at once the same version gives 12 to 15 of 30.
import sys,collections,simlib;simlib.nodraw()
from lib import *
import camp
A=sys.argv[1:];o=dict(x.split('=',1) for x in A if '=' in x);n=int(o.get('n',60));parts=[x for x in A if '=' not in x] or ['attack']
def open_(p):
    b,g=page(p,320,200,init=camp.MOCK);g.evaluate(camp.BOT);g.evaluate("window.PI={weave:1,%s};0"%o.get('pi',''));g.evaluate(open('frontpilot.js').read());g.evaluate("G.snd.start=()=>{};G.set.mode='acro';0");return b,g
FLY="""([b,lv])=>{G.set.danger=lv;window.MEM??=JSON.stringify(G.camp.mem.d);G.camp.mem.d=JSON.parse(MEM);G.camp.mem.d.at=null;G.camp.from={id:'front',beat:b,m:{}};G.start('front');const S=G.story,s0=G.sent;let n=0;
 while(n<60*300&&!S.failed&&!S.over&&S.beat.id===b&&G.state==='fly'){pilot();step();n++}
 return {ok:+(!S.failed&&n<60*300&&(S.beat.id!==b||!!S.over)),pause:+(G.state==='pause'),why:S.failed?Object.keys(S.fails)[0]:n<18000?'':'time',t:n/60,sent:G.sent-s0,men:G.units.men.filter(m=>!m.own&&!m.alive).length}}"""
bad=0
for b,R in simlib.rounds(open_,lambda g,j:g.evaluate(FLY,[j[0],float(o.get('lv',1))]),parts,n):
    p=sum(r['pause'] for r in R)
    if p: bad=1;print(f'FAIL front {b}: {p} of {n} flights ended in a pause, so nobody flew them. Did the radio fall out?',flush=True);continue
    ok=[r for r in R if r['ok']];print(f"front {b:8s} {len(ok)}/{n}  time {sum(r['t'] for r in R)/n:.0f} s  drones {sum(r['sent'] for r in R)/n:.1f}  men {sum(r['men'] for r in R)/n:.1f}  lost {dict(collections.Counter(r['why'] for r in R if not r['ok']))}",flush=True)
sys.exit(bad)
