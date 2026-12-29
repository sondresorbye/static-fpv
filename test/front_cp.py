# The checkpoints of The Front Line. Is what is set up again the same battle, and does it go the same way each time? python3 front_cp.py
from lib import *
import json
src=open('front.py').read();SIM=src.split('SIM="""')[1].split('"""')[0]
JS="""
window.sum=()=>{const F=G.front.F,D=G.front,n=(s)=>F.squads.filter(q=>q.side===s&&!q.kind&&!q.leave).reduce((a,q)=>a+q.alive,0);return {t:Math.round(F.t),f:F.f.join(),adv:F.adv.map(v=>+v.toFixed(2)).join(),pool:F.pool,own:n(1),foe:n(0),guns:F.guns.filter(g=>!g.side&&g.v.alive&&!g.quiet&&g.kind!=='mortarpit'&&g.kind!=='truck').length,ifv:F.ifv.v.alive,stock:JSON.stringify(D.stock),tally:JSON.stringify(D.tally),part:D.part,hold:+(G.m.stake(G).hold).toFixed(2),gt:Math.round(G.t),lost:G.ownLost,score:G.score,sent:G.sent}};
window.off={active:false,p:[0,-99,0],v:[0,0,0]};
// takes the target of the call that has waited longest, now and then
window.go=(T,o)=>{const dt=1/30,D=G.front,F=D.F;let next=F.t+12;const cp=[];const n0=D.part;for(let i=0;i<T/dt;i++){G.t+=dt;G.q.p=[20,-50,900];G.q.dead=true;G.units.update(dt,off);G.m.tick(G,dt);
  if(o.skill&&F.t>next){next=F.t+o.every;const r=D.req.filter(r=>r.told).sort((a,b)=>a.t0-b.t0)[0],m=r&&r.marks()[0];if(m){if(m.u&&!m.own)m.u.damage(999,[0,0,0]);else{const c=F.squads.filter(s=>!s.side&&s.alive).sort((a,b)=>Math.hypot(a.cx-m.x,a.cz-m.z)-Math.hypot(b.cx-m.x,b.cz-m.z))[0];let k=0;if(c)for(const q of c.men)if(q.alive&&k<4){q.alive=false;q.by='drone';k++}}}}
  if(D.part>n0+cp.length){cp.push(sum());if(o.stop)return cp}
  const r=G.m.check(G);if(r)return [...cp,r]}return cp};0"""
with sync_playwright() as p:
    b,g=page(p);g.evaluate(SIM);g.evaluate(JS);bad=0
    g.evaluate("G.start('front');0")
    for k in range(5):
        a=g.evaluate("go(140,{skill:1,every:9,stop:1})")
        if not a or not isinstance(a[0],dict):print('no checkpoint',k,a,g.evaluate("sum()"),g.evaluate("G.front.line.slice(-14)"));bad+=1;break
        print('saved   ',json.dumps(a[0]))
        R=[]
        for i in range(2):
            # they are counted before the first step: in it, a squad too many in a lane may turn round and go, as it would have done anyway
            foe=g.evaluate("(G.m.resume(G),sum().foe)");g.evaluate("G.m.tick(G,1/60);0");s=g.evaluate("sum()");s['foe']=foe
            if i==0:print('restored',json.dumps(s))
            for q in ('f','pool','own','foe','ifv','tally','part','score','guns'):
                if s[q]!=a[0][q] and not (q=='pool' and abs(s[q]-a[0][q])<2):print('   DIFFERENT',q,a[0][q],s[q]);bad+=1
            g.evaluate("go(24,{})");R.append(g.evaluate("G.front.line.slice()"))
        A,B=[[x for x in r if x[1][0]=='+'][:2] for r in R];print('   same calls twice:',A==B,A,B if A!=B else '');bad+=A!=B
        g.evaluate("G.m.resume(G);G.m.tick(G,1/60);0")
    print('FAIL' if bad else 'OK','faults',bad);b.close()
raise SystemExit(bad>0)
