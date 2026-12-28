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
 if(G.mid==='front'){const D=G.front,R=D.req.filter(r=>r.told&&r.marks().length);if(!A){const F=D.F,q=(r)=>{const m=r.marks()[0],f=F.f[r.l];if(r.type==='assault'){const g=F.squads.filter(s=>!s.side&&s.l===r.l&&s.order==='attack'&&s.fierce&&s.alive);if(!g.length)return 120;return (f>0?45:0)+Math.max(0,(f>0?270:415)-Math.max(...g.map(s=>s.cz)))/4}return {armour:45,trucks:40,carrier:50,mg:65,mortar:70,wounded:80}[r.type]||80};return R.sort((a,b)=>q(a)-q(b))[0]}const m=R.map(r=>({r,...r.marks().find(m=>!m.own)||r.marks()[0]}));return (near(m,p)[0]||{}).r}};
window.brain=()=>{const T=B_;if(T.start!==G.camp&&0)return;
 if(T.sent!==G.sent||G.t<T.t){if(G.sent<2){T.w=G.t+(WHO==='B'?Math.random()*2:2+Math.random()*4)}T.sent=G.sent;T.was=null;if(G.sent>1)T.w=G.t+(WHO==='B'?Math.random()*.6:1.5+Math.random())}
 T.t=G.t;if(G.ops.launch.hold&&G.t<T.w){P.axes=[0,0,-1,0,0,0,0,0];return}
 const e=wanted(),id=e;if(WHO!=='B'&&id!==T.was&&!G.lost){T.was=id;if(!(T.w>G.t))T.w=G.t+1.5+Math.random();if(G.mid==='ruins')TT=null}
 if(WHO!=='B'&&G.t<T.w&&!G.lost&&G.mid!=='ruins'){const q=G.q.p;return bot([q[0],G.world.height(q[0],q[2])+(G.mid==='forest'?4:14),q[2]-60],{hold:75,agl:G.mid==='forest'?4:14,v:8})}
 if(!e||!G.all&&G.mid==='forest')return brain0();
 if(G.mid==='forest'||G.mid==='storm'){const a=G.all;G.all=[e];try{brain0()}finally{G.all=a}return}
 if(G.mid==='ruins'){if(WHO!=='B'&&G.t<T.w&&G.sent>1){P.axes=[0,0,-.1,0,0,0,0,0];TT=null;return}if(TT&&TT.h&&TT.h!==e&&WHO==='B'&&!TT.h.done&&TT.i<3)TT=null;if(TT&&TT.h&&TT.h.done)TT=null;const h=G.hides;G.hides=[e];try{const n=!TT;brain0();if(TT&&n)TT.h=e}finally{G.hides=h}return}
 if(G.mid==='front'){const D=G.front,r=D.req;D.req=[e];const k=G.lost;try{brain0();if(WHO!=='B')D.pick=D.stock.strike>0?'strike':D.pick}finally{D.req=r}return}
 brain0()};
window.sheet=()=>{const S=G.ops.stake,c=S.curve,n=[];let up=0,lo=1,hi=0,t=0;for(const v of c){if(v>lo+.12){up++;lo=hi=v}lo=Math.min(lo,v);if(v>hi)hi=v;if(v<hi-.12){hi=v;lo=v}t+=v<.62?1:0}
 for(let i=0;i<c.length;i+=15)n.push(Math.round(c[i]*100));return {win:!!(G.result&&G.result.win),end:G.state,t:Math.round(G.t),why:G.result?G.result.why:'',say:S.why(),up,low:Math.round(Math.min(...c)*100),press:Math.round(100*t/Math.max(1,c.length)),turns:S.turns.length,sent:G.sent,men:G.men,n}};0"""
TRIES="""()=>{const T={};let n=0;whole('front','','high',780);for(;n<16;n++){const w=G.result&&G.result.win,k=w?6:G.front.part;T[k]=(T[k]||0)+1;(window.LOG=window.LOG||[]).push([k,Math.round(G.t),w?1:0,G.front.F.f.join(),G.result?G.result.why:'',JSON.stringify(G.front.stock),(G.m.checkpoint()||{part:0}).part]);if(w)break;
 if(!G.m.checkpoint()){document.querySelector('#d-menu')?.click();whole('front','','high',780);continue}
 WHO=(T[G.m.checkpoint().part]||0)>=2?'B':'A'; // he has seen this part twice and knows what comes
 G.m.resume(G);for(let i=0;i<60*700&&G.state==='fly';i++){brain();wits();help();step()}}return {tries:T,won:!!(G.result&&G.result.win)}}"""
if __name__=='__main__':
    A=(sys.argv[1:]+['',''])[:2];KIND=(A[0] or 'idle,A,B,S').split(',');M=(A[1] or ','.join(COMBAT)).split(',');RUNS=int(os.environ.get('RUNS','4'))
    with sync_playwright() as p:
        b,g=W.ready(p,danger=float(os.environ.get('DANGER','1')));g.evaluate(JS+';window.TUNE=G.ops.stake.table;0')
        if os.environ.get('SET'):g.evaluate(os.environ['SET']+';0')
        if os.environ.get('TRIES'):
            # how often each part of The Front Line is flown before it is done, going on from the checkpoint
            for i in range(RUNS):g.evaluate("WHO='"+KIND[0]+"';0");print('tries',KIND[0],g.evaluate(TRIES),flush=True);[print('   ',x) for x in g.evaluate('LOG.splice(0)')];g.evaluate("G.toMenu();0")
            b.close();sys.exit()
        for k in KIND:
            for m in M:
                R=[]
                for i in range(RUNS):
                    if k=='idle':g.evaluate("window.po=window.po||G.input.poll;0");g.evaluate(f"idle('{m}',660)");r=g.evaluate("sheet()");g.evaluate("G.input.poll=po;0")
                    else:
                        g.evaluate(f"WHO='{k}';WV={0 if k=='S' else 1};0");g.evaluate(f"whole('{m}','','high',{780 if m=='front' else 600})");r=g.evaluate("sheet()")
                    R.append(r)
                    if os.environ.get('CURVES','1')=='1':print(f"   {'won ' if r['win'] else 'LOST'} {r['t']:4d} s  {' '.join(map(str,r['n']))}",flush=True)
                    g.evaluate("(document.querySelector('#d-menu')&&G.state==='end'?document.querySelector('#d-menu').click():G.toMenu());0")
                w=sum(r['win'] for r in R);av=lambda f:round(sum(r[f] for r in R)/RUNS,1)
                print(f"{k:5s}{m:7s} won {w}/{RUNS}  time {min(r['t'] for r in R)}-{max(r['t'] for r in R)} s  drones {av('sent')}  men {av('men')}  lowest {av('low')}  under pressure {av('press')} %  came back {av('up')} times  turning points {av('turns')}",flush=True)
                for s in sorted(set((r['why']+' | '+r['say']) for r in R))[:4]:print('        ',s)
        b.close()
