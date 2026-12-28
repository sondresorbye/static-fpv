# Measures how dangerous enemy fire is: simulated passes per setting, and the forest ceiling.
# Usage: python3 fire.py [trials, default 60] [rounds flown by the bot per mission and setting, default 0]. The drone follows a fixed path; soldiers, vehicles, hits and losses are the real game code.
from lib import *
import sys
N=int(sys.argv[1]) if len(sys.argv)>1 else 60
FLOWN=int(sys.argv[2]) if len(sys.argv)>2 else 0
ns={};exec(open('play.py').read().split('with sync_playwright')[0],ns)
NB='window.nb='+open('new.py').read().split('window.nb=')[1].split('"""')[0].replace('v:17,','v:17,near:1,')
FLY="""window.fly=(m,d)=>{G.set.danger=d;G.start(m);const L={},h=G.droneHit;let hits=0;G.droneHit=function(){const v=G.vidHit;G.vidHit=0;h.call(G);if(G.vidHit===1)hits++;else G.vidHit=v;};
 for(let i=0;i<24000&&G.state==='fly';i++){if(G.aim)0;else G.units.hitChance=d*(G.m.hit??1);nb();step();if(G.lost&&!G.lost.seen){G.lost.seen=1;const w=G.lost.why;L[w]=(L[w]||0)+1}}
 delete G.droneHit;return [G.result&&G.result.win?1:0,G.sent,hits,L.shot||0,G.t]};0"""
JS="""
G.snd.start=()=>{};
// one trial: path(t) gives position and velocity relative to the squad. Returns [hits, time of first hit, time shot down].
window.trial=(danger,make,path,T)=>{G.set.danger=danger;G.start('free','strike');const U=G.units,w=G.world,X=20+(Math.random()-.5)*160,Z=250+Math.random()*70;U.clear();make(U,X,Z);
 const q=G.q,o={hits:0,first:null,down:null};let last=0;U.onhit=()=>{const h=G.vidHit;G.vidHit=0;G.droneHit();if(G.vidHit===1){o.hits++;o.first??=t;}else G.vidHit=h;};
 let t=0;for(;t<T;t+=1/60){const s=path(t),x=X+s[0],z=Z+s[2];q.p=[x,w.height(x,z)+s[1],z];q.v=s.slice(3);G.t+=1/60;if(G.aim)G.aim();else U.hitChance=danger;U.update(1/60,{active:true,p:q.p,v:q.v});U.shots.length=0;if(U.near)U.near=0;if(q.dead){o.down=t;break;}}
 U.onhit=()=>G.droneHit();return o;};
const squad=(U,x,z)=>{for(let i=0;i<5;i++)U.man(x+(Math.random()-.5)*14,z+(Math.random()-.5)*14)},ifv=(U,x,z)=>U.vehicle('ifv',x,z,0);
const pass=(v,h,off=15)=>[t=>[off,h,130-v*t,0,0,-v],260/v],weave=(v,h)=>[t=>[15+7*Math.sin(t*2.2),h,130-v*t,15.4*Math.cos(t*2.2),0,-v],260/v];
const hover=[t=>[Math.sqrt(1600-225),15,0,0,0,0],20],run=v=>[t=>{const d=120-v*t;return[0,2+Math.min(12,d*.25),d,0,d<48?-v*.25:0,-v]},118/v];
window.CASES={'Hover 40 m':[squad,...hover],'Rett forbi 12 m/s':[squad,...pass(12,12)],'Fort forbi 25 m/s':[squad,...pass(25,6)],'Fort, svinger 20 m/s':[squad,...weave(20,6)],'Rett angrep 12 m/s':[squad,...run(12)],'Rett angrep 22 m/s':[squad,...run(22)],'Panservogn, hover 40 m':[ifv,...hover],'Panservogn, 25 m/s':[ifv,...pass(25,6)],'Panservogn, angrep 22':[ifv,...run(22)]};
window.many=(c,danger,n)=>{const a=[],[mk,p,T]=CASES[c];for(let i=0;i<n;i++)a.push(trial(danger,mk,p,T));return a};
// forest: path(t) gives height over the ground reference used by the ceiling
window.high=(danger,hold,T)=>{G.set.danger=danger;G.start('forest');const U=G.units,w=G.world,q=G.q,o={hits:0,first:null,down:null};U.clear();const C=G.m.ceiling,h=G.droneHit;let t=0,a=0;
 G.droneHit=function(){const v=G.vidHit;G.vidHit=0;h.call(G);if(G.vidHit===1){o.hits++;o.first??=t;}else G.vidHit=v;};G.flown=5;
 for(;t<T;t+=1/60){const y=t<1?C-6+8*t:t<1+hold?C+4:Math.max(4,C+4-8*(t-1-hold)),x=600+Math.sin(t*.3)*40,z=250;const b=w.base;q.p=[x,Math.max(b(x,z),b(x+25,z),b(x-25,z),b(x,z+25),b(x,z-25))+y,z];q.v=[0,0,0];G.t+=1/60;G.beepT-=1/60;if(G.aim)G.aim();G.ceiling(1/60);if(y>C)a+=1/60;if(q.dead){o.down=a;break;}}
 delete G.droneHit;o.over=a;return o;};
window.manyHigh=(d,hold,T,n)=>{const a=[];for(let i=0;i<n;i++)a.push(high(d,hold,T));return a};0
"""
med=lambda a:sorted(a)[len(a)//2] if a else None
f=lambda v:'  -  ' if v is None else f'{v:5.1f}'
def row(name,a):
    d=[o['down'] for o in a if o['down'] is not None];n=len(a)
    print(f"{name:26s} {sum(o['hits'] for o in a)/n:6.2f} {100*sum(o['hits']>0 for o in a)/n:7.0f} % {100*len(d)/n:7.0f} % {f(med([o['first'] for o in a if o['first'] is not None]))} s {f(med(d))} s {f(min(d) if d else None)} s {f(max(d) if d else None)} s")
HEAD=f"{'':26s} {'treff':>6s} {'skadet':>9s} {'nedskutt':>9s} {'1.treff':>7s} {'ned med':>7s} {'ned min':>7s} {'ned maks':>8s}"
if __name__=='__main__':
    with sync_playwright() as p:
        b,g=page(p,320,200,init=ns['MOCK']);g.evaluate(JS)
        for d,n in [(0,'Treffer aldri'),(.5,'Lav'),(1,'Normal'),(2,'Høy')]:
            print(f'\n{n}, {N} forsøk per rad');print(HEAD)
            for c in g.evaluate('Object.keys(CASES)'): row(c,g.evaluate(f"many({c!r},{d},{N})"))
        print(f'\nSkogen, taket ({g.evaluate("(G.start(\'forest\'),G.m.ceiling)")} m), {N} forsøk per rad, tid = sekunder over taket');print(HEAD)
        for d,n in [(.5,'Lav'),(1,'Normal'),(2,'Høy'),(0,'Treffer aldri')]:
            for h in [2,4,5,6]: row(f'{n}: {h} s oppe',g.evaluate(f"manyHigh({d},{h},{h}+10,{N})"))
            row(f'{n}: blir oppe',g.evaluate(f"manyHigh({d},99,30,{N})"))
        if FLOWN:
            g.evaluate(ns['BOT'].replace('[0,15,30,50,75]','(o.near?[0,6,12,18]:[0,15,30,50,75])'));g.evaluate(NB);g.evaluate(FLY)
            print(f'\nHele oppdrag fløyet av boten, {FLOWN} runder per rad')
            for m in ['storm','forest']:
                for d,n in [(0,'Treffer aldri'),(.5,'Lav'),(1,'Normal'),(2,'Høy')]:
                    a=[g.evaluate(f"fly('{m}',{d})") for _ in range(FLOWN)];S=sum(r[1] for r in a)
                    print(f"{m:7s} {n:14s} vunnet {sum(r[0] for r in a)} av {FLOWN}, droner {S}, treff {sum(r[2] for r in a)}, skutt ned {sum(r[3] for r in a)} ({100*sum(r[3] for r in a)/S:.0f} %), tid {sum(r[4] for r in a)/FLOWN:.0f} s",flush=True)
        b.close()
