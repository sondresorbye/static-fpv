# What is at stake in every mission, and how it moves. python3 stake.py idle,A,B,S [missions, comma]   RUNS=4 DANGER=1 CURVES=1
# idle: the pilot does nothing at all, and every combat mission must be lost. A: the first attempt, under 15 %. B: he has learned it,
# 40 to 65 %. S: straight at the nearest target, about 0 %.
# Prints hold every 15 s, how often it went up again, the turning points, and what the report says. TUNE is the table in src/stake.js;
# try other numbers without building: SET='TUNE.forest.press=.003;TUNE.ruins.first=9'
from lib import *
import all as W,json,os
COMBAT=['front','storm','forest','ruins','convoy']
JS="""
window.idle=(m,max)=>{G.set.tempo='high';G.start(m);G.input.poll=()=>{};let i=0;for(;i<60*max&&G.state==='fly';i++){G.fly(1/60)}return 0};
// Two pilots with the same hands. A flies the mission for the first time: 1.5 to 2.5 s before he acts on anything new, and he takes what is
// nearest. B has learned it: he takes what decides it, at once. S flies like A, but straight ahead.
window.WHO='B';window.brain0=window.brain;
const near=(l,p)=>l.slice().sort((a,b)=>Math.hypot(a.x-p[0],a.z-p[2])-Math.hypot(b.x-p[0],b.z-p[2])),B_={};
window.wanted=()=>{const p=G.q.p,A=WHO!=='B';
 if(G.mid==='forest'){const l=G.all.filter(m=>m.alive&&!m.gone),on=l.filter(m=>G.siege.active.some(g=>g.m.includes(m)));return A||!on.length?near(l,p)[0]:near(on,[590,0,292])[0]}
 if(G.mid==='storm'){const l=G.all.filter(m=>m.alive&&!m.gone);return A?near(l,p)[0]:l.sort((a,b)=>b.z-a.z)[0]}
 if(G.mid==='ruins'){const l=G.hides.filter(h=>!h.done),on=l.filter(h=>h.on);return near(A||!on.length?l:on,A?p:[G.siege.x,0,G.siege.z])[0]}
 if(G.mid==='convoy'){const l=G.trucks.filter(t=>t.alive);return A?near(l,p)[0]:l.sort((a,b)=>b.z-a.z)[0]}
 if(G.mid==='front'){const D=G.front,R=D.req.filter(r=>(r.told||!A)&&r.marks().length);if(!A){// what he has learned: first what decides the part, then the attack that has got furthest. A probe is left alone
  const F=D.F,T=D.stock,TN=G.ops.stake.table.front,q=(r)=>{const m=r.marks().find(m=>!m.own)||r.marks()[0],d=Math.hypot(m.x-p[0],m.z-p[2])/17;
   if(r.type==='breach')return -50+d;if(r.type==='gather')return r.t+d<TN.gather-1?0+d*.1:60;if(r.id0==='gun')return 5;if(r.type==='armour')return r.load?(r.arr?90:3+d*.1):(T.seven>0||G.frame==='seven'?8:50);
   if(r.type==='trucks')return r.t<30?20:12;if(r.type==='carrier')return 14;if(r.type==='assault')return r.free?95:(r.needs&&D.req.some(x=>x.id0===r.needs))?30:25+d*.2+(F.f[r.l]>0?10:0);return r.type==='probe'?200:120};
  const S=R.slice().sort((a,b)=>q(a)-q(b))[0];return S&&q(S)<200?S:null}const m=R.map(r=>({...(r.marks().find(m=>!m.own)||r.marks()[0]),r}));return (near(m,p)[0]||{}).r}};
// The hands are those of pilots.js, the pilot the guns are tuned against: low and weaving. B also knows the covered way in, except on
// the front, where time counts for more. There he leaves before the call comes, and weighs how urgent it is against the way there.
window.hands=()=>{const T=B_,Q=G.threats,near=Q.near;Q.near=function(b,x,y,z,d){if(T.S&&b.s&&b.s.aim&&d<4)T.S.last=T.S.t;return near.call(Q,b,x,y,z,d)}};
window.point=(e)=>{if(!e)return null;const p=G.q.p,man=(x,z,r)=>{let b=null,bd=r;for(const m of G.units.men)if(m.alive&&!m.own&&!m.gone){const d=Math.hypot(m.x-x,m.z-z);if(d<bd){bd=d;b=m}}return b},car=(u)=>{const k=Math.hypot(u.x-p[0],u.z-p[2])/20,v=u.driver?u.driver.sp:u.v||0;return [u.x+Math.sin(u.yaw)*v*k,u.y+u.d.size[1]*.5,u.z+Math.cos(u.yaw)*v*k,u]};
 if(e.marks){const m=e.marks().find(m=>!m.own);if(!m)return null;if(m.u)return car(m.u);const b=man(m.x,m.z,30);return b?[b.x,b.y+.8,b.z,b]:[m.x,G.world.height(m.x,m.z)+1,m.z]}
 return e.d&&e.d.size?car(e):[e.x,e.y+.8,e.z,e]};
// indoors the older pilot of all.py flies: the other one cannot get through a door
window.inside=()=>{const h=G.hides;if(TT&&TT.h&&TT.h.done)TT=null;const e=wanted();if(!e)return;G.hides=[e];try{const n=!TT;brain0();if(TT&&n)TT.h=e}finally{G.hides=h}};
window.brain=()=>{const T=B_,A=WHO!=='B';window.WV=WHO==='S'?0:1;if(T.sent!==G.sent||G.t<T.t){T.sent=G.sent;T.S={style:{...STYLES[WHO==='S'?'low straight':G.mid==='front'||A?'low weave':'low cover weave']},t:0};if(G.mid==='forest'){T.S.style.v=12;T.S.style.calm=.6}
  window.vi=0;T.was=null;T.w=G.t+(A?1.5+Math.random():Math.random()*.6)+(G.sent<2?Math.random()*3:0)}
 T.t=G.t;if(G.lost&&G.mid==='front'){const D=G.front,e=wanted();D.pick=e&&/armour|trucks/.test(e.type)&&D.stock.seven>0?'seven':D.stock.strike>0?'strike':D.stock.seven>0?'seven':'bomber'}
 if(G.lost||G.q.dead){P.axes=[0,0,0.1,0,0,0,0,0];return}
 if(G.mid==='ruins'){if(G.t<T.w){P.axes=[0,0,-1,0,0,0,0,0];TT=null;return}return inside()}
 const S=T.S;S.t+=1/60;if(G.ops.launch.hold){P.axes=[0,0,G.t<T.w?-1:.1,0,0,0,0,0];return}
 // he stays with what he has chosen when he is close, and changes his mind only after he has had time to see it
 let e=T.e&&S.near_&&T.alive()?T.e:wanted();if(e!==T.was){T.was=e;S.way=null;if(A&&G.t>T.w)T.w=G.t+1.5+Math.random()}
 T.e=e;T.alive=()=>e&&(e.marks?!e.over:e.alive!==false&&!e.done&&!e.gone);
 const g=G.t<T.w&&A?null:point(e);if(g){S.near_=Math.hypot(g[0]-G.q.p[0],g[2]-G.q.p[2])<70;hand(S,g)}else{S.near_=0;const p=G.q.p,z=G.mid==='front'?Math.max(330,p[2]-20):p[2]-20;hand(S,[p[0],0,z-45])}};
window.sheet=()=>{const S=G.ops.stake,c=S.curve,n=[];let up=0,lo=1,hi=0,t=0;for(const v of c){if(v>lo+.12){up++;lo=hi=v}lo=Math.min(lo,v);if(v>hi)hi=v;if(v<hi-.12){hi=v;lo=v}t+=v<.62?1:0}
 for(let i=0;i<c.length;i+=15)n.push(Math.round(c[i]*100));return {win:!!(G.result&&G.result.win),end:G.state,t:Math.round(G.t),why:G.result?G.result.why:'',say:S.why(),up,low:Math.round(Math.min(...c)*100),press:Math.round(100*t/Math.max(1,c.length)),turns:S.turns.length,sent:G.sent,men:G.men,n}};0"""
TRIES="""()=>{const T={};let n=0;whole('front','','high',780);for(;n<16;n++){const w=G.result&&G.result.win,k=w?6:G.front.part;T[k]=(T[k]||0)+1;(window.LOG=window.LOG||[]).push([k,Math.round(G.t),w?1:0,G.front.F.f.join(),G.result?G.result.why:'',JSON.stringify(G.front.stock),(G.m.checkpoint()||{part:0}).part]);if(w)break;
 if(!G.m.checkpoint()){document.querySelector('#d-menu')?.click();whole('front','','high',780);continue}
 WHO=(T[G.m.checkpoint().part]||0)>=2?'B':'A'; // he has seen this part twice and knows what comes
 G.m.resume(G);for(let i=0;i<60*700&&G.state==='fly';i++){brain();wits();help();step()}}return {tries:T,won:!!(G.result&&G.result.win)}}"""
if __name__=='__main__':
    A=(sys.argv[1:]+['',''])[:2];KIND=(A[0] or 'idle,A,B,S').split(',');M=(A[1] or ','.join(COMBAT)).split(',');RUNS=int(os.environ.get('RUNS','4'))
    with sync_playwright() as p:
        b,g=W.ready(p,danger=float(os.environ.get('DANGER','1')));g.evaluate(open('pilots.js').read());g.evaluate(JS+";window.TUNE=G.ops.stake.table;hands();window.mode0=G.set.mode;0")
        if os.environ.get('SET'):g.evaluate(os.environ['SET']+';0')
        if os.environ.get('TRIES'):
            # how often each part of The Front Line is flown before it is done, going on from the checkpoint
            for i in range(RUNS):g.evaluate("MISSIONS.front.another();G.set.mode='angle';WHO='"+KIND[0]+"';0");print('tries',KIND[0],g.evaluate(TRIES),flush=True);[print('   ',x) for x in g.evaluate('LOG.splice(0)')];g.evaluate("G.toMenu();0")
            b.close();sys.exit()
        for k in KIND:
            for m in M:
                R=[]
                for i in range(RUNS):
                    if m=='front':g.evaluate('MISSIONS.front.another();0')
                    if k=='idle':g.evaluate("window.po=window.po||G.input.poll;0");g.evaluate(f"idle('{m}',660)");r=g.evaluate("sheet()");g.evaluate("G.input.poll=po;0")
                    else:
                        g.evaluate(f"WHO='{k}';G.set.mode='{m}'==='ruins'?mode0:'angle';0");g.evaluate(f"whole('{m}','','high',{780 if m=='front' else 600})");r=g.evaluate("sheet()")
                    R.append(r)
                    if os.environ.get('CURVES','1')=='1':print(f"   {'won ' if r['win'] else 'LOST'} {r['t']:4d} s  {' '.join(map(str,r['n']))}",flush=True)
                    if os.environ.get('TRACE') and m=='front':print('     ',' | '.join(g.evaluate("(G.front||{line:[]}).line.filter(x=>/ACT|TOOK|LOST|OK|CHECK/.test(x[1])&&!/probe/.test(x[1])).map(x=>x.join(' ')).concat(G.front?JSON.stringify(G.front.stock)+' '+G.sent+' drones, '+G.men+' men':'')")),r['why'],flush=True)
                    g.evaluate("(document.querySelector('#d-menu')&&G.state==='end'?document.querySelector('#d-menu').click():G.toMenu());0")
                w=sum(r['win'] for r in R);av=lambda f:round(sum(r[f] for r in R)/RUNS,1)
                print(f"{k:5s}{m:7s} won {w}/{RUNS}  time {min(r['t'] for r in R)}-{max(r['t'] for r in R)} s  drones {av('sent')}  men {av('men')}  lowest {av('low')}  under pressure {av('press')} %  came back {av('up')} times  turning points {av('turns')}",flush=True)
                for s in sorted(set((r['why']+' | '+r['say']) for r in R))[:4]:print('        ',s)
        b.close()
