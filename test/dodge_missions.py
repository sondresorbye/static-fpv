# Whole missions flown by the bot. It flies straight at the target, or with a simple weave on the way in.
# Usage: python3 dodge_missions.py [rounds, default 4] [missions] [settings, default 1]
import simlib
if __name__=='__main__': simlib.nodraw()
from lib import *
import sys
ns={};exec(open('play.py').read().split('with sync_playwright')[0],ns)
BOT=ns['BOT'].replace('[0,15,30,50,75]','(o.near?[0,6,12,18]:[0,15,30,50,75])').replace("P.axes=[rol,","P.axes=[cl(rol+(window.WV&&d>(o.free||45)?.75*(Math.floor(G.t/.6)%2?1:-1):0),-1,1),")
NB='window.nb='+open('new.py').read().split('window.nb=')[1].split('"""')[0].replace('v:17,','v:17,near:1,')
MORE="""
window.near3=(l)=>l.filter(v=>v.alive).sort((a,b)=>b.z-a.z)[0];
window.PILOT={storm:()=>nb(),forest:()=>nb(),convoy:()=>{const a=near3(G.trucks);if(a){const k=a.v*(Math.hypot(a.x-G.q.p[0],a.z-G.q.p[2])/20);bot([a.x+Math.sin(a.yaw)*k,a.y+1.6,a.z+Math.cos(a.yaw)*k],{v:25,agl:16,dive:55})}},
 jammer:()=>{const u=G.jam.alive?G.jam:G.tank;bot([u.x,u.y+(u===G.tank?2.2:2),u.z],{v:25,agl:12,dive:50})},
 recon:()=>{const m=G.marks.filter(m=>!m.marked).sort((a,b)=>Math.hypot(a.x-G.q.p[0],a.z-G.q.p[2])-Math.hypot(b.x-G.q.p[0],b.z-G.q.p[2]))[0];if(m)bot([m.x,m.y+18,m.z],{hold:75,agl:42,v:26,dive:80});else bot([G.base.x,G.world.height(G.base.x,G.base.z)+9,G.base.z],{hold:30,dive:40,v:26})}};
window.full=(m,d)=>{G.set.danger=d;G.start(m);const L={};for(let i=0;i<40000&&G.state==='fly';i++){PILOT[m]();step();if(G.lost&&!G.lost.seen){G.lost.seen=1;const w=G.lost.why+(G.lost.boom?'*':'');L[w]=(L[w]||0)+1}}const s=(G.threats||{}).stat||{};return [G.result&&G.result.win?1:0,G.sent,G.hits,JSON.stringify(L),Math.round(G.t),(G.result||{}).why||'',JSON.stringify(s)]};0"""
if __name__=='__main__':
    N=int(sys.argv[1]) if len(sys.argv)>1 else 4
    M=sys.argv[2].split(',') if len(sys.argv)>2 else ['storm','forest','convoy']
    D=[float(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else [1]
    def ready(p):
        b,g=page(p,320,200,init=ns['MOCK']);g.evaluate(BOT);g.evaluate(NB);g.evaluate(MORE);return b,g
    with sync_playwright() as p:
        for (m,d,w),a in simlib.rounds(ready,lambda g,j:g.evaluate(f"(window.WV={j[0][2]},full('{j[0][0]}',{j[0][1]}))"),[(m,d,w) for m in M for d in D for w in [0,1]],N,p):
            print(f"{m:7s} {d:3} {'svinger' if w else 'rett   '} vunnet {sum(r[0] for r in a)} av {N}, droner {sum(r[1] for r in a)/N:.1f}, treff {sum(r[2] for r in a)/N:.1f}, tid {sum(r[4] for r in a)/N:.0f} s, tap {a[0][3]} {a[0][5]} {a[0][6]}",flush=True)
