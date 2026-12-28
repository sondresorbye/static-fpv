# The campaign, flown by a scripted pilot. python3 camp.py [run|pics|menu|cp] [tur|daggry] [good|poor] ...
# run: whole missions, prints when every beat began, what was said, and the longest time nothing happened.
# pics: a picture through the pilot's camera at each named moment -> /tmp/camp. cp: checkpoints, restart, skipping, leaving. menu: the pages.
from lib import *
import json
exec(open('play.py').read().split('with sync_playwright')[0])
OUT=os.environ.get('OUT','/tmp/camp/');os.makedirs(OUT,exist_ok=True)
PILOT=r"""
G.snd.start=()=>{};window.SK={v:22,miss:0,slow:0};
window.D2=(a,b)=>Math.hypot(a.x-(b.x??b[0]),a.z-(b.z??b[2]));
// aims ahead of something that moves
window.at=(u,o={})=>{const q=G.q.p,t=D2(u,q)/22,v=u.driver?u.v:0,e=SK.miss?SK.miss*Math.sin(G.sent*2.3):0;return [u.x+Math.sin(u.yaw)*v*t+e,u.y+(u.d?u.d.size[1]*.55:.9),u.z+Math.cos(u.yaw)*v*t+e*.6]};
// comes down early, so that it does not pass over the top
window.hit=(u,o)=>{const a=at(u);a[1]=u.y+.5-.4*Math.max(0,G.q.p[1]-u.y-1);return bot(a,o)};
window.near=(l)=>l.slice().sort((a,b)=>D2(a,G.q.p)-D2(b,G.q.p))[0];
window.way=[];
window.fly={
 tur(S){if(SK.none)return bot([G.q.p[0],0,G.q.p[2]-30],{hold:200,agl:14,dive:0});const b=S.beat.id,q=G.q.p,B=G.world.ruins['Farm'];
  if(b==='tunet'&&(q[0]>172||q[2]<1027)){const u=S.uaz;return hit(u,{v:19,agl:5,dive:34})}
  if(b==='jordet'||b==='tunet'){const p=S.pick,u=S.uaz;
   const W=[[-160,1088],[-100,1096.5],[-40,1101.5],[30,1094],[84,1072.6],[116,1059],[142,1048.7],[166,1038.4],[186,1031]];
   if(window.ws!==G.sent){window.ws=G.sent;window.wi=0}
   while(wi<W.length-1&&W[wi][0]<q[0]+(wi>4?5:9))wi++;
   const w=W[wi],y=G.world.height(w[0],w[1]);
   if(SK.over&&q[0]>60)return bot(at(u.alive?u:p),{v:20,agl:12,dive:26});
   return bot([w[0],y+(wi>4?1.9:3.2),w[1]],wi>4?{dive:99}:{v:Math.min(21,Math.max(9,p.v+(p.x-q[0]-22)*.4)),agl:3,dive:0});}
  if(b==='veien'){const l=S.l.filter(l=>l.v.alive).map(l=>l.v),m=S.l.flatMap(l=>l.in?l.men.filter(a=>a.alive).map(a=>a.m):[]);const t=near(l.length?l:m);if(t)return hit(t,{v:SK.v+3,agl:7,dive:36});return bot([20,0,900],{hold:40,agl:9})}
  if(b==='kvern'){if(window.wk!==G.sent){window.wk=G.sent;window.way=SK.direct?[]:[[60,812],[120,790]]}
   const w=window.way[0];if(w){if(Math.hypot(w[0]-q[0],w[1]-q[2])<16)window.way.shift();return bot([w[0],0,w[1]],{v:21,agl:5,dive:0})}
   const e=SK.miss*2*Math.sin(G.sent*2.1);return bot([100+e,G.world.height(100,742)+2,742+e],{v:SK.v,agl:7,dive:38})}
  return bot([20,0,900],{hold:40,agl:9});}
};
fly.daggry=(S)=>{if(SK.none)return bot([G.q.p[0],0,440],{hold:200,agl:14,dive:0});const b=S.beat.id,q=G.q.p,E=S.foes.filter(a=>a.alive&&!a.m.yields).map(a=>a.m),V=G.units.vehicles.filter(v=>v.alive&&!v.old&&!v.own),o={v:SK.v-3,agl:6,dive:32};
 const idle=()=>bot([24+10*Math.sin(S.t*.2),0,q[2]-60],{hold:Math.abs(q[2]-458)<4?99:q[2]<458?99:0,agl:7,dive:0,v:8});
 if(b==='lytteposten'){const L=S.sq.q.lo.a.m,l=E.filter(m=>D2(m,L)>6.6);return l.length?hit(near(l),o):idle()}
 if(b==='stille'||b==='opprop')return idle();
 if(b==='krateret'&&S.nest&&S.nest.alive){if(window.wk!==G.sent){window.wk=G.sent;window.way=SK.direct?[]:[[-60,430],[-112,372]]}const w=way[0];if(w){if(Math.hypot(w[0]-q[0],w[1]-q[2])<15)way.shift();return bot([w[0],0,w[1]],{v:19,agl:6,dive:0})}return hit(S.nest,o)}
 if(b==='lettingen'){const l=V.filter(v=>/tank|ifv/.test(v.type));const U=G.ops.support;if(U.stock.arty&&!SK.over){window.k3=(window.k3||0)+1;G.input.keys.Digit3=k3%90>10&&k3%90<60;if(k3%90===11)G.input.edge.Digit3=1}else G.input.keys.Digit3=false;return S.cease?idle():l.length?hit(near(l),{...o,dive:40}):idle()}
 const h=V.filter(v=>v.v>0||v.type==='ifv'||v.type==='tank'),l=h.length?h:E;return l.length?hit(near(l),o):idle()};
const cl=(v,a,b)=>v<a?a:v>b?b:v;
// Under the Canopy: along the way the rider takes, low, between the trunks, and straight at him when he is close
window.free=(x,y,z)=>{const q=G.q.p,d=Math.hypot(x-q[0],z-q[2])||1,n=Math.min(d,17);for(let s=1.2;s<n;s+=.6){const t=G.world.tree([q[0]+(x-q[0])*s/d,q[1]+(y-q[1])*s/d,q[2]+(z-q[2])*s/d],.42);if(t&&(t.trunk||s<9))return false}return true};
window.thread=(x,y,z,o)=>{const q=G.q.p,d=Math.hypot(x-q[0],z-q[2])||1,nx=-(z-q[2])/d,nz=(x-q[0])/d;let e=0;for(const k of [0,.8,-.8,1.6,-1.6,2.5,-2.5,3.6,-3.6,5,-5,7,-7])if(free(x+nx*k,y,z+nz*k)){e=k;break}
 const X=x+nx*e,Z=z+nz*e,g=d<(o.dive||0)?1:Math.max(1,45/d);bot([q[0]+(X-q[0])*g,y,q[2]+(Z-q[2])*g],g>1?{...o,dive:999,hold:.01}:o);const f=G.q.rotate(0,0,-1,[]),a=Math.atan2(X-q[0],-(Z-q[2]))-Math.atan2(f[0],-f[2]),A=Math.atan2(Math.sin(a),Math.cos(a));P.axes[0]=cl(P.axes[0]+A*(SK.over?.5:1.5),-.8,.8);P.axes[3]=cl(A*1.6,-.8,.8)};
window.along=(L,v,agl,look=4)=>{const q=G.q.p;let i=0,b=1e9;L.forEach((p,k)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[2]);if(d<b)b=d,i=k});const n=L.length-1,p=L[Math.min(n,i+look)],w=L[Math.min(n,i+look*2)],c=L[i],a=Math.atan2(p[0]-c[0],p[1]-c[1]),e=Math.atan2(w[0]-p[0],w[1]-p[1]),k=Math.abs(Math.atan2(Math.sin(a-e),Math.cos(a-e)));
 thread(p[0],G.world.height(...p)+agl,p[1],{v:Math.min(v,v*1.12-k*9),agl,dive:0});return i};
// SK.know: has learned the mission. Waits for the swerve, turns low with the footpath, goes around the guns. Without it: straight at what is seen, SK.react s late
fly.kroner=(S)=>{const q=G.q.p,r=S.r,ph=SK.ph||0;if(SK.none)return bot([q[0],0,q[2]-30],{hold:200,agl:14,dive:0});
 const PL=G.world.ways.path.line,k=SK.know;
 if(S.beat.id==='hunter'){if(SK.over)return bot([q[0]+20,0,q[2]-40],{v:15,agl:7,dive:0});
  const g=GP()[S.shook||0],gd=g?D2(g,q):99;if(g&&gd<(k?46:21)&&(q[0]-g.x)*Math.sin(g.yaw)+(q[2]-g.z)*Math.cos(g.yaw)<0)return bot([g.x+Math.sin(g.yaw)*6,g.y+g.h*.45,g.z+Math.cos(g.yaw)*6],{v:k?SK.v-4:SK.v-1,agl:1,dive:99});
  return along(PL,k?SK.v-4:SK.v-(S.t<9?5:2),k?1.8:3.3)}
 if(!r)return bot([q[0],0,q[2]-20],{hold:200,agl:4,dive:0});
 const v=r.v,d=D2(v,q),e=SK.miss?SK.miss*Math.sin(G.sent*2.3+S.t*.9+ph):0,X=Math.sin(v.yaw),Z=Math.cos(v.yaw);
 if(k&&S.beat.id==='bridge'&&S.span.up){const c=S.span.box,D=D2(c,q);return D>40?along(r.way.line,SK.v+2,2.6):thread(c.x+e*.6,c.y1+.1,c.z+e*.4,{v:SK.v+4,agl:.6,dive:22})}
 if(k&&S.beat.id==='bridge'&&!S.span.up){const c=S.span.box,D=D2(c,v);const L=r.way.line,i=L.reduce((b,p,n)=>Math.hypot(p[0]-c.x,p[1]-c.z)<Math.hypot(L[b][0]-c.x,L[b][1]-c.z)?n:b,0),w=L[i-24],e=Math.hypot(w[0]-q[0],w[1]-q[2]);
  // waits where the gun does not see him, lets the rider pass, and follows him down to the brook
  if(q[2]>c.z&&r.at<i*3-62)return e<10||q[2]<w[1]?bot([L[i-18][0],0,L[i-18][1]],{hold:200,agl:2.8,dive:.01}):along(L,Math.min(12,2+e*.33),2.8)}
 if(k&&S.beat.id==='bridge'&&r.sit)return bot([q[0],0,q[2]-9],{hold:30,agl:5});
 if(r.sit&&r.n===2)return d>(k?11:26)?along(r.way.line,k?(d<95?7.6:15):SK.v-9,2.4):thread(v.x,v.y+.8,v.z,{v:k?7.6:14,agl:1.4,dive:20});
 if(r.sit)return along(r.way.line,SK.v-6,2.6);
 if(SK.over)return d<40?thread(v.x+X*r.sp*d/25+e*.55,v.y+.7,v.z+Z*r.sp*d/25+e*.4,{v:SK.v+2,agl:1.6,dive:30}):thread(v.x,v.y+3,v.z,{v:SK.v,agl:4,dive:20});
 // the first one leaves the road in the same places: stay on it, stop short of where he comes out, and take him there
 if(k&&S.beat.id==='road'){const u=r.cuts.find(c=>r.at<c.to+12);if(u){const R=G.world.ways.road.line,e=Math.hypot(u.b[0]-q[0],u.b[1]-q[2]);
  if(r.at>u.to-9&&d<30){const t=Math.min(1.4,d/Math.max(6,G.q.speed));return thread(v.x+X*r.sp*t*.9+window.er(),v.y+.75,v.z+Z*r.sp*t*.9+window.er(1),{v:SK.v,agl:1.4,dive:18})}
  if(r.at>u.from)return e<19?bot([u.b[0],0,u.b[1]],{hold:40,agl:3.2,dive:.01}):along(R,Math.min(SK.v,2+e*.33),2.8,3);
  return along(R,d>30?SK.v+1:r.sp+(d-20)*.3,2.4,3)}}
 // the moment: right after he has moved over
 const go=k?(r.wade()||r.toT>0&&r.toT<1.15)||r.brake>0||window.sk1===G.sent:true;
 if(d<(k?13:16)&&go&&G.flown>(SK.react||0)){window.sk1=G.sent;const cs=Math.max(4,G.q.speed-r.sp),t=Math.min(1.2,d/cs),sv=k?(r.sideV||0)*Math.min(t,.35):0;
  return thread(v.x+X*r.sp*t*.9+Math.cos(v.yaw)*sv+e*.5,v.y+.75,v.z+Z*r.sp*t*.9-Math.sin(v.yaw)*sv+e*.4,{v:SK.v+4,agl:1.2,dive:16})}
 if(d>16)window.sk1=0;
 // who does not know goes where he went, and on the road when he sees him there
 return along(r.cuts&&!r.cuts.some(c=>r.at>c.from&&r.at<c.to)?G.world.ways.road.line:r.way.line,d>30?SK.v+1:d>13?r.sp+4:r.sp+.5,2.1,3)};
window.er=(i)=>SK.miss*.55*Math.sin(G.sent*2.3+G.story.t*.9+(SK.ph||0)+(i?1.3:0));
window.GP=()=>G.story.def.gaps;
window.go1=()=>{const S=G.story;if(S&&!G.q.dead&&!G.ops.launch.hold){SK.slow&&G.sent%2&&(window.sl=window.sls===G.sent?sl+1:0,window.sls=G.sent,sl<SK.slow*60)?bot([G.q.p[0]-Math.sin(G.base.yaw)*9,0,G.q.p[2]-9],{hold:30,agl:9}):fly[S.id](S);if(SK.react){const t=S.t,p=SK.ph||0,w=(a,b)=>(SK.shake||.08)*(Math.sin(t*a+p*3)+Math.sin(t*b+p*5));P.axes[0]+=w(2.1,5.3);P.axes[1]+=w(1.7,4.1);P.axes[3]+=w(1.3,3.7)}}else P.axes=[0,0,-.2,0,0,0,0,0];step()};
// puts the drone at p (height over the ground) looking towards t, for pictures of a certain moment
window.stand=(p,t,o=-.62)=>{const w=G.world,q=G.q;if(q.dead||G.lost){G.lost=null;q.dead=false}G.obsOn=false;q.armed=true;q.p=[p[0],w.height(p[0],p[2])+p[1],p[2]];const y=Math.atan2(p[0]-t[0],p[2]-t[1]),a=Math.cos(y/2),b=Math.sin(y/2),c=Math.cos(o/2),d=Math.sin(o/2);q.q=[a*c,a*d,b*c,-b*d];q.v=[-Math.sin(y)*14,0,-Math.cos(y)*14];G.link.v=G.link.c=.95;G.vidHit=0;G.ops.cut.stop();G.camera(.01);G.world.update(.02,G.cam.position)};
// until something is true, at most n seconds
window.till=(f,n=60)=>{for(let i=0;i<n*60&&G.state==='fly';i++){go1();if(f&&f(G.story))return (i/60).toFixed(1)}return f?'aldri':'ferdig'};
window.info=()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;return i.calls+' kall '+(i.triangles/1e6).toFixed(2)+' M tri'};
// beats with start and length, and the longest stretch without an event
window.table=()=>{const S=window.lastS,L=S.log,o=[],B=[];for(const e of L)if(e[2].startsWith('beat '))B.push([e[0],e[2].slice(5),0,0]);B.forEach((b,i)=>{const e=i+1<B.length?B[i+1][0]:S.t;b[2]=e-b[0];let p=b[0],m=0,w=0;for(const x of L)if(x[0]>=b[0]&&x[0]<=e){if(x[0]-p>m){m=x[0]-p;w=p}p=x[0]}if(e-p>m){m=e-p;w=p}b[3]=m;b[4]=w});return B.map(b=>[b[1],+b[0].toFixed(1),+b[2].toFixed(1),+b[3].toFixed(1),+(b[4]||0).toFixed(1)])};
0"""
SKILL={'good':"SK={v:23,miss:0,slow:0}",'mid':"SK={v:20,miss:1.6,slow:2}",'poor':"SK={v:17,miss:3.4,slow:5,over:1,direct:1}",'A':"SK={v:22,miss:.7,slow:0,react:2}",'B':"SK={v:22,miss:.7,slow:0,react:.6,know:1}",'none':"SK={v:17,miss:0,slow:0,none:1}"}
def boot(p,w=1280,h=720):
    b,g=page(p,w,h,init=MOCK);g.evaluate(BOT);g.evaluate(PILOT);return b,g
def snap(g,n): g.evaluate("G.draw(.06);G.draw(.06);ui.ht=0;ui.tick(.3)");g.screenshot(path=OUT+n+'.png');print('   bilde',n,g.evaluate("[+(G.story?G.story.t:0).toFixed(1),G.story&&G.story.beat.id].join(' ')+' '+info()"),flush=True)
def start(g,m,sk='good',beat=None): g.evaluate(f"{SKILL[sk]};G.set.danger={os.environ.get('DANGER','1')};G.camp.mem.d.at=null;G.start('{m}');lastS=G.story;0")
def run(g,m,sk,say=False):
    t0=time.time();start(g,m,sk);r=g.evaluate("till(null,%s)"%os.environ.get("SEC","900"));s=g.evaluate("({t:+G.story.t.toFixed(1),state:G.state,sent:G.sent,left:G.left,m:G.story.m,men:G.men,own:G.ownLost,back:G.story.log.filter(l=>l[2]==='fall back').length,breach:G.story.log.filter(l=>l[2]==='breach').length,retry:G.story.log.filter(l=>l[2]==='retry').length,lost:G.story.log.filter(l=>l[2].startsWith('lost')).map(l=>l[2].slice(5).split(" ")[0]).join(' ')})")
    print(m,sk,r,json.dumps(s,ensure_ascii=False),'ekte tid',round(time.time()-t0))
    for r in g.evaluate("table()"): print('   %-10s start %6.1f  varer %5.1f  lengste ro %4.1f (fra %.1f)'%tuple(r))
    if say:
        for l in g.evaluate("lastS.log.filter(l=>!/^(blast|nearmiss|radio|hurt|dodged)$/.test(l[2])).slice(0,150)"): print('   %6.1f %-9s %s'%tuple(l))
    return s
# name, how far to fly first (a condition on the story S, with q = the drone's place), at most so many seconds
MOMENTS={'tur':[('01start','S.t>1.3',9),('02jakt','S.t>4.2',9),('03stolpe','S.log.some(l=>l[2]==="snap")',20),('04lave_inn','q[0]>118',25),('05lave','q[0]>146',9),('06tunet','S.beat.id=="tunet"&&q[0]>174',9),('07treff','S.G.lost&&S.G.obsOn&&S.G.lost.t>.5',12),
 ('08veien','S.beat.id=="veien"&&S.G.flown>1.4',40),('09naer','S.beat.id=="veien"&&S.l.some(l=>l.v.alive&&D2(l.v,q)<30)',30),('10snur','S.l.some(l=>l.turned&&l.v.alive&&l.d.at>22)&&!S.G.q.dead',30),('11jakt','S.l.some(l=>l.turned&&l.v.alive&&D2(l.v,q)<26)&&!S.G.q.dead',30),('12kvern','S.beat.id=="kvern"&&S.G.flown>3.2',40),('13topp','S.beat.id=="kvern"&&q[1]>1.5&&q[2]<800',30),('14tank','S.beat.id=="kvern"&&D2({x:100,z:742},q)<24',40),
 ('15brann','S.beat.id=="brannen"&&S.view&&S.view.t>.75',40),('16brann2','S.view&&S.view.t>2.6',9),('17taarn','S.k.tower.a>.7',12),('18vann','S.log.some(l=>l[2]=="tower")&&S.view.t>7',12),('19tall','S.beat.id=="tallet"&&S.view&&S.view.t>7',30)],
 'daggry':[(n,None if n[:2]!='01' else 'lytteposten',f,t,*s) for n,f,t,*s in [('01start','S.t>.9',9),('02graven','S.t>2.6',9,'[4,3.4,447],[-6,380],-.5'),('03bluss','S.sky.lit>.6',14,'[-2,5,376],[-10,330],-.35'),('04speider','S.t>8.5',30,'[-15,3.4,374],[-24,346],-.42')]]+[
 ('05loper','lytteposten','S.sq.q.lo.a.q.length>0&&S.sq.q.lo.a.m.z>403',80,'[-7,3.2,391],[2,440],-.4'),('06lykter','royken','S.lamps.some(v=>v.alive&&v.z>303)',20,'[28,5,386],[30,300],-.42'),('07naer','royken','S.lamps.some(v=>v.alive&&D2(v,q)<24)&&!S.G.q.dead',20),('08storm','royken','S.foes.filter(a=>a.alive&&!a.on&&a.m.z>338).length>2',70,'[24,5,392],[14,350],-.42'),
 ('09krater','krateret','S.t>9&&S.muz>.6',30,'[-32,4,413],[-66,370],-.45'),('10reiret','krateret','S.t>13&&S.muz>.6',30,'[-102,5,330],[-84,352],-.55'),('11stille','stille','S.t>14',30,'[14,3.2,446],[24,400],-.35'),('12lysner','lettingen','S.sky.now.d<.013',30,'[20,8,440],[14,280],-.3'),('13linja','lettingen','S.t>10.5',30,'[20,7,380],[10,280],-.3'),('14stotet','lettingen','!S.cease&&S.t>24',60,'[2,6,382],[20,300],-.4'),('15salve','lettingen','S.log.some(l=>l[2]=="salvo"&&S.t-l[0]>6.6)',60,'[22,9,440],[22,340],-.35'),('16siste','siste','S.last&&S.last.alive&&S.last.driver.at>50',60,'[30,3,424],[22,370],-.35'),('17naer','siste','S.last&&D2(S.last,q)<22&&!S.G.q.dead',30),('18morgen','opprop','S.t>15',60,'[0,4.5,411],[24,452],-.4'),('19opprop','opprop','S.log.some(l=>/Tully: Joss/.test(l[2]))',60,'[14,5.5,458],[30,390],-.3')]}
NR='S.r&&!S.G.q.dead&&!S.r.down&&D2(S.r.v,q)<'
MOMENTS['kroner']=[('01start',None,'S.t>1.2',9),('02follow',None,NR+'30',30),('03off','road','S.r&&S.r.at>S.r.cuts[0].from+1',20,'[S.r.cuts[0].a[0]+7,1.9,S.r.cuts[0].a[1]+10],[S.r.v.x,S.r.v.z],-.5'),('03under','road','S.r&&S.r.at>199',20,'[S.r.v.x+Math.sin(S.r.v.yaw)*13,1.5,S.r.v.z+Math.cos(S.r.v.yaw)*13],[S.r.v.x,S.r.v.z],-.5'),('03out','road','S.r&&S.r.at>S.r.cuts[0].to-5',25,'[S.r.cuts[0].b[0]+9,2,S.r.cuts[0].b[1]+13],[S.r.v.x,S.r.v.z],-.5'),('04side',None,NR+'99&&S.t>14',30,'[S.r.v.x+Math.cos(S.r.v.yaw)*4.2+Math.sin(S.r.v.yaw)*3,1.6,S.r.v.z-Math.sin(S.r.v.yaw)*4.2+Math.cos(S.r.v.yaw)*3],[S.r.v.x,S.r.v.z],-.5'),
 ('05hit','road','S.r&&S.G.lost&&S.G.obsOn&&S.G.lost.t>.5||!S.r&&S.t>9',60),('06listen','still',NR+'40&&S.r.sit',40),('07sits','still','S.t>3',40,'[S.r.v.x+3.4,1.5,S.r.v.z+3.4],[S.r.v.x,S.r.v.z],-.55'),
 ('08gap1','hunter','S.shook==0&&D2(S.def.gaps[0],q)<26&&!S.G.q.dead',40),('09hunter','hunter','S.G.threats.air.h&&S.G.threats.air.h.t>1',40,'[S.def.gaps[0].x-Math.sin(S.def.gaps[0].yaw)*13+2,2.4,S.def.gaps[0].z-Math.cos(S.def.gaps[0].yaw)*13],[S.def.gaps[0].x,S.def.gaps[0].z],-.42'),('10gap2','hunter','S.shook==1&&D2(S.def.gaps[1],q)<17&&!S.G.q.dead',40),('11gap3','hunter','S.shook==2&&D2(S.def.gaps[2],q)<17&&!S.G.q.dead',60),
 ('12bridge','bridge','S.span.up&&D2(S.span.box,q)<30&&!S.G.q.dead',40),('13side','bridge','S.t>2',30,'[S.span.box.x-9,3.2,S.span.box.z+15],[S.span.box.x+1,S.span.box.z-3],-.45'),('14down','bridge','!S.span.up&&S.t>19',40,'[S.span.box.x-6,3,S.span.box.z+10],[S.span.box.x,S.span.box.z],-.55'),('15wade','bridge','S.r&&S.r.wade()',60,'[S.r.v.x-5,1.8,S.r.v.z+4],[S.r.v.x,S.r.v.z],-.5'),
 ('16map','map','S.view&&S.view.t>4',90),('17ring','map','S.view&&S.view.t>17',60)]
if __name__=='__main__':
    a=sys.argv[1:] or ['run'];ms=[m for m in a if m in('tur','daggry','kroner')] or ['tur','daggry','kroner'];sk=[s for s in a if s in SKILL] or ['good','mid','poor']
    with sync_playwright() as p:
        if 'run' in a:
            b,g=boot(p,640,360)
            for m in ms:
                for s in sk: run(g,m,s,'say' in a)
            b.close()
        if 'pics' in a:
            only=[x for x in a if x[:2].isdigit()]
            for m in ms:
                b,g=boot(p);start(g,m,sk[0])
                for x in MOMENTS[m]:
                    # a beat after the name: starts from that checkpoint
                    n,bt,f,t,*st=x if x[1] is None or x[1].isalpha() else (x[0],None,*x[1:])
                    if only and n[:2] not in only and bt: continue
                    if bt: g.evaluate(f"{SKILL[sk[0]]};G.camp.from={{id:'{m}',beat:'{bt}',m:{{line:1,lost:{{}},krater:1,krok:0,barn:1,fled:0,stop:0,wreck:null,told:0}}}};G.start('{m}');lastS=G.story;window.wk=0;0")
                    r=g.evaluate(f"till(S=>{{const q=S.G.q.p;return {f}}},{t})")
                    if r=='aldri': print('   ikke nådd:',n,g.evaluate("G.story&&G.story.beat.id+' '+G.story.t.toFixed(1)"));continue
                    if not only or n[:2] in only:
                        if st: g.evaluate(f"(S=>stand({st[0]}))(G.story);0")
                        snap(g,m+n)
                b.close()
        ok=lambda n,c,x='':print(('OK   ' if c else 'FEIL ')+n,x,flush=True)
        if 'cp' in a:
            b,g=boot(p,960,540)
            W="JSON.stringify([[...G.world.solids.m.values()].reduce((s,l)=>s+l.length,0),G.scene.children.length,G.world.murk>1e6,+G.world.scene.fog.density.toFixed(5),G.units.men.length>99])"
            g.evaluate("G.start('tur');G.toMenu();G.camp.mem.d.at=null;ui.show('menu')");w0=g.evaluate(W);g.evaluate("SK={v:20,miss:0,slow:0};0")
            ok('Start',g.evaluate("document.querySelector('#c-go').textContent")=='Start: Last Light');g.click('#c-go');ok('  først kortet',g.evaluate("ui.cur+ui.mid")=='brieftur');g.click('#b-start');ok('knappen starter oppdrag 1',g.evaluate("G.state+G.mid+G.story.beat.id")=='flyturjordet')
            g.evaluate("till(S=>S.beat.id=='veien',120)")
            r=g.evaluate("(()=>{const t=performance.now(),S=G.story,b=S.beat.id;S.retry('any.empty');let n=0;while(S.again&&n<300){step();n++}return [b,S.beat.id,n/60,performance.now()-t,G.q.dead,G.ops.launch.hold,G.left]})()");ok('tilbake til sjekkpunktet på under to sekunder',r[0]==r[1]=='veien' and r[2]+r[3]/1000<2 and not r[4],r)
            g.evaluate("G.pause()");ok('pause viser sjekkpunkt',g.evaluate("!document.querySelector('#p-cp').hidden&&document.querySelector('#p-skip').hidden"));g.click('#p-cp');ok('fra pausen',g.evaluate("G.state+G.story.beat.id")=='flyveien')
            g.evaluate("for(let i=0;i<200;i++)go1();G.pause()");g.click('#p-quit');w1=g.evaluate(W);ok('menyen, og kartet er som før',g.evaluate("G.state")=='menu' and w0==w1,(w0,w1))
            ok('fortsett fra sjekkpunkt',g.evaluate("document.querySelector('#c-go').textContent")=='Continue: Last LightThe road' and 'the road' in g.evaluate("document.querySelector('#camp .now').textContent"),g.evaluate("document.querySelector('#c-go').textContent+' | '+document.querySelector('#camp .now').textContent"));g.click('#c-go');ok('  i samme del',g.evaluate("G.story.beat.id")=='veien')
            # everything skipped, one part at a time
            g.evaluate("G.story.tries=2;G.pause()");ok('hopp over vises etter to forsøk',g.evaluate("!document.querySelector('#p-skip').hidden"));g.click('#p-skip');ok('hoppet til',g.evaluate("G.story.beat.id")=='kvern',g.evaluate("G.story.beat.id"))
            g.evaluate("till(S=>S.view,90)");r=g.evaluate("(()=>{const S=G.story;let n=0;while(S.beat.id==='brannen'&&n<900){P.axes[0]=n>60&&n%40<20?.9:0;step();n++}return [n/60,S.beat.id]})()");ok('film kan hoppes over',4<r[0]<9,r)
            g.evaluate("till(null,60)");g.wait_for_timeout(300);ok('ferdig, neste er Daggry',g.evaluate("ui.cur+document.querySelector('#c-next').textContent"),g.evaluate("document.querySelector('#d-why').textContent"));g.screenshot(path=OUT+'side_slutt1.png')
            g.keyboard.press('Enter');g.wait_for_timeout(100);ok('Enter går videre',g.evaluate("G.state+G.mid")=='flydaggry',g.evaluate("JSON.stringify(G.camp.mem.d.facts)"))
            seen=[]
            for i in range(9):
                g.evaluate("till(null,4)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly':break
            ok('hele Daggry kan hoppes gjennom','opprop' in seen,seen)
            g.evaluate("till(null,90)");g.wait_for_timeout(300);g.screenshot(path=OUT+'side_slutt2.png');ok('ferdig',g.evaluate("G.state")=='end',g.evaluate("document.querySelector('#d-why').textContent+' neste: '+G.camp.after"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('menyen til slutt',g.evaluate("document.querySelector('#camp .now b').textContent")=='Under the Canopy' and g.evaluate(W)==w0,g.evaluate(W))
            # Under the Canopy: lost, back to the same part from the button, then one part at a time to the end
            g.evaluate("SK={v:17,none:1};G.start('kroner');lastS=G.story;till(S=>S.failed&&S.failed.open,90)");ok('Under the Canopy kan tapes',g.evaluate("!lastS.over&&document.querySelector('#fail p').textContent")=='You let the first rider get home.',g.evaluate("document.querySelector('#fail').textContent"))
            r=g.evaluate("(()=>{const t=performance.now();document.querySelector('#fail .go').click();let n=0;do{step();n++}while(G.q.dead&&n<200);return [G.state,G.story.beat.id,n/60+(performance.now()-t)/1000]})()");ok('  og er tilbake på under to sekunder',r[0]=='fly' and r[1]=='road' and r[2]<2,r)
            seen=[]
            for i in range(5):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly':break
            g.evaluate("till(null,60)");g.wait_for_timeout(300);ok('  hele kan hoppes gjennom',g.evaluate("G.state")=='end' and 'map' in seen,(seen,g.evaluate("JSON.stringify(G.camp.mem.d.facts)")))
            g.evaluate("G.toMenu()");ok('  kartet er som før',g.evaluate(W)==w0,(w0,g.evaluate(W)))
            g.evaluate("G.start('front');for(let i=0;i<120;i++)step();0");ok('Frontlinjen virker etterpå',g.evaluate("G.state+G.mid+!!G.story")=='flyfrontfalse');g.evaluate("G.toMenu()")
            g.reload();g.wait_for_function('window.ready');ok('husket etter omlasting',g.evaluate("Object.keys(G.camp.mem.d.done).join()")=='tur,daggry,kroner');b.close()
        if 'menu' in a:
            for w,h in ((1440,780),(1280,745)):
                b,g=page(p,w,h,init=MOCK);g.evaluate("ui.turn('missions');G.world.update(.05,G.cam.position);G.draw(.06);G.draw(.06);G.draw(.06)");g.screenshot(path=OUT+f'meny_{h}.png');ok('ingen rulling',g.evaluate("(()=>{const m=document.querySelector('#menu');return m.scrollHeight<=m.clientHeight+1})()"),h)
                g.evaluate("Object.assign(G.camp.mem.d,{done:{tur:{n:1,t:192}},at:{id:'daggry',beat:'royken',m:{line:1,lost:{}}}});ui.show('menu');ui.turn('missions');document.querySelector('#camp details').open=true;G.draw(.06)");g.screenshot(path=OUT+f'meny2_{h}.png');g.evaluate("ui.brief('daggry');G.draw(.06)");g.screenshot(path=OUT+f'meny3_{h}.png');b.close()

        if 'sound' in a:
            # the real loop with real sound: no errors, and levels that make sense
            b,g=page(p,480,300,test=False);g.click('#c-go');g.click('#b-start');g.evaluate('G.draw=()=>{}');g.keyboard.down('w');g.wait_for_timeout(1500)
            g.evaluate("(()=>{const X=G.snd.x,m=[G.snd.m,G.camp.snd.out,G.camp.snd.mus].map(n=>{const a=X.createAnalyser();a.fftSize=2048;n.connect(a);return a});const d=new Float32Array(2048);window.lev=()=>m.map(a=>{a.getFloatTimeDomainData(d);let s=0,p=0;for(const v of d){s+=v*v;p=Math.max(p,Math.abs(v))}return +Math.sqrt(s/2048).toFixed(3)})})()")
            for m,bt in (('tur','jordet'),('tur','kvern'),('daggry','lytteposten'),('daggry','royken'),('daggry','stille'),('daggry','lettingen'),('daggry','opprop'),('kroner','road'),('kroner','still'),('kroner','hunter'),('kroner','bridge')):
                g.evaluate(f"G.camp.from={{id:'{m}',beat:'{bt}',m:{{line:1,lost:{{}},krok:0,barn:1,fled:0,stop:0,wreck:null,told:0}}}};G.set.danger=0;G.start('{m}')");L=[]
                for i in range(14):
                    g.wait_for_timeout(700);L.append(g.evaluate("lev()"))
                print('  ',m,bt,'spill',max(x[0] for x in L),'scene',[x[1] for x in L][::2],'musikk',[x[2] for x in L][::3],g.evaluate("G.story.t.toFixed(1)+' s, motorer '+G.camp.snd.src.size"))
            g.evaluate("G.pause()");g.wait_for_timeout(900);ok('stille i pausen',max(g.evaluate("lev()")[1:])<.01,g.evaluate("lev()"));g.evaluate("G.resume()");g.wait_for_timeout(2500);ok('lyden kommer tilbake',g.evaluate("lev()")[1]>0 or g.evaluate("lev()")[2]>0,g.evaluate("lev()"))
            g.evaluate("G.toMenu()");g.wait_for_timeout(900);ok('stille i menyen',max(g.evaluate("lev()")[1:])<.01);b.close()
