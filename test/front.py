# "Frontlinjen". python3 front.py [alone N] [helped N] [bot N] [edge] [time] [line]
# alone: the battle without a player. helped: a stand-in takes the target of a request now and then. bot: the scripted pilot
# flies for real. edge: what happens when we already hold the last step. time: ms per step with 90 men. line: the time line of one battle.
import simlib,sys
if __name__=='__main__' and 'time' not in sys.argv: simlib.nodraw() # time is measured in Chrome
from lib import *
import json
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
SIM="""
G.snd.start=()=>{};G.set.danger=1;
window.M=()=>G.m;window.now=window.simClock?simClock.real:()=>performance.now();
// one battle without flying. skill: chance that the stand-in takes his target, every 'every' seconds
window.battle=(T,o={})=>{G.start('front');const off={active:false,p:[0,-99,0],v:[0,0,0]},dt=1/30,D=G.front,F=D.F;let next=o.every||1e9,tm=0,n=0,most=0,mx=0;G.q.p=[20,-50,900];G.q.dead=true;
 for(let i=0;i<T/dt;i++){G.t+=dt;const a=now();G.units.update(dt,off);G.m.tick(G,dt);const b=now()-a;tm+=b;n++;mx=Math.max(mx,b);most=Math.max(most,F.men());
  if(F.t>next){next+=o.every*(.7+Math.random()*.6);if(Math.random()<o.skill){const r=D.req.filter(r=>r.told).sort((a,b)=>a.t0-b.t0)[0];if(r){const m=r.marks()[0];if(m){if(m.u)m.u.damage(999,[0,0,0]);else{let k=0;const c=F.squads.filter(s=>!s.side&&s.alive).sort((a,b)=>Math.hypot(a.cx-m.x,a.cz-m.z)-Math.hypot(b.cx-m.x,b.cz-m.z))[0];if(c)for(const q of c.men)if(q.alive&&k<3){q.alive=false;q.by='drone';k++}}}}}}
  const r=G.m.check(G);if(r){G.result={win:r==='win',why:r};break}}
 return {t:Math.round(F.t),f:F.f.join(),f0:F.f0.join(),m:F.gained(),own:F.fallen.own,foe:F.fallen.foe,pool:F.pool,asked:D.tally.asked,ok:D.tally.ok,no:D.tally.no,quiet:+D.quietMax.toFixed(1),most,ms:+(tm/n).toFixed(2),mx:+mx.toFixed(1),res:G.result?(G.result.win?'holdt':'tapt'):'-',fin:D.final,why:JSON.stringify(F.cause)}};0
"""
def ready(p):
    b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT);g.evaluate(SIM);g.evaluate(PILOT)
    if 'level' in sys.argv:g.evaluate(f"localStorage.setItem('frontlinje.front.level','{opt('level',1)}');0")
    return b,g
def runs(p,name,n,arg):
    R=[]
    for r in simlib.pool(ready,lambda g,i:json.loads(g.evaluate(f"JSON.stringify(battle(640,{arg}))")),range(n),p=p): R.append(r);print(name,len(R),json.dumps(r),flush=True)
    m=sorted(r['m'] for r in R);print(f"== {name}: meter snitt {sum(m)/len(m):.0f}, median {m[len(m)//2]}, fra {m[0]} til {m[-1]}. tapt {sum(r['res']=='tapt' for r in R)} av {n}, tidligst {min(r['t'] for r in R)} s. oppdrag {sum(r['asked'] for r in R)/n:.1f}, lengste stille {max(r['quiet'] for r in R)} s, falne egne {sum(r['own'] for r in R)/n:.0f} fiender {sum(r['foe'] for r in R)/n:.0f}, ms {max(r['ms'] for r in R)}",flush=True)
# an armour attack is stopped, and the last counterattack starts, in lanes where we hold step 3: there is no step 4 to send anybody to
EDGE="""(()=>{const o=[],off={active:false,p:[0,-99,0],v:[0,0,0]},on=(k)=>{G.start('front');const F=G.front.F;G.q.p=[20,-50,900];G.q.dead=true;for(const l of k)F.f[l]=3;G.front.t=F.t=100;return F};
 const run=(name,F,fn)=>{let e='';try{fn();for(let i=0;i<900;i++){G.t+=1/30;G.units.update(1/30,off);G.m.tick(G,1/30)}}catch(x){e=x.message}const far=F.squads.filter(s=>s.d>3||s.d<-1).length;o.push([name,!e&&!far,e||far+' squads outside the steps'])};
 for(let l=0;l<3;l++){const F=on([l]),D=G.front,r=D.start('armour',l,{tank:1});r.told=true;D.start('assault',l,{n:1});const A=F.squads.filter(s=>!s.side&&s.l===l&&s.order==='attack');for(const s of A){s.men.slice(3).forEach(m=>{m.alive=false});F.centre(s)}
  run('armour stopped, lane '+l+', squads '+A.length,F,()=>{r.g.v.damage(999,[0,0,0]);D.follow(r,1/30)});if(!A.length)o.push(['nobody attacked in lane '+l,false,''])}
 const F=on([0,1,2]);run('last counterattack with all lanes at the end',F,()=>G.front.counter(1));return o})()"""
PILOT="""
// the scripted pilot helps: first the request that has waited longest, 7" for vehicles, a moment on the ground before each trip
window.pilot=()=>{const D=G.front,F=D.F,q=G.q,p=q.p;G.input.cal&&0;const R=D.req.filter(r=>r.told&&r.marks().length).sort((a,b)=>(b.type==='trucks')-(a.type==='trucks')||a.t0-b.t0);
 if(!window.job||window.job.over||G.lost||!R.includes(job))window.job=R[0]||null;const T=R[0];if(T&&G.lost){const v=['armour','trucks'].includes(T.type)&&D.stock.seven>0;D.pick=v?'seven':'strike'}
 const m=job&&job.marks().find(m=>!m.own);if(!m)return bot([20,G.world.height(20,330)+16,330],{hold:60,agl:16});
 let x=m.x,y=m.y-2.2,z=m.z;if(m.u){const u=m.u,d=Math.hypot(x-p[0],z-p[2])/20;x+=Math.sin(u.yaw)*u.v*d;z+=Math.cos(u.yaw)*u.v*d;y=u.y+u.d.size[1]*.8}
 else if(!/Let/.test(m.label)){let b=null,bd=1e9;for(const e of G.units.men)if(e.alive&&!e.own&&!e.gone){const d=Math.hypot(e.x-m.x,e.z-m.z);if(d<bd){bd=d;b=e}}if(b){x=b.x;z=b.z;y=b.y+.8}}
 else return bot([x,y+18,z],{hold:50,agl:18});
 bot([x,y,z],{v:22,agl:11,dive:46,vt:19})};
window.flown=(n)=>{for(let i=0;i<n&&G.state==='fly';i++){pilot();step();if(i%4==0){const m=G.front.F.men();window.top_=Math.max(window.top_||0,m)}if(G.lost&&!G.lost.seen){G.lost.seen=1;WHY[G.lost.why+(G.lost.boom?'*':'')]=(WHY[G.lost.why+(G.lost.boom?'*':'')]||0)+1}}};0"""
def bot(g,i):
    g.evaluate("G.start('front');window.WHY={};window.top_=0;window.job=null;0");t0=time.time()
    while g.evaluate("G.state")=='fly' and time.time()-t0<900: g.evaluate("flown(600)")
    r=json.loads(g.evaluate("JSON.stringify({t:Math.round(G.front.F.t),f:G.front.F.f.join(),f0:G.front.F.f0.join(),m:G.front.F.gained(),res:G.result,sent:G.sent,hits:G.hits,men:G.men,egne:G.ownLost,ok:G.front.tally.ok,no:G.front.tally.no,own:G.front.F.fallen.own,foe:G.front.F.fallen.foe,quiet:+G.front.quietMax.toFixed(1),most:top_,left:G.front.stock,why:WHY,score:G.score})"))
    print('bot',i+1,round(time.time()-t0),'s',json.dumps(r),flush=True);return r
def opt(k,d):
    a=sys.argv
    return (int(a[a.index(k)+1]) if k in a and a.index(k)+1<len(a) and a[a.index(k)+1].isdigit() else d) if k in a else 0
if __name__=='__main__':
    with sync_playwright() as p:
        b,g=ready(p)
        if opt('line',1):
            r=g.evaluate("JSON.stringify([battle(640,{every:28,skill:.6}),G.front.line,G.front.F.events.map(e=>[Math.round(e.t),e.w,e.text])])");r=json.loads(r);print(r[0]);print('\n'.join(f"{t//60}:{t%60:02d} {s}" for t,s in r[1]));print(r[2])
        if opt('alone',20):runs(p,'alene',opt('alone',20),'{}')
        if opt('helped',10):runs(p,'hjelp',opt('helped',10),'{every:28,skill:.65}')
        if opt('bot',4):
            R=list(simlib.pool(ready,bot,range(opt('bot',4)),p=p));print('== bot: meter',[r['m'] for r in R],'oppdrag',[f"{r['ok']}/{r['ok']+r['no']}" for r in R])
        if 'edge' in sys.argv:
            for n,k,x in g.evaluate(EDGE):print('OK  ' if k else 'FEIL',n,x,flush=True)
        if 'time' in sys.argv:
            print(g.evaluate("""(()=>{G.start('front');const D=G.front,F=D.F,off={active:true,p:[20,G.world.height(20,150)+25,150],v:[0,0,-12]};G.units.onhit=()=>{};D.lv={...D.lv,cap:60};F.lv=D.lv;for(let l=0;l<3;l++)F.assault(l,2);while(F.men()<90)F.spawn(0,1,1);const t=[],u=[];for(let i=0;i<1800;i++){if(F.men()<88&&i%20==0)F.spawn(i%40?0:1,i%3,3,i%40?{}:{d:0});const a=performance.now();G.units.update(1/60,off);D.update(1/60);t.push(performance.now()-a);u.push(F.men())}t.sort((a,b)=>a-b);const s=t.reduce((a,b)=>a+b)/t.length;return 'ms per bilde med '+Math.round(u.reduce((a,b)=>a+b)/u.length)+' mann: snitt '+s.toFixed(2)+', median '+t[900].toFixed(2)+', 99 % '+t[1782].toFixed(2)+', verst '+t[1799].toFixed(1)})()"""))
        b.close()
