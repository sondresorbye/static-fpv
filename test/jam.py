# The jammer: how big the bubble is, and whether it gives a choice. Scripted pilots fly the real game (physics, link, sticks), and see no more
# than the picture gives them: the worse it is the later and the less exactly they steer, and without one they hold the sticks where they were.
# python3 jam.py [size] [fly 40] [parts 30] [guns 40] [front 8] [free 8] [look] [lost] [request] [brief]     pictures in /tmp/jam
import simlib,sys
if not {'look','lost','brief'}&set(sys.argv): simlib.nodraw()
from lib import *
import os
ns={};exec(open('play.py').read().split('with sync_playwright')[0],ns)
VEL=open('dodge.py').read().split('// one trial.')[0].split('JS="""')[1]
O='/tmp/jam/';os.makedirs(O,exist_ok=True)
JS=VEL+r"""
window.RR=RR;window.cl=cl;
window.gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)*1.4;
// the pilot behind the goggles. want(q, off) flies towards what he wants, off = how wrong he sees it, a share of the distance
window.eyes=(S,want)=>{const v=G.link.v,h=G.post.held||0;S.look=(S.look??0)-1/60;
 // in the dark: wings level, no turn, nose and throttle where they have been for the last half second, with a hand that is not quite steady
 S.avg??=P.axes.slice();if(v<.15||h){if(!S.dark){S.dark=1;S.dt=0;S.drift=[gauss()*.03,gauss()*.03,gauss()*.03,gauss()*.02]}const c=S.drift;S.dt=(S.dt||0)+1/60;P.axes=[c[0]+(S.rock?S.rock*(Math.floor(S.dt/S.beat+.5)%2?1:-1):0),cl(S.avg[1]+c[1],-1,1),cl(S.avg[2]+c[2]+(S.lift||0),-1,1),c[3],0,0,0,0];return}
 S.dark=0;if(S.look>0&&v<.55&&S.keep){P.axes=S.keep.slice();return}S.look=v<.55?(.6-v)*.7:0;const e=(1-v)*.06;want(G.q,[gauss()*e,gauss()*e*.5,gauss()*e]);S.keep=P.axes.slice();S.avg=S.avg.map((a,i)=>a+(P.axes[i]-a)*.035)};
// The dive on the jammer itself is flown by somebody who has done it before: from 36 m up, and he aims a little short, because it carries in the dark.
// a way through the squares of the map. cost(x, z): what a square costs
window.route=(a,b,cost)=>{const D=12,n=70,ox=(a[0]+b[0])/2-n*D/2,oz=(a[1]+b[1])/2-n*D/2,id=(x,z)=>Math.round((z-oz)/D)*n+Math.round((x-ox)/D),from=new Int32Array(n*n).fill(-1),g=new Float32Array(n*n).fill(1e9),C=new Float32Array(n*n).fill(-1),A=id(...a),B=id(...b),open=[[0,A]];g[A]=0;
 while(open.length){let k=0;for(let i=1;i<open.length;i++)if(open[i][0]<open[k][0])k=i;const [d,i]=open.splice(k,1)[0];if(i===B)break;if(d>g[i])continue;const x=i%n,z=(i/n)|0;
  for(let u=-1;u<2;u++)for(let w=-1;w<2;w++){const X=x+u,Z=z+w;if((!u&&!w)||X<0||Z<0||X>=n||Z>=n)continue;const j=Z*n+X;if(C[j]<0)C[j]=cost(ox+X*D,oz+Z*D);const e=g[i]+Math.hypot(u,w)*C[j];if(e<g[j]-1e-4){g[j]=e;from[j]=i;open.push([e,j])}}}
 const o=[];for(let i=B;i>=0;i=from[i]){o.push([ox+(i%n)*D,oz+((i/n)|0)*D]);if(i===A)break}return o.reverse()};
window.wood=(x,z)=>(G.world.trunks.get(x,z)||[]).some(t=>Math.hypot(t.x-x,t.z-z)<t.r+(t.cr||0)+7)?12:0;
window.edge=(u,x,z)=>Math.hypot(x-u.x,z-u.z)/jamT.jamEdge(u,G.link.jamK);
// one place for a jammer, a truck 90 m behind it, and the pilot on the other side
window.field=(o={})=>{G.set.mode='angle';G.set.danger=0;G.start('free','strike');const U=G.units,W=G.world;U.clear();window.vi=0;let s;
 if(o.at)s={x:o.at[0],z:o.at[1]};else for(let i=0;i<40&&!(s&&s.ways.length>1);i++){const x=RR(-330,330),z=RR(-60,330);s=jamT.jamSpot(W,Math.random,[x-40,x+40,z-40,z+40],[])||s}
 const u=U.vehicle('jammer',s.x,s.z,RR(0,6)),back=o.back??90;let a,x,z;for(let i=0;i<60;i++){a=RR(0,6.28);x=s.x+Math.sin(a)*back;z=s.z+Math.cos(a)*back;if(!W.solids.get(x,z)&&!W.tree([x,W.base(x,z)+1.5,z],6)&&!W.solids.get(s.x-Math.sin(a)*330,s.z-Math.cos(a)*330))break}
 const t=U.vehicle('truck',x,z,RR(0,6));u.known=true;
 // guns: a rifle squad and a machine gun round the truck, on Normal. The jammer stands alone, as jamSpot places it
 if(o.guns){G.set.danger=1;const man=(X,Z,e)=>{if(!W.solids.get(X,Z))return U.man(X,Z,e)};for(let i=0;i<6;i++){const b=RR(0,6.28),d=RR(9,24);man(x+Math.sin(b)*d,z+Math.cos(b)*d)}const b=RR(0,6.28),nx=x+Math.sin(b)*16,nz=z+Math.cos(b)*16,v=U.vehicle('nest',nx,nz,F0(nx,nz,s));v.crew=man(nx,nz-.6,{nest:v})}
 return{u,t,a,guns:o.guns}};
const F0=(x,z,s)=>Math.atan2(s.x-x,s.z-z);
window.put=(F,x,z,h,yaw,v)=>{const q=G.q;G.spawn();G.ops.launch.hold='';window.vi=0;q.p=[x,H(x,z)+h,z];q.q=[Math.cos(yaw/2),0,-Math.sin(yaw/2),0];q.v=[Math.sin(yaw)*v,0,-Math.cos(yaw)*v];q.armed=true;q.om=q.om.map(()=>900);G.flown=9;G.base={x:F.u.x-Math.sin(F.a)*700,z:F.u.z-Math.cos(F.a)*700,yaw:0};G.link.reset()};
// way: list of points to fly by, then the target. h: height on the way
window.sortie=(F,T,way,h,o={})=>{const u=F.u,sx=way[0][0],sz=way[0][1],n=way[1]||[T.x,T.z];put(F,sx,sz,h,Math.atan2(n[0]-sx,-(n[1]-sz)),18);while(way.length>2&&Math.hypot(way.at(-1)[0]-T.x,way.at(-1)[1]-T.z)<(o.free||85))way.pop();const S={lift:o.lift,rock:o.rock,beat:o.beat||.6},q=G.q;let i=1,blind=0,gone=0,snow=0,low=1e9,t=0;const V=o.v||22;P.axes=[0,0,0,0,0,0,0,0];
 for(;t<75&&!q.dead;t+=1/60){while(i<way.length&&Math.hypot(way[i][0]-q.p[0],way[i][1]-q.p[2])<26)i++;
  eyes(S,(q,e)=>{const last=i>=way.length,g=last?[T.x-Math.sin(F.a)*(o.short||0),T.y+1.5,T.z-Math.cos(F.a)*(o.short||0)]:[way[i][0],0,way[i][1]];let dx=g[0]-q.p[0],dz=g[2]-q.p[2];const d=Math.hypot(dx,dz);dx+=e[0]*d;dz+=e[2]*d;const l=Math.hypot(dx,dz)||1,end=last&&d<(o.dive||70);if(F.guns&&G.set.danger&&!(last&&d<(T===u?80:34))&&Math.hypot(T.x-q.p[0],T.z-q.p[2])<230){if(t>(S.wt||0)){S.wt=t+RR(.55,1);S.ws=-(S.ws||1)}const k=S.ws*.62,x=dx;dx+=-dz*k;dz+=x*k}const vy=end?(g[1]-q.p[1]+e[1]*d)/Math.max(.25,d/V):hgt(h);vel([dx/l*V,vy,dz/l*V],Math.atan2(dx,-dz),end)});
  step();G.jams.look(1/60);if(G.link.failsafe)gone=1;if(!q.dead){if(G.link.v<.15)blind+=1/60;if(G.link.jam>3)snow+=1/60;low=Math.min(low,Math.hypot(q.p[0]-u.x,q.p[2]-u.z))}if(q.dead||!q.armed&&q.speed<.5)break}
 const why=G.lost?G.lost.why:'-';for(let k=0;k<5;k++)step();return{ok:!T.alive,shot:why==='shot'?1:0,blind,snow,low,t,link:gone,why,p:q.p.slice()}};
window.far=F=>[F.u.x-Math.sin(F.a)*330,F.u.z-Math.cos(F.a)*330];
window.PILOTS={
 // straight: over the top, 30 m up and fast. brave: low and fast through the dark middle, but beside the mast, where the controls still hold, and he keeps rocking the stick by feel so that they do not hit him
 brave:(F,m=38,h=4,v=28,L=.03,rock=.7,beat=.6)=>{const s=Math.random()<.5?-m:m,u=F.u;return sortie(F,F.t,[far(F),[u.x+Math.cos(F.a)*s,u.z-Math.sin(F.a)*s]],h,{v,dive:60,lift:L,rock,beat})},
 straight:F=>sortie(F,F.t,[far(F)],30,{v:28,dive:80}),
 around:F=>{const u=F.u;return sortie(F,F.t,route(far(F),[F.t.x,F.t.z],(x,z)=>{const a=edge(u,x,z);return a>1?1:1+(1-a)*(1-a)*14+2}),14)},
 low:F=>{const u=F.u,W=G.world;return sortie(F,F.t,route(far(F),[F.t.x,F.t.z],(x,z)=>{const a=edge(u,x,z);if(a>1.05)return 1+wood(x,z);const p=a/jamT.jamPast(W,u,x,W.base(x,z)+5,z);return (p>1?1:1+(1-p)*(1-p)*14+2)+(W.solids.get(x,z)?20:0)+wood(x,z)}),4.5,{v:18})},
 dive:(F,h=36,short=3)=>sortie(F,F.u,[far(F)],h,{dive:h*3.4,v:25,short}),
 // at the jammer itself, low all the way: the picture lasts longer down there
 under:F=>sortie(F,F.u,[far(F)],5,{v:22}),
 first:F=>{const a=PILOTS.under(F);const b=PILOTS[F.guns?'low':'straight'](F);return{...b,one:a,ok2:b.ok}}};
window.many=(k,n,o)=>{const a=[];for(let i=0;i<n;i++){const F=field(o);G.link.jamK=o&&o.k||1;G.link.db=o&&o.db||0;a.push(PILOTS[k](F))}return a};0"""
pc=lambda a:f'{100*sum(a)/max(1,len(a)):4.0f} %'
av=lambda a:sum(a)/max(1,len(a))
def size(g):
    print('Bubble, metres from the mast at 10 m height. snow: the first of it, hard: half the picture, dark: no picture, falls: the controls go')
    print(g.evaluate("""(()=>{G.start('free');G.units.clear();const W=G.world,L=G.link,o=[],R=Math.random;Math.random=()=>.5;
     const run=(name,u,a,h,k)=>{L.jamK=k;L.db=0;const r={};for(let d=320;d>4;d-=2){const x=u.x+Math.sin(a)*d,z=u.z+Math.cos(a)*d;L.reset();const base={x,z:z};for(let i=0;i<40;i++)L.update(1/20,[x,W.base(x,z)+h,z],base,[u]);
       if(L.jam>3)r.snow??=d;if(L.v<.5)r.hard??=d;if(L.v<.03)r.dark??=d;if(L.failsafe)r.falls??=d}o.push(name.padEnd(34)+['snow','hard','dark','falls'].map(q=>q+' '+String(r[q]??'-').padStart(4)).join('   '))};
     let best=null,flat=null;for(let i=0;i<400;i++){const x=(i*37%600)-300,z=(i*91%420)-80,y=W.base(x,z),a=i*2.4;let m=0,k=0;const u={x,y,z,alive:true,known:1};for(const d of [40,60,90,130,180,210]){const X=x+Math.sin(a)*d,Z=z+Math.cos(a)*d;const p=jamT.jamPast(W,u,X,W.base(X,Z)+10,Z);m+=p;if(d>50)k+=jamT.jamPast(W,u,X,W.base(X,Z)+4,Z)}if(!flat||m>flat[0])flat=[m,u,a];if(!best||k<best[0])best=[k,u,a]}
     for(const [n,k] of [['standard',1],['Anti-jam',.55],['Long range',1.35]])run('open land, '+n,flat[1],flat[2],10,k);
     run('behind a hill, 4 m up',best[1],best[2],4,1);run('behind a hill, 10 m up',best[1],best[2],10,1);run('behind a hill, 40 m up',best[1],best[2],40,1);run('behind a hill, 4 m up, Anti-jam',best[1],best[2],4,.55);
     const c={x:flat[1].x+Math.sin(flat[2])*18,z:flat[1].z+Math.cos(flat[2])*18},w=W.solid(null,c.x,W.base(c.x,c.z)-2,c.z,22,12,1,flat[2]);run('open land, a house 18 m from it',flat[1],flat[2],6,1);w.y0=w.y1=-999;
     const v={...flat[1],reach:130};run('on the move in a column',v,flat[2],10,1);Math.random=R;return o.join('\\n')})()"""))
P=[None]
# a game of their own for the pilots. The numbers do not depend on how many are used
def ready(p):
    b,g=page(p,320,200,init=ns['MOCK']);g.evaluate(ns['BOT']);g.evaluate(JS);return b,g
def fly(g,n,o='{}',tag=''):
    print('guns' if 'guns' in o else 'nobody shoots',flush=True)
    for k in ['straight','brave','around','low','dive','first']:
        a=[q for l in simlib.pool(ready,lambda g,i:g.evaluate(f"many({k!r},1,{o})"),range(n),p=P[0]) for q in l];x=''
        if k=='first':x=f"the jammer itself: {pc([q['one']['ok'] for q in a])} of dives, {av([q['one']['blind'] for q in a]):.1f} s blind. Then the truck, jammer dead {pc([q['ok'] for q in a if q['one']['ok']])}, still on {pc([q['ok'] for q in a if not q['one']['ok']])}. Hits for each drone sent: {sum(q['ok']+q['one']['ok'] for q in a)/2/n*100:.0f} %"
        print(f"{tag}{k:9s} through {pc([q['ok'] for q in a])}   no picture {av([q['blind'] for q in a]):4.1f} s   snow {av([q['snow'] for q in a]):4.1f} s   link lost {pc([q['link'] for q in a])}   shot {pc([q['shot'] for q in a])}   flight {av([q['t'] for q in a]):4.1f} s   {x}",flush=True)
# In the real missions, on Normal, with everybody shooting. Two ways to the jammer: high and straight at it, and low where the map shows holes in the zone, clear of the guns.
MIS=r"""
window.foes=()=>[...G.units.enemies(),...G.units.vehicles.filter(v=>v.alive&&!v.own&&v.d.gun)];
window.ready=(m)=>{G.set.mode='angle';G.set.danger=1;G.start(m,m==='free'?'strike':undefined);G.uav.live=0;let u;if(m==='front'){for(let i=0;i<3000;i++){if(G.q.dead||G.lost)0;G.q.p=[300,60,700];G.q.v=[0,0,0];G.q.dead=true;step()}G.front.req.length=0;const r=G.front.start('jammer',1,{});if(!r)return null;for(let i=0;i<2400&&!r.g.v.arrived;i++){G.q.dead=true;step()}u=r.g.v}else u=G.units.vehicles.find(v=>v.type==='jammer');u.known=true;
 const l=foes().filter(f=>f!==u).map(f=>[f.x,f.z]);return{u,t:u,l,a:0,guns:1,ways:jamT.jamWays(G.world,u,l).length,near:Math.min(...l.map(q=>Math.hypot(q[0]-u.x,q[1]-u.z)))}};
window.go2=(m,how)=>{const F=ready(m);if(!F)return null;const u=F.u,E=jamT.jamEdge(u,1),s=[u.x+RR(-60,60),Math.min(u.z+E+110,m==='front'?420:u.z+E+110)];F.a=Math.atan2(u.x-s[0],u.z-s[1]);G.lost=null;const h0=G.threats.stat.hits;let r;
 if(how==='straight')r=sortie(F,u,[s],36,{dive:120,v:25,short:3});
 else{const W=G.world,cost=(x,z)=>{const a=edge(u,x,z);let c=1+wood(x,z)+(W.solids.get(x,z)?20:0);if(a<1.05){const p=a/jamT.jamPast(W,u,x,W.base(x,z)+5,z);if(p<1)c+=(1-p)*(1-p)*14+2}for(const q of F.l){const d=Math.hypot(q[0]-x,q[1]-z);if(d<120)c+=2+(1-d/120)*14}return c};let w=null,b=1e9;for(const k of m==='front'?[-1.15,-.6,0,.6,1.15]:[0]){const S=[u.x+Math.sin(k)*300,u.z+Math.cos(k)*300],q=route(S,[u.x,u.z],cost);let c=0;for(const n of q)c+=cost(n[0],n[1]);if(c<b){b=c;w=q}}r=sortie(F,u,w,4,{v:22,free:60})}
 return{...r,ways:F.ways,near:F.near,shot:G.lost&&G.lost.why==='shot'?1:0,x:u.x|0,z:u.z|0}};0"""
def mission(g,m,n):
    g.evaluate(MIS)
    for how in ['straight','low']:
        a=[q for q in (g.evaluate(f'go2({m!r},{how!r})') for _ in range(n)) if q]
        print(f"{m:7s} {how:9s} jammer taken {pc([q['ok'] for q in a])}   shot down {pc([q['shot'] for q in a])}   no picture {av([q['blind'] for q in a]):4.1f} s   link lost {pc([q['link'] for q in a])}   low ways in {av([q['ways'] for q in a]):.1f} of 12, closest enemy {av([q['near'] for q in a]):.0f} m   at {[(q['x'],q['z'],q['why']) for q in a][:6]}",flush=True)
def look_(g):
    # the way into the bubble in open land, the same view sideways and from behind, the vehicle, and the moment it dies
    g.evaluate("""window.F=field({at:[20,250]});window.pic=(d,turn=0,h=9)=>{const q=G.q,u=F.u,a=F.a;q.dead=false;G.lost=null;G.state='fly';document.querySelector('#hud').hidden=false;document.querySelector('#ui').hidden=true;const x=u.x-Math.sin(a)*d,z=u.z-Math.cos(a)*d,W=G.world;
      put(F,x,z,h,Math.PI+a*-1+turn+Math.PI*0,0);const y=Math.atan2(Math.sin(a),-Math.cos(a))+turn;q.q=[Math.cos(y/2)*Math.cos(-.25),Math.cos(y/2)*Math.sin(-.25),-Math.sin(y/2)*Math.cos(-.25),Math.sin(y/2)*Math.sin(-.25)];
      G.mode='acro';G.low=false;G.thr=.4;G.loadLive=true;for(let i=0;i<60;i++){G.link.update(1/60,q.p,G.base,G.units.vehicles.filter(v=>v.type==='jammer'));G.jams.update(1/60);F.u.update(1/60,{});G.fx.update(1/60,G.cam.position)}
      G.camera(.02);G.t=.5;for(let i=0;i<4;i++){G.osd.k=0;G.nav.k=0;G.draw(.09);if(i<3)G.jams.fz=0}ui.ht=0;ui.tick(.3);return [d,+G.link.v.toFixed(2),+G.link.c.toFixed(2),G.jams.side.toFixed(2),jamT.jamU.jam.value.toArray().map(v=>+v.toFixed(2)).join()].join(' ')};0""")
    for d in [260,215,150,110,80,64,45]:
        print(g.evaluate(f"pic({d})"));g.screenshot(path=f'{O}in_{d:03d}.png')
    for n,t in [('left',1.2),('right',-1.2),('behind',3.14)]:
        print(n,g.evaluate(f"pic(120,{t})"));g.screenshot(path=f'{O}side_{n}.png')
    print(g.evaluate("pic(110)"));g.screenshot(path=O+'dies_0.png')
    g.evaluate("F.u.damage(1e3,[0,0,0]);0")
    for k in range(1,6):
        print(g.evaluate("(()=>{for(let i=0;i<14;i++){G.link.update(1/60,G.q.p,G.base,G.jams.list);G.fx.update(1/60,G.cam.position)}for(let i=0;i<3;i++){G.osd.k=0;G.nav.k=0;G.draw(.04)}return G.link.v.toFixed(2)})()"));g.screenshot(path=f'{O}dies_{k}.png')
def car(g):
    g.evaluate("F=field({at:[20,250]});G.set.video=2;0")
    for d in [16,60,150]:
        g.evaluate(f"(()=>{{const u=F.u;for(let i=0;i<200;i++){{u.update(1/30,{{}});G.fx.update(1/30,G.cam.position)}}const c=G.cam,W=G.world;c.fov=30;c.position.set(u.x-{d}*.8,W.base(u.x,u.z)+{d}*.12+3,u.z-{d}*.6);c.lookAt(u.x,u.y+3.5,u.z);G.post.u.mode.value=2;G.post.u.osdA.value=0;G.post.u.jam;jamT.jamU.jam.value.set(0,0,0,0);G.post.held=false;c.updateMatrixWorld();for(let i=0;i<4;i++){{G.post.u.time.value+=.1;G.post.render(G.scene,c,{.42 if d<100 else .3},0)}}}})()");g.screenshot(path=f'{O}car_{d}.png')
def request(g):
    # the request as the player gets it: is it called, does it clear, what it says, and what the map shows
    print(g.evaluate(r"""(()=>{const o=[];for(const kill of [1,0]){G.start('front');const said=[];const P=G.front,ra=P.say;P.say=function(r,k,...a){const o=ra.call(this,r,k,...a);if(r.type==='jammer')said.push(k+' '+JSON.stringify(o));return o};for(let i=0;i<300;i++){G.q.dead=true;G.input.poll();G.fly(1/60)}G.front.req.length=0;const h=G.front.F.adv.slice();const r=G.front.start('jammer',1,{});let t=0,k=0;while(!r.over&&t<200){G.q.dead=true;G.input.poll();G.fly(1/60);t+=1/60;if(r.told&&!k){k=t}if(kill&&k&&t>k+20)r.g.v.damage(1e3,[r.g.v.x,r.g.v.y,r.g.v.z])}o.push((kill?'killed':'left alone')+': told at '+k.toFixed(0)+' s, on the map '+r.g.v.known+', over at '+t.toFixed(0)+' s, said '+said.join(' ')+', asked as: '+r.text)}return o.join('\\n')})()"""))
def lost(g):
    # lost inside the bubble: over the mast the link goes, it falls and says so. Shot or crashed in the snow: the static of strike.js alone, no jamming left in it
    g.evaluate("""window.sit=(how)=>{const F=field({at:[20,250]});G.link.jamK=1;put(F,F.u.x-Math.sin(F.a)*(how==='link'?150:70),F.u.z-Math.cos(F.a)*(how==='link'?150:70),14,Math.atan2(Math.sin(F.a),-Math.cos(F.a)),24);P.axes=[0,-.12,0,0,0,0,0,0];const o=[];let n=0,k=0;
      const y=()=>{const c=G.ops.tv.card,A=G.ops.tv.now;return[(n/60).toFixed(2),G.lost?G.lost.why:'fly','v'+G.link.v.toFixed(2),'jam'+jamT.jamU.jam.value.x.toFixed(2),'static'+A.n.toFixed(2),'held'+(G.post.held?1:0),c?c.title+' / '+c.sub:''].join(' ')};window.go1=(m)=>{for(let i=0;i<m;i++){if(!G.lost)vel([Math.sin(F.a)*24,hgt(12),Math.cos(F.a)*24],Math.atan2(Math.sin(F.a),-Math.cos(F.a)));step();n++;G.jams.look(1/60);if(G.lost)break}G.osd.k=0;G.draw(.03);return y()};window.go3=(m)=>{for(let i=0;i<m;i++){step();n++}G.osd.k=0;G.draw(.03);return y()};0};0""")
    for how in ['link','shot','crash']:
        g.evaluate(f"sit('{how}');0")
        if how=='link':
            for _ in range(60):
                y=g.evaluate("go1(20)")
                if g.evaluate("!!G.lost"):break
        else:g.evaluate("go1(40)");g.evaluate(f"G.lose('{how}');0")
        for k,m in enumerate([2,20,50,40,40]):
            print(how,g.evaluate(f"go3({m})"),flush=True)
            if k<4:g.screenshot(path=f'{O}lost_{how}_{k}.png')
def brief(g):
    g.evaluate("G.toMenu();0")
    for m in ['free']:
        g.evaluate(f"ui.brief('{m}');0");g.wait_for_timeout(300);g.locator('#b-map').screenshot(path=f'{O}brief_{m}.png')
if __name__=='__main__':
    A=sys.argv[1:] or ['size','fly'];num=lambda k,d:int(A[A.index(k)+1]) if k in A and A.index(k)+1<len(A) and A[A.index(k)+1].isdigit() else d
    with sync_playwright() as p:
        P[0]=p;look='look' in A
        b,g=page(p,960 if look else 320,560 if look else 200,init=ns['MOCK']);g.evaluate(ns['BOT']);g.evaluate(JS)
        if 'size' in A:size(g)
        if 'fly' in A:
            print('\nA truck 90 m behind the jammer, the pilot on the other side');fly(g,num('fly',40))
        if 'guns' in A:fly(g,num('guns',40),'{guns:1}')
        if 'parts' in A:
            for t,o in [('Anti-jam   ','{k:.55,db:-5}'),('Long range ','{k:1.35,db:7}')]:fly(g,num('parts',30),o,t)
        for m in ['front','free']:
            if m in A:mission(g,m,num(m,8))
        if look or 'request' in A:request(g)
        if look:look_(g);car(g)
        if look or 'lost' in A:lost(g)
        if look or 'brief' in A:brief(g)
        b.close()
