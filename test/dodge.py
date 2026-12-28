# How dangerous is it, and does flying well help? Scripted pilots (stick values only, through the simulated radio) fly
# through the real game code: physics, soldiers, guns, missile, hunter drone.
# Usage: python3 dodge.py [trials per row, default 40] [settings, default 0,0.5,1,2] [rows that start with..., default all]
import simlib
if __name__=='__main__': simlib.nodraw()
from lib import *
import sys
ns={};exec(open('play.py').read().split('with sync_playwright')[0],ns)
JS="""
const cl=(v,a,b)=>v<a?a:v>b?b:v,RR=(a,b)=>a+Math.random()*(b-a);
// flies a wanted velocity [x, y, z] with the nose towards yaw. hard: all the stick there is.
window.vel=(w,yaw,hard)=>{const q=G.q,f=q.rotate(0,0,-1,[]),hd=Math.atan2(f[0],-f[2]),e=Math.atan2(Math.sin(yaw-hd),Math.cos(yaw-hd)),fx=Math.sin(hd),fz=-Math.cos(hd),
 vf=q.v[0]*fx+q.v[2]*fz,vs=-q.v[0]*fz+q.v[2]*fx,wf=w[0]*fx+w[2]*fz,ws=-w[0]*fz+w[2]*fx,as=G.set.mode==='assist',k=hard?.5:.13,m=hard?1:as?.95:.8+(q.drag-1||0)*.32;
 const pit=cl((wf-vf)*k+wf*(as?.041:.026+(q.drag-1||0)*.0155),-m,m),rol=cl((ws-vs)*k+ws*.012,-m,m),tilt=Math.max(.35,q.rotate(0,1,0,[])[1]);
 let t;if(as)t=cl(.5+w[1]/16,0,1);else{window.vi=cl((window.vi||0)+(w[1]-q.v[1])*.0006,-.2,.25);t=cl(q.hover/tilt+(w[1]-q.v[1])*(hard?.12:.05)+window.vi,0,1);}
 P.axes=[rol,pit,t*2-1,cl(e*1.2,-.7,.7),0,0,0,0];};
window.H=(x,z)=>G.world.height(x,z);window.hgt=(h)=>{const p=G.q.p,v=G.q.v;return cl((Math.max(H(p[0],p[2]),H(p[0]+v[0]*.7,p[2]+v[2]*.7))+h-p[1])*1.2,-7,7)};
// one trial. make puts out the enemy, fly is called every step and returns false when it is over.
window.trial=(danger,mode,o)=>{G.set.mode=mode;G.set.danger=danger;G.start('free',o.frame||'five');const U=G.units,T=G.threats,q=G.q;T.plan={};T.air.start({});U.clear();window.vi=0;
 const S={X:20+RR(-80,80),Z:270+RR(-30,30),streams:[],t:0};o.make(S,U);
 const s=o.from(S);q.p=[s[0],H(s[0],s[2])+s[1],s[2]];const a=s[6]??Math.atan2(s[3],-s[5]);q.q=[Math.cos(a/2),0,-Math.sin(a/2),0];q.v=s.slice(3,6);q.armed=true;q.om=q.om.map(()=>900);G.flown=9;T.fresh();T.quiet=T.t+.3;G.base={x:0,z:2000,yaw:0};G.link.update=()=>{};G.link.v=G.link.c=1;
 const done=T.done;T.done=function(g,W,...r){const c=g.s;done.call(T,g,W,...r);if(c.aim)S.streams.push([c.hit,c.lost?1:0,c.k])};
 const near=T.near;T.near=function(b,...r){if(b.s&&b.s.aim){S.snap??=S.t;S.last=S.t}near.call(T,b,...r)};
 let r;S.first=null;for(;S.t<o.T;S.t+=1/60){r=o.fly(S,q,T);if(r===false)break;step();if(S.first===null&&T.stat.hits)S.first=S.t;if(G.lost||G.state!=='fly')break;}
 delete T.done;delete T.near;delete G.link.update;const R={hits:T.stat.hits,down:G.lost&&G.lost.why==='shot'?S.t:null,crash:!!(G.lost&&G.lost.why!=='shot'&&!G.lost.boom),first:S.first,men:G.men,streams:S.streams,st:{...T.stat},why:G.lost&&G.lost.why};(S.walls||[]).forEach(c=>c.y0=c.y1=-999);return R;};
const squad=(S,U)=>{S.m=[];for(let i=0;i<5;i++)S.m.push(U.man(S.X+RR(-7,7),S.Z+RR(-7,7)))};
const nest=(S,U)=>{const v=U.vehicle('nest',S.X,S.Z,0);v.crew=U.man(S.X,S.Z-.6,{nest:v});};
const ifv=(S,U)=>{U.vehicle('ifv',S.X,S.Z,0)};
// straight on at a speed, past the group
const pass=(v,h,mk)=>({make:mk||squad,T:215/v,from:S=>[S.X+12,h,S.Z+150,0,0,-v,0],fly:(S,q)=>vel([cl((S.X+12-q.p[0])*.3,-3,3),hgt(h),-v],0)});
// what a pilot does when he hears the first rounds: a hard break to one side with a change of height, then on
const BREAK=(S,q,v,h,react)=>{const T=G.threats;if(S.brk&&S.t<S.brk){return[S.side*v*.9,S.up,-v*.5]}
 if(S.last!==undefined&&(S.seen===undefined||S.last-S.seen>1.2)){S.seen=S.last;S.at=S.t+react()}if(S.last!==undefined&&S.seen!==undefined&&S.last>S.seen&&S.t-S.at<1.5)S.seen=Math.max(S.seen,S.last-1);
 if(S.at&&S.t>S.at){S.at=0;S.brk=S.t+.75;S.side=(S.side||(Math.random()<.5?-1:1))*-1;const a=q.p[1]-H(q.p[0],q.p[2]);S.up=a>9?-7:6;}return null;};
const breaks=(v,h,mk,react)=>({make:mk,T:215/v+3,from:S=>[S.X+12,h,S.Z+150,0,0,-v,0],fly:(S,q)=>{const b=BREAK(S,q,v,h,react);if(q.p[2]<S.Z-60)return false;b?vel(b,0,1):vel([cl((S.X+12-q.p[0])*.2,-4,4),hgt(h),-v],0)}});
// attack: straight at the group, or with a break when it cracks and when the shotgun comes up
const attack=(v,brk)=>({frame:'strike',make:(S,U)=>{squad(S,U);if(S.gun!==0)S.m[4].shotgun=1},T:16,from:S=>[S.X+RR(-25,25),12,S.Z+125,0,0,-v],fly:(S,q)=>{const L=S.m.filter(m=>m.alive&&!m.shotgun);const near=L.sort((a,b)=>Math.hypot(a.x-q.p[0],a.z-q.p[2])-Math.hypot(b.x-q.p[0],b.z-q.p[2]))[0]||S.m[4],dx=near.x-q.p[0],dy=near.y+1-q.p[1],dz=near.z-q.p[2],d=Math.hypot(dx,dy,dz),h=Math.hypot(dx,dz);
  const yaw=Math.atan2(dx,-dz);if(brk){let b=null;if(d>24)b=BREAK(S,q,v,12,()=>RR(.35,.7));else if(S.brk>S.t)S.brk=0;const g=S.m[4].sg;
   if(g&&g.s===1&&S.m[4].alive&&g.t<.2+(S.j??=RR(-.12,.12))&&!S.sb)S.sb=S.t+.5;if(S.sb>S.t){const c=Math.cos(yaw),s=Math.sin(yaw);S.sd??=Math.random()<.5?-1:1;return vel([c*S.sd*20+s*6,7,s*S.sd*20-c*6],yaw,1)}
   if(b){const c=Math.cos(yaw),s=Math.sin(yaw);return vel([c*b[0]+s*v*.5,b[1],s*b[0]-c*v*.5],yaw,1)}}
  const sp=d<30?Math.min(v,17):v;vel(d<40?[dx/d*sp,dy/d*sp,dz/d*sp]:[dx/h*sp,hgt(11),dz/h*sp],yaw,d<40)}});
// a row of walls between the group and the pilot, with gaps
const cover={make:(S,U)=>{squad(S,U);S.walls=[];for(let i=-4;i<5;i++){const x=S.X+i*26,z=S.Z+36;S.walls.push(G.world.solid(null,x,H(x,z)-2,z,17,9,1,0))}},T:11,from:S=>[S.X-90,2.5,S.Z+41,17,0,0],fly:(S,q)=>vel([17,hgt(2.5),cl((S.Z+41-q.p[2])*.5,-3,3)],Math.PI/2)};
// missile, fired from a place 280 m away. what: straight, late, wall
const missile=(what)=>({make:(S)=>{S.X=RR(-150,150);S.Z=RR(240,330);S.a=RR(0,6.28);S.d=RR(230,330);S.lead=RR(.7,1.1);if(what==='wall'){S.walls=[G.world.solid(null,S.X,H(S.X,S.Z)-3,S.Z,16,17,8,0)];S.a=RR(-.7,.7)}},T:14,
 from:S=>what==='wall'?[S.X+RR(16,24)*(S.s=Math.random()<.5?-1:1),9,S.Z+12,0,0,0,S.a]:[S.X,28,S.Z,18*Math.sin(S.a),0,-18*Math.cos(S.a)],
 fly:(S,q,T)=>{const A=T.air;if(!S.go){S.go=1;const b=what==='wall'?RR(-.5,.5):RR(0,6.28),x=q.p[0]+Math.sin(b)*S.d,z=q.p[2]-Math.cos(b)*S.d;A.P={missile:{call:true}};A.launch({x,y:H(x,z)+2,z});S.had=1;}
  if(!A.m)return S.end?(S.t<S.end):(S.end=S.t+.3,true);const m=A.m,tg=m.d/Math.hypot(...m.v);
  if(what==='wall'){const x=S.X,z=S.Z+7.5;return m.t>S.lead?vel([cl((x-q.p[0])*2.2,-14,14),hgt(5),cl((z-q.p[2])*2.2,-9,9)],0,1):vel([0,hgt(9),0],0)}
  if(what==='late'&&tg<S.lead||S.b){if(!S.b){const r=[q.p[0]-m.p[0],q.p[2]-m.p[2]],l=Math.hypot(...r);const c=[-r[1]/l,r[0]/l],s=c[0]*q.v[0]+c[1]*q.v[2]>0?1:-1;S.b=[c[0]*s*26,-9,c[1]*s*26]}return vel(S.b,Math.atan2(S.b[0],-S.b[2]),1)}
  return vel([18*Math.sin(S.a),hgt(28),-18*Math.cos(S.a)],S.a)}});
// hunter drone. what: straight, turns (hard turn when it is close), trees
const hunter=(what)=>({make:(S)=>{if(what==='trees'){S.X=600+RR(-60,60);S.Z=170+RR(-60,60)}else{S.X=RR(-250,-50);S.Z=250}S.a=what==='trees'?RR(0,6.28):RR(-.6,.6)},T:38,from:S=>[S.X,what==='trees'?3:14,S.Z,14*Math.sin(S.a),0,-14*Math.cos(S.a)],
 fly:(S,q,T)=>{const A=T.air;if(!S.go){S.go=1;A.P={hunter:{first:0}};const b=S.a+Math.PI+RR(-.8,.8);A.rise(q.p[0]+Math.sin(b)*70,q.p[2]-Math.cos(b)*70);A.ht=1e9}if(!A.h||A.h.s==='home')return false;
  const h=A.h,sp=what==='straight'?16:what==='trees'?10:18;S.tn=(S.tn||0)-1/60;
  if(what!=='straight'&&h.s==='ram'&&h.d<(what==='trees'?16:13)&&S.tn<0){S.tn=1.1;S.a+=(Math.random()<.5?-1:1)*RR(1.3,1.9)}
  // keep inside the area
  const cx=what==='trees'?600:-150,cz=what==='trees'?170:250;if(Math.hypot(q.p[0]-cx,q.p[2]-cz)>(what==='trees'?130:220)&&S.tn<.3)S.a=Math.atan2(cx-q.p[0],-(cz-q.p[2]))+RR(-.5,.5),S.tn=1;
  let a=S.a;if(what==='trees'){let best=null;for(let e=-1.1;e<=1.1;e+=.1){let c=Math.abs(e)*7;for(let s=1.5;s<20;s+=1){const x=q.p[0]+Math.sin(S.a+e)*s,z=q.p[2]-Math.cos(S.a+e)*s;for(const t of G.world.trunks.get(x,z)||[]){const d=Math.hypot(t.x-x,t.z-z);if(d<1.2+t.r)c+=(22-s)*(1.5-d)}}if(!best||c<best[0])best=[c,e]}a+=best[1]}
  return vel([Math.sin(a)*sp,hgt(what==='trees'?2.4:12),-Math.cos(a)*sp],a,S.tn>.35)}});
window.ROWS={
 'a Hover 40 m':{make:squad,T:20,from:S=>[S.X,15,S.Z+37,0,0,0,0],fly:(S,q)=>vel([cl((S.X-q.p[0])*.5,-3,3),hgt(15),cl((S.Z+37-q.p[2])*.5,-3,3)],0)},
 'b Rett frem 12 m/s':pass(12,12),'b Rett frem 25 m/s':pass(25,12),'b MG-reir, rett 12 m/s':pass(12,12,nest),
 'c Slalom 18 m/s':{make:squad,T:12,from:S=>[S.X+12,9,S.Z+150,0,0,-18,0],fly:(S,q)=>{const k=Math.floor(S.t/.7)%2?1:-1;vel([k*17,hgt(9)+k*3,-18],0,1)}},
 'd Lavt bak dekning':cover,
 'e Angrep, rett på':attack(20,0),'e Angrep, bryter i tide':attack(20,1),
 'e2 Bryter innen 0,8 s, gruppe':breaks(18,12,squad,()=>RR(.45,.8)),'e2 Bryter innen 0,8 s, MG':breaks(18,12,nest,()=>RR(.45,.8)),'e2 Bryter innen 0,8 s, vogn':breaks(18,12,ifv,()=>RR(.45,.8)),
 'f Missil, rett frem':missile('straight'),'f Missil, sen hard sving':missile('late'),'f Missil, bak bygning':missile('wall'),
 'g Jegerdrone, rett frem':hunter('straight'),'g Jegerdrone, harde svinger':hunter('turns'),'g Jegerdrone, mellom trær':hunter('trees')};
window.many=(r,d,m,n)=>{const a=[];for(let i=0;i<n;i++)a.push(trial(d,m,ROWS[r]));return a};
// the forest: how long over the treetops
window.high=(d,hold)=>{G.set.mode='angle';G.set.danger=d;G.start('forest');const w=G.world,q=G.q,T=G.threats;G.units.clear();T.air.start({});G.flown=5;const C=G.m.ceiling;let a=0,first=null;q.p=[600,w.height(600,250)+C+2,250];q.armed=true;q.om=q.om.map(()=>900);window.vi=0;
 for(let i=0;i<900&&!G.lost;i++){const over=G.high>0;if(over)a+=1/60;const x=600+30*Math.sin(i*.004);vel([cl(x-q.p[0],-3,3),cl((q.p[1]-(G.agl??0)+(a<hold?C+5:9)-q.p[1])*1.2,-9,7),cl(250-q.p[2],-3,3)],0);step();if(first===null&&T.stat.hits)first=a;if(a>=hold&&!over)break}
 return{hits:T.stat.hits,first,down:G.lost&&G.lost.why==='shot'?a:null,crash:!!(G.lost&&G.lost.why!=='shot'),men:0,streams:[]}};0
"""
med=lambda a:sorted(a)[len(a)//2] if a else None
f=lambda v,u='s':'   -   ' if v is None else f'{v:5.1f} {u}'
def row(name,a,extra=''):
    n=len(a);d=[o['down'] for o in a if o['down'] is not None];s=[x for o in a for x in o['streams']]
    print(f"{name:32s}{sum(o['hits'] for o in a)/n:6.2f}{100*sum(o['hits']>1 or o['down'] is not None for o in a)/n:7.0f} %{100*len(d)/n:7.0f} %{100*sum(o['crash'] for o in a)/n:7.0f} %  {f(med([o['first'] for o in a if o['first'] is not None]))}  {f(med(d))}{(100*sum(x[0]<2 for x in s)/len(s) if s else 100):7.0f} %  {extra}",flush=True)
# n flights for every row, a few at a time, spread over the processes. Gives (row, [what do(page, row, how many) gave for each few])
def few(ready,do,rows,n,p,size=5):
    k=[min(size,n-i) for i in range(0,n,size)]
    return simlib.rounds(ready,lambda g,j:do(g,j[0],k[j[1]]),rows,len(k),p)
# The table that decides: one drone against a defended target in every mission (pilots.js). python3 dodge.py table [n] [settings]
# Limits in per cent for all missions together. Normal is the goal, Low and High only have to be clearly easier and harder.
GROUP={'straight and high':['level 15 m','level 30 m','level 60 m','fast 15 m'],'straight and low':['level 5 m','low straight'],'weaving':['low weave','low cover weave'],'hovering':['hover 15 m']}
LIMIT={1:{'straight and high':(0,12),'straight and low':(0,22),'weaving':(55,75)},.5:{'weaving':(75,100)},2:{'straight and high':(0,5),'weaving':(0,50)}}
def table(p,n,d):
    def ready(p):
        b,g=page(p,320,200,init=ns['MOCK']);g.evaluate(ns['BOT']);g.evaluate(open('pilots.js').read());return b,g
    b,g=ready(p);Y=g.evaluate('Object.keys(STYLES)');Z=g.evaluate('Object.keys(SCENES)');T={y:[0,0] for y in Y};b.close()
    cells=((c,sum(r['reach'] for r in l),sum(r['shot'] for r in l)) for c,l in few(ready,lambda g,c,k:g.evaluate(f"sorties({c[0]!r},{c[1]!r},{d},{k})"),[(s,y) for s in Z for y in Y],n,p))
    print(f"\nSetting {d}, {n} drones per cell: reached the target / shot down, in per cent\n{'':21s}"+''.join(f'{y:>17s}' for y in Y),flush=True)
    for s in Z:
        o=f'{s:21s}'
        for y in Y:
            c,a,q=next(cells);T[y][0]+=a;T[y][1]+=q;o+=f"{100*a/n:12.0f} /{100*q/n:3.0f}"
        print(o,flush=True)
    m=n*len(Z);print(f"{'all':21s}"+''.join(f"{100*T[y][0]/m:12.0f} /{100*T[y][1]/m:3.0f}" for y in Y));ok=True
    for k,l in GROUP.items():
        v=100*sum(T[y][0] for y in l)/m/len(l);w=100*sum(T[y][1] for y in l)/m/len(l);a,b=LIMIT.get(d,{}).get(k,(0,100));good=a<=v<=b and not(k=='hovering' and d>=1 and w<90);ok&=good
        print(f"{'ok  ' if good else 'FAIL'} {k:18s} reached {v:.0f} % ({a} to {b}), shot down {w:.0f} %")
    return ok
HEAD=f"{'':32s}{'treff':>6s}{'2+/tapt':>9s}{'tapt':>9s}{'krasj':>9s}  {'1.treff':>7s}  {'tapt etter':>7s}{'<2/salve':>9s}"
if __name__=='__main__' and sys.argv[1:2]==['table']:
    with sync_playwright() as p:
        r=[table(p,int(sys.argv[2]) if len(sys.argv)>2 else 10,float(d)) for d in (sys.argv[3] if len(sys.argv)>3 else '1').split(',')]
    sys.exit(0 if all(r) else 1)
elif __name__=='__main__':
    N=int(sys.argv[1]) if len(sys.argv)>1 else 40
    SET=[float(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else [0,.5,1,2]
    ONLY=sys.argv[3].split(',') if len(sys.argv)>3 else None
    NAME={0:'Treffer aldri',.5:'Lav',1:'Normal',2:'Høy'}
    def ready(p):
        b,g=page(p,320,200,init=ns['MOCK']);g.evaluate(ns['BOT']);g.evaluate(JS);return b,g
    with sync_playwright() as p:
        b,g=ready(p);rows=[r for r in g.evaluate('Object.keys(ROWS)') if not ONLY or any(r.startswith(o) for o in ONLY)];b.close()
        modes=[(d,'angle') for d in SET]+([(1.0,'assist')] if 1 in SET else []);last=None
        for (r,d,mode),l in few(ready,lambda g,c,k:g.evaluate(f"many({c[0]!r},{c[1]},{c[2]!r},{k})"),[(r,d,m) for d,m in modes for r in rows],N,p):
            if last!=(d,mode): last=(d,mode);print(f"\n{NAME[d]}{', assist (tastatur)' if mode=='assist' else ''}, {N} forsøk per rad");print(HEAD)
            a=[o for x in l for o in x];x=''
            if r.startswith('e Angrep'):x=f"traff målet {100*sum(o['men']>0 for o in a)/N:.0f} %, hagle bommet {sum(o['st'].get('shotgun',0) for o in a)}"
            if r.startswith('g'):x=f"rammet {100*sum(o['st'].get('ram',0) for o in a)/N:.0f} %, unngått {sum(o['st'].get('hunter',0) for o in a)}"
            row(r,a,x)
        if not ONLY or 'h' in ONLY:
            print('\nSkogen, over tretoppene, tid = sekunder over grensen');print(HEAD)
            for (d,h),l in few(ready,lambda g,c,k:[g.evaluate(f'high({c[0]},{c[1]})') for _ in range(k)],[(d,h) for d in SET for h in [2.4,4.5,99]],N,p): row(f"{NAME[d]}: {'blir oppe' if h==99 else str(h)+' s'}",[o for x in l for o in x])
