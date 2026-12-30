# The campaign, flown by a scripted pilot. python3 camp.py [run|pics|menu|cp] [tur|daggry] [good|poor] ...
# run: whole missions, prints when every beat began, what was said, and the longest time nothing happened.
# pics: a picture through the pilot's camera at each named moment -> /tmp/camp. cp: checkpoints, restart, skipping, leaving. menu: the pages.
import simlib;simlib.parts(logic='run cp',pictures='menu sound sound2',extra='pics')
from lib import *
import json
exec(open('play.py').read().split('with sync_playwright')[0])
OUT=os.environ.get('OUT','/tmp/camp/');os.makedirs(OUT,exist_ok=True)
PILOT=r"""
// the real time: in Node performance.now() follows the flight
window.NOW=()=>window.simClock?simClock.real():performance.now();
G.snd.start=()=>{};window.SK={v:22,miss:0,slow:0};
window.D2=(a,b)=>Math.hypot(a.x-(b.x??b[0]),a.z-(b.z??b[2]));
// aims ahead of something that moves
window.at=(u,o={})=>{const q=G.q.p,t=D2(u,q)/22,v=u.driver?u.v:0,e=SK.miss?SK.miss*Math.sin(G.sent*2.3):0;return [u.x+Math.sin(u.yaw)*v*t+e,u.y+(u.d?u.d.size[1]*.55:.9),u.z+Math.cos(u.yaw)*v*t+e*.6]};
// comes down early, so that it does not pass over the top
window.hit=(u,o)=>{const a=at(u);a[1]=u.y+.5-.4*Math.max(0,G.q.p[1]-u.y-1);return bot(a,o)};
window.near=(l)=>l.slice().sort((a,b)=>D2(a,G.q.p)-D2(b,G.q.p))[0];
window.way=[];
window.MINE=(S)=>!!S&&(S.id==='tur'||S.id==='daggry'||S.id==='x');
window.fly={
 tur(S){if(SK.none)return bot([G.q.p[0],0,G.q.p[2]-30],{hold:200,agl:14,dive:0});const b=S.beat.id,q=G.q.p,B=G.world.ruins['Farm'];
  if(S.def.beats.findIndex(k=>k.id===b)<5){P.axes=chaseAxes(SK.miss>1?'first':'knows',S.tries+1);return} // the way home, see chasepilot.js
  if(b==='kvern'){if(window.wk!==G.sent){window.wk=G.sent;window.way=SK.direct?[]:[[60,812],[120,790]]}
   const w=window.way[0];if(w){if(Math.hypot(w[0]-q[0],w[1]-q[2])<16)window.way.shift();return bot([w[0],0,w[1]],{v:21,agl:5,dive:0})}
   const e=SK.miss*2*Math.sin(G.sent*2.1);return bot([100+e,G.world.height(100,742)+2,742+e],{v:SK.v,agl:7,dive:38})}
  return bot([20,0,900],{hold:40,agl:9});}
};
fly.daggry=(S)=>{if(SK.none)return bot([G.q.p[0],0,440],{hold:200,agl:14,dive:0});const b=S.beat.id,q=G.q.p,E=S.foes.filter(a=>a.alive&&!a.m.yields).map(a=>a.m),V=G.units.vehicles.filter(v=>v.alive&&!v.old&&!v.own),o={v:SK.v-3,agl:6,dive:32};
 const idle=()=>bot([24+10*Math.sin(S.t*.2),0,q[2]-60],{hold:Math.abs(q[2]-458)<4?99:q[2]<458?99:0,agl:7,dive:0,v:8});
 if(b==='lytteposten'){const L=S.sq.q.lo.a.m,l=E.filter(m=>D2(m,L)>6.6);return l.length?hit(near(l),o):idle()}
 if(b==='opprop')return idle();
 if(b==='krateret'&&S.nest&&S.nest.alive){if(window.wk!==G.sent){window.wk=G.sent;window.way=SK.direct?[]:[[-60,430],[-112,372]]}const w=way[0];if(w){if(Math.hypot(w[0]-q[0],w[1]-q[2])<15)way.shift();return bot([w[0],0,w[1]],{v:19,agl:6,dive:0})}return hit(S.nest,o)}
 if(b==='lettingen'){const l=V.filter(v=>/tank|ifv/.test(v.type));const U=G.ops.support;if(U.stock.arty&&!SK.over){window.k3=(window.k3||0)+1;G.input.keys.Digit3=k3%90>10&&k3%90<60;if(k3%90===11)G.input.edge.Digit3=1}else G.input.keys.Digit3=false;return S.cease?idle():l.length?hit(near(l),{...o,dive:40}):idle()}
 const h=V.filter(v=>v.v>0||v.type==='ifv'||v.type==='tank'),l=h.length?h:E;return l.length?hit(near(l),o):idle()};

// Indoors: through a line of points in the frame of the house, with sticks only. Slows down before a corner.
window.cl=(v,a,b)=>v<a?a:v>b?b:v;window.tq=window.tm=window.gx=window.pk=window.pn=window.rk=window.rt=window.rr0=null;window.wob=0;window.ro=0;
window.thread=(pts,o={})=>{const S=G.story,h=S.h,q=G.q,key=G.sent+S.beat.id+S.ph+(o.key||'');if(window.tk!==key){window.tk=key;window.ti=0;window.vi=0}
 const l=q.p,W=pts.map(p=>h.w(...p));const D=(w)=>Math.hypot(w[0]-l[0],w[1]-l[1],w[2]-l[2]);
 while(ti<W.length-1&&D(W[ti])<(pts[ti][3]||1.1))ti++;
 let w=W[ti];const e=SK.miss?SK.miss*.28*Math.sin((window.wob||0)+G.sent*2.3+ti*1.7):0;w=[w[0]+e,w[1]+e*.4,w[2]+e*.5];
 const d=D(w)||.01,last=ti===W.length-1,a=ti?W[ti-1]:l,n=W[ti+1];let v=pts[ti][4]||o.v||7;
 if(n&&!o.fast){const c=((w[0]-l[0])*(n[0]-w[0])+(w[2]-l[2])*(n[2]-w[2]))/(Math.hypot(w[0]-l[0],w[2]-l[2])*Math.hypot(n[0]-w[0],n[2]-w[2])+.01);v=Math.min(v,Math.sqrt(12+5*Math.max(0,d-1))*(c<.6?.75:1.6))}
 if(o.stay&&last)v=Math.min(v,d*.7);
 // back onto the line between the two points, so that it does not cut the corner
 let ux=(w[0]-l[0])/d,uy=(w[1]-l[1])/d,uz=(w[2]-l[2])/d;
 const f=q.rotate(0,0,-1,[]),hd=Math.atan2(f[0],-f[2]),F=[Math.sin(hd),-Math.cos(hd)],R=[Math.cos(hd),Math.sin(hd)];
 const look=o.look?h.w(...o.look):w,wa=Math.atan2(look[0]-l[0],-(look[2]-l[2]));let y=Math.atan2(Math.sin(wa-hd),Math.cos(wa-hd));if(Math.hypot(look[0]-l[0],look[2]-l[2])<.6)y=0;
 const vf=q.v[0]*F[0]+q.v[2]*F[1],vs=q.v[0]*R[0]+q.v[2]*R[1],df=(ux*F[0]+uz*F[1])*v,ds=(ux*R[0]+uz*R[1])*v;
 const tl=q.rotate(0,1,0,[])[1],vy=cl(uy*v,-5,5);vi=cl(vi+(vy-q.v[1])*.0012,-.2,.25);
 P.axes=[cl((ds-vs)*.13,-.7,.7),cl((df-vf)*.12+df*(.012+(q.drag-1||0)*.0155),-.8,.8+(q.drag-1||0)*.32),(!q.armed&&!q.dead&&!G.link.failsafe?0:cl(q.hover/Math.max(.5,tl)+(vy-q.v[1])*.07+vi,0,1))*2-1,cl(y*1.5,-.9,.9),0,0,0,0]};
// a place in the world, in the frame of the house
window.inh=(m)=>{const h=G.story.h,x=m.x-h.x,z=m.z-h.z;return [x*h.c-z*h.s,m.y-h.y,x*h.s+z*h.c]};
fly.blokk=(S)=>{const h=S.h,q=G.q,L=inh({x:q.p[0],y:q.p[1],z:q.p[2]}),A=S.foes.filter(a=>a.alive&&!a.yard),E=A.map(a=>a.m),ph=S.ph,v=SK.v>21?8:SK.v>18?6.5:5.5;
 const wait=()=>thread([[cl(L[0],-26,26),Math.max(L[1],9),L[2]>20?30:L[2]<-20?-34:L[2]]],{stay:1,key:'w'});
 // straight: from where it starts, at full speed, straight at whoever is nearest. Walls or not
 if(SK.straight){const T=(E.length?E:S.tank&&S.tank.alive?[S.tank]:[]).sort((a,b)=>Math.hypot(a.x-q.p[0],a.y-q.p[1],a.z-q.p[2])-Math.hypot(b.x-q.p[0],b.y-q.p[1],b.z-q.p[2]))[0],p=T?inh(T):[0,5,0];return thread([[p[0],p[1]+1.1,p[2]]],{v:20,fast:1,key:'s'})}
 // naive: does not know what is coming. Looks around first, longer the first time in a new part, and takes whoever is nearest
 if(window.pk!==ph+S.tries+S.id){pk=ph+S.tries+S.id;pn=G.sent}
 const k0=G.sent+ph+(E.length?1:0);if(window.rk!==k0){rk=k0;rt=S.t;rr0=(SK.react||0)*(.8+Math.random()*.5)+(SK.naive&&pn===G.sent?1.5+Math.random()*2.5:0);wob=Math.random()*6.28}
 if(SK.none||!E.length&&!/third|wall|cross|gun/.test(ph)&&!(ph==='stairs'&&!S.m.cut)||S.t-rt<rr0)return wait();
 if(window.tq!==G.sent+ph||!window.tm||!tm.alive){tq=G.sent+ph;const d=(a)=>{const p=inh(a);return Math.hypot(p[0]-L[0],(p[1]-L[1])*1.5,p[2]-L[2])},
   rank={door:(a)=>a.yard?999:a.look===10?99:a.box?(inh(a.m)[0]<9?-1:1):a.at?0:2,stairs:(a)=>-a.m.y,open:(a)=>a.f===2?0:1,gun:(a)=>a.lag===1.5?0:1}[ph];
   tm=(rank&&!SK.naive?(A.slice().sort((a,b)=>rank(a)-rank(b)||d(a.m)-d(b.m))[0]||{}).m:E.sort((a,b)=>d(a)-d(b))[0])||null}
 const t=tm?inh(tm):[0,0,0],T=[t[0],t[1]+1.1,t[2]],f=Math.round(t[1]/3.6),y=f*3.6;
 if(ph==='door'){if(t[0]>-4&&t[2]>2)return thread([[1.9,12.5,13,2.5,9],[1.9,12.5,8.5],T],{v});return thread([[-6.6,12.6,13,2.2,9],[-6.6,12.6,8.4],[-6.6,12.3,2.6],...(t[2]<-1.5?[]:[[-6.7,12.2,.3]]),T],{v})}
 // over the roof, when the part before ended on the wrong side of the house
 if(L[2]<-12)window.ro=-1;
 if(ph==='stairs'&&(L[2]>8||window.ro===G.sent)){ro=G.sent;return thread([[L[0],21,Math.max(L[2],10),3],[0,22,-2,4],[0,21.5,-13,3],[0,14,-19,3]],{v:12,fast:1,key:'r'})}
 if(ph==='stairs'){if(!S.m.cut&&(!SK.naive||G.sent-pn>1)&&!SK.over)return thread([[0,3.5,-15,2.5,9],[0,3.45,-9.4,.8],[0,1.9,-6.9]],{v,key:'c'});const g=cl(Math.round((t[1]-.6)/3.6),0,3),Y=g*3.6+3.45;return thread([[0,Y,-15,2.5,9],[0,Y,-8.6],T],{v,key:g})}
 if(ph==='third'){if(SK.over)return thread([[6.6,8.95,13,2.2,9],[6.6,8.95,8.4],T],{v});const seen=S.log.some(l=>l[2]==='found'&&S.t-l[0]<90),X=seen||!SK.naive||S.t-rt>rr0+5?8.7:-8.7;return thread([[X+1.5*Math.sin(S.t*2),9.2,SK.naive?18:15]],{v:9,stay:1,key:X,look:[X,8.8,5]})}
 if(ph==='behind')return thread([[-10.8,8.95,13,2.2,9],[-10.8,8.95,8.4],T],{v});
 if(ph==='gun'){const east=!SK.naive&&window.gx===G.sent||L[0]>30;if(east){gx=G.sent;return thread([[29,5.3,0,2,9],[21.8,5.3,0],T],{v})}
  // who knows it goes for the gun itself, through the room beside it. Who does not goes for the nearest man
  if(!SK.naive||G.sent-pn>1)return thread([[15.2,5.35,13.5,2.2,9],[15.2,5.35,8.4],[15.2,5.2,2],[15.4,4.7,.1]],{v,key:'g'});
  return thread(t[2]>2?[[15.2,5.35,13.5,2.2,9],[15.2,5.35,8.4],T]:[[15.2,5.35,13.5,2.2,9],[15.2,5.35,8.4],[15.2,5.2,2],...(t[2]<-1.5?[[19.3,5.2,.2],[19.4,5.2,-2]]:[]),T],{v})}
 if(ph==='wall')return thread([[3,8,31]],{stay:1,v:9,look:[3,6,8]});
 if(ph==='open')return thread([[t[0],y+1.7,15,2.5,10],[t[0],y+1.4,8.5,1.6],T],{v:9,fast:1});
 if(ph==='cross'){const k=S.tank;if(k&&k.alive){const p=inh(k);if(SK.over||SK.naive&&G.sent-pn<2)return thread([[p[0]-3,1.6,p[2]]],{v:14,fast:1});return thread([[p[0]-22,13,p[2]+9,5,14],[p[0]+2,13,p[2]+11,4,14],[p[0]+15,7,p[2]+5,3.5,11],[p[0]+13,2.4,p[2],2.5,8],[p[0]+2.4,1.5,p[2]]],{v:12,fast:1})}return E.length?thread([[T[0],T[1]+1,T[2]]],{v:11,fast:1}):wait()}
 return wait()};
// Under the Canopy: along the way the rider takes, low, between the trunks, and straight at him when he is close
window.free=(x,y,z)=>{const q=G.q.p,d=Math.hypot(x-q[0],z-q[2])||1,n=Math.min(d,17);for(let s=1.2;s<n;s+=.6){const t=G.world.tree([q[0]+(x-q[0])*s/d,q[1]+(y-q[1])*s/d,q[2]+(z-q[2])*s/d],.42);if(t&&(t.trunk||s<9))return false}return true};
window.slip=(x,y,z,o)=>{const q=G.q.p,d=Math.hypot(x-q[0],z-q[2])||1,nx=-(z-q[2])/d,nz=(x-q[0])/d;let e=0;for(const k of [0,.8,-.8,1.6,-1.6,2.5,-2.5,3.6,-3.6,5,-5,7,-7])if(free(x+nx*k,y,z+nz*k)){e=k;break}
 const X=x+nx*e,Z=z+nz*e,g=d<(o.dive||0)?1:Math.max(1,45/d);bot([q[0]+(X-q[0])*g,y,q[2]+(Z-q[2])*g],g>1?{...o,dive:999,hold:.01}:o);const f=G.q.rotate(0,0,-1,[]),a=Math.atan2(X-q[0],-(Z-q[2]))-Math.atan2(f[0],-f[2]),A=Math.atan2(Math.sin(a),Math.cos(a));P.axes[0]=cl(P.axes[0]+A*(SK.over?.5:1.5),-.8,.8);P.axes[3]=cl(A*1.6,-.8,.8)};
window.along=(L,v,agl,look=4)=>{const q=G.q.p;let i=0,b=1e9;L.forEach((p,k)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[2]);if(d<b)b=d,i=k});const n=L.length-1,p=L[Math.min(n,i+look)],w=L[Math.min(n,i+look*2)],c=L[i],a=Math.atan2(p[0]-c[0],p[1]-c[1]),e=Math.atan2(w[0]-p[0],w[1]-p[1]),k=Math.abs(Math.atan2(Math.sin(a-e),Math.cos(a-e)));
 slip(p[0],G.world.height(...p)+agl,p[1],{v:Math.min(v,v*1.12-k*9),agl,dive:0});return i};
// SK.know: has learned the mission. Waits for the swerve, turns low with the footpath, goes around the guns. Without it: straight at what is seen, SK.react s late
fly.kroner=(S)=>{const q=G.q.p,r=S.r,ph=SK.ph||0;if(SK.none)return bot([q[0],0,q[2]-30],{hold:200,agl:14,dive:0});
 const PL=G.world.ways.path.line,k=SK.know;
 if(S.beat.id==='hunter'){if(SK.over)return bot([q[0]+20,0,q[2]-40],{v:15,agl:7,dive:0});
  // through all three: straight at the two who launch them
  const c=S.def.crew,cd=c?D2(c,q):99;if(S.shook>2&&cd<(k?34:20))return slip(c.x+window.er()*.8,G.world.height(c.x,c.z)+.9,c.z+window.er(1)*.8,{v:k?SK.v-3:SK.v,agl:1.2,dive:26});
  const g=GP()[S.shook||0],gd=g?D2(g,q):99;if(g&&gd<(k?46:21)&&(q[0]-g.x)*Math.sin(g.yaw)+(q[2]-g.z)*Math.cos(g.yaw)<0)return bot([g.x+Math.sin(g.yaw)*6,g.y+g.h*.45,g.z+Math.cos(g.yaw)*6],{v:k?SK.v-4:SK.v-1,agl:1,dive:99});
  return along(PL,k?SK.v-4:SK.v-(S.t<9?5:2),k?1.8:3.3)}
 if(!r)return bot([q[0],0,q[2]-20],{hold:200,agl:4,dive:0});
 const v=r.v,d=D2(v,q),e=SK.miss?SK.miss*Math.sin(G.sent*2.3+S.t*.9+ph):0,X=Math.sin(v.yaw),Z=Math.cos(v.yaw);
 if(k&&S.beat.id==='bridge'&&S.span.up){const c=S.span.box,D=D2(c,q);return D>40?along(r.way.line,SK.v+2,2.6):slip(c.x+e*.6,c.y1+.1,c.z+e*.4,{v:SK.v+4,agl:.6,dive:22})}
 if(k&&S.beat.id==='bridge'&&!S.span.up){const c=S.span.box,D=D2(c,v);const L=r.way.line,i=L.reduce((b,p,n)=>Math.hypot(p[0]-c.x,p[1]-c.z)<Math.hypot(L[b][0]-c.x,L[b][1]-c.z)?n:b,0),w=L[i-24],e=Math.hypot(w[0]-q[0],w[1]-q[2]);
  // waits where the gun does not see him, lets the rider pass, and follows him down to the brook
  if(q[2]>c.z&&r.at<i*3-62)return e<10||q[2]<w[1]?bot([L[i-18][0],0,L[i-18][1]],{hold:200,agl:2.8,dive:.01}):along(L,Math.min(12,2+e*.33),2.8)}
 if(k&&S.beat.id==='bridge'&&r.sit)return bot([q[0],0,q[2]-9],{hold:30,agl:5});
 if(r.sit&&r.n===2)return d>(k?11:26)?along(r.way.line,k?(d<95?7.6:15):SK.v-9,2.4):slip(v.x,v.y+.8,v.z,{v:k?7.6:14,agl:1.4,dive:20});
 if(r.sit)return along(r.way.line,SK.v-6,2.6);
 if(SK.over)return d<40?slip(v.x+X*r.sp*d/25+e*.55,v.y+.7,v.z+Z*r.sp*d/25+e*.4,{v:SK.v+2,agl:1.6,dive:30}):slip(v.x,v.y+3,v.z,{v:SK.v,agl:4,dive:20});
 // the first one leaves the road in the same places: stay on it, stop short of where he comes out, and take him there
 if(k&&S.beat.id==='road'){const u=r.cuts.find(c=>r.at<c.to+12);if(u){const R=G.world.ways.road.line,e=Math.hypot(u.b[0]-q[0],u.b[1]-q[2]);
  if(r.at>u.to-9&&d<30){const t=Math.min(1.4,d/Math.max(6,G.q.speed));return slip(v.x+X*r.sp*t*.9+window.er(),v.y+.75,v.z+Z*r.sp*t*.9+window.er(1),{v:SK.v,agl:1.4,dive:18})}
  if(r.at>u.from)return e<19?bot([u.b[0],0,u.b[1]],{hold:40,agl:3.2,dive:.01}):along(R,Math.min(SK.v,2+e*.33),2.8,3);
  return along(R,d>30?SK.v+1:r.sp+(d-20)*.3,2.4,3)}}
 // the moment: right after he has moved over
 const go=k?(r.wade()||r.toT>0&&r.toT<1.15)||r.brake>0||window.sk1===G.sent:true;
 if(d<(k?13:16)&&go&&G.flown>(SK.react||0)){window.sk1=G.sent;const cs=Math.max(4,G.q.speed-r.sp),t=Math.min(1.2,d/cs),sv=k?(r.sideV||0)*Math.min(t,.35):0;
  return slip(v.x+X*r.sp*t*.9+Math.cos(v.yaw)*sv+e*.5,v.y+.75,v.z+Z*r.sp*t*.9-Math.sin(v.yaw)*sv+e*.4,{v:SK.v+4,agl:1.2,dive:16})}
 if(d>16)window.sk1=0;
 // who does not know goes where he went, and on the road when he sees him there
 return along(r.cuts&&!r.cuts.some(c=>r.at>c.from&&r.at<c.to)?G.world.ways.road.line:r.way.line,d>30?SK.v+1:d>13?r.sp+4:r.sp+.5,2.1,3)};
window.er=(i)=>SK.miss*.55*Math.sin(G.sent*2.3+G.story.t*.9+(SK.ph||0)+(i?1.3:0));
window.GP=()=>G.story.def.gaps;
// The Bridge. SK.kind: A does what the radio and the markers say, two seconds late, and flies straight at it. B knows the mission. S: straight at the first one at once.
// w: a list of [x, height, z, speed] on the way, then u: a thing to hit
window.leg=(id,w,o,o3)=>{const k=id+G.sent;if(window.lk!==k){window.lk=k;window.lw=w.slice()}const q=G.q.p,n=lw[0];if(!n)return false;if(Math.hypot(n[0]-q[0],n[2]-q[2])<(o||9)){lw.shift();if(!lw.length)return false}const m=lw[0];if(o3)return bot([m[0],m[1],m[2]],{dive:999,v:m[3]}),true;BT([m[0],m[1],m[2]],{v:m[3]||20,hold:.5,dive:999});return true};
// flies to a point in the air, in a straight line
window.to3=(p,v)=>bot(p,{dive:999,v});
// weaves while a gun has the drone: to one side and the other, A later and more slowly than B. S never does
window.BT=(p,o)=>{const K=SK.kind,q=G.q.p;if(K==='S'||!K)return bot(p,o);const aim=G.threats.marks.some(m=>m.t>0&&m.kind!=='near');window.wv=aim?(window.wv||0)+1/60:Math.max(0,(window.wv||0)-1/20);const dx=p[0]-q[0],dz=p[2]-q[2],d=Math.hypot(dx,dz);if(wv<(K==='A'?.3:.12)||d<(K==='A'?15:12)||G.story.flying==='big')return bot(p,o);const T=K==='A'?1.15:.85,s=Math.floor(S0().t/T)%2?1:-1,k=(K==='A'?.7:.95)*s*Math.max(d,16);return bot([p[0]-dz/d*k,p[1]===undefined?0:p[1],p[2]+dx/d*k],{...o,...(o&&o.dive>900?{}:{dive:0})})};
window.S0=()=>G.story;
fly.bro=(S)=>{const b=S.beat.id,q=G.q.p,c=S.col,X=-560,K=SK.kind||'B',t=G.flown/18,n=S.m.n,N=G.sent+(window.sd||0)*5.3,up=(u)=>{const a=at(u,{});a[1]=u.y+1.3;return a};
 if(SK.none)return BT([q[0],0,q[2]-30],{hold:200,agl:14,dive:0});
 // B waits under the edge of the deck, where nobody sees him, A out over the river
 const idle=(x,z)=>BT([K==='B'?X+11:Math.max(X+26,x),-14,z],{hold:5,dive:999,v:14});
 // late to see it
 if(K==='A'&&(window.ra!==G.sent?(window.ra=G.sent,window.rt=S.t+1.5+(G.sent*37%10)/10):1)&&S.t<rt)return BT([q[0]-30,-11,q[2]],{v:14,hold:1,dive:999});
 const over=(u,h)=>{const d=D2(u,q);
  // missed it, and he is down beside it: out and up, and in again
  if(window.sw!==G.sent){window.sw=G.sent;window.sc=0;window.su=0}if(d<14&&S.t>su&&++sc>200){sc=0;su=S.t+3}if(S.t<su)return BT([X+28,-10,u.z+6],{v:18,hold:1,dive:999});
  if(K==='S')return bot(up(u),{dive:999});
  // low over the river, then up over the rail and down on it
  const e=SK.miss*Math.sin(N*2.3),a=up(u),lo=Math.max(K==='B'?-15:-11,Math.max(q[2],a[2])>178?-6:-99,Math.min(q[2],a[2])<60?-9:-99),far=Math.abs(q[2]-a[2])>9;
  if(d>(K==='B'?27:33)||(far&&d>14))return BT([far?X+(K==='B'?20:28):a[0],lo,a[2]],{v:SK.v,hold:1,dive:999});
  return d>9?BT([a[0],a[1]+2.6,a[2]+e],{v:19,hold:1,dive:999}):bot([a[0]+e*.4,a[1]-.5,a[2]+e],{dive:999})};
 if(b==='first'){const f=c.front;if(!f||c.stopped)return idle(X+60,120,9);if(K==='S')return over(f.v);const ok=K==='B'?c.on>=n-1:c.on>=n-2||S.log.some(l=>l[0]>S.cpT&&/Now\. The one/.test(l[2]));if(!ok)return K==='B'?idle(X+30,Math.min(205,f.v.z+30),9):idle(X+70,130,20);return over(f.v)}
 if(b==='last'){const f=c.tail;if(!f||c.shut)return idle(X+60,120,9);let u=f;if(K==='B'){const l=c.living.slice(-2);if(l.length>1&&f.v.z<Z0b+10)u=l[0]}return over(u.v)}
 if(b==='banks'){if(S.still||!c.front)return idle(X+60,120,9);if(K==='A'&&!S.knows&&S.nest&&S.nest.alive&&D2(S.nest,q)<D2(c.front.v,q))return over(S.nest);const f=c.front.v,tk=c.front.type==='tank'&&K!=='S'&&(K==='B'||S.knows)&&!S.still;if(!tk)return over(f);if(c.front.stun>(K==='B'?5:3))return idle(X+42,f.z-10,9);return over(Object.assign(Object.create(f),{z:f.z-f.d.size[2]*.4}))}
 if(b==='marks'||b==='ring'){const f=c.front;if(S.flying!=='big'){if(f&&f.v.z>(K==='B'?225:185))return over(f.v);if(K==='B'&&f&&S.t<S.readyAt-8)return idle(X+45,170,9);if(K==='B')return over(f?f.v:{x:X,y:-5,z:100});const r=S.B.ring.find(r=>r.hp>0);return BT(r.at,{v:15,hold:1,dive:999})}
  const r=S.B.ring.find(r=>r.hp>0),e=SK.miss*.9,aim=[r.at[0]+e*Math.sin(N*2.3),r.at[1]+e*.5*Math.cos(N*3.1),r.at[2]+e*Math.sin(N*1.7)];
  if(r.n<2){const z=r.n?137:124;if(leg('r'+r.n,K==='A'?[[X+40,-13,z,18]]:[[X+48,-14,z+(r.n?-4:4),17],[X+24,-14,z,12]],8))return;return BT([aim[0],aim[1],aim[2]],{dive:999})}
  // through the arch that still stands, round on the far side, and back in
  const zg=S.B.span[3].arch.visible?88.7:171.6,m=(zg+130)/2;if(leg('r2',K==='A'?[[X+34,-14,zg,16],[X-14,-14,zg,14],[X-34,-15,m,10],[X-35,-16,128,8]]:[[X+36,-14.5,zg,17],[X-10,-14.5,zg,14],[X-30,-15,m,10],[X-34,-16,129,7]],7,1))return;return BT(aim,{dive:999})}
 return idle(X+60,118,16)};
window.Z0b=-8;
TOWERPILOT
window.go1=()=>{const S=G.story;if(MINE(S))return tick1(); // Last Light and Daybreak: the pilots in hard.py
 if(S&&!G.q.dead&&!G.ops.launch.hold){SK.slow&&G.sent%2&&(window.sl=window.sls===G.sent?sl+1:0,window.sls=G.sent,sl<SK.slow*60)?bot([G.q.p[0]-Math.sin(G.base.yaw)*9,0,G.q.p[2]-9],{hold:30,agl:9}):fly[S.id](S);if(SK.react&&S.id!=='blokk'){const t=S.t,p=SK.ph||0,w=(a,b)=>(SK.shake||.08)*(Math.sin(t*a+p*3)+Math.sin(t*b+p*5));P.axes[0]+=w(2.1,5.3);P.axes[1]+=w(1.7,4.1);P.axes[3]+=w(1.3,3.7)}}else P.axes=[0,0,-.2,0,0,0,0,0];step()};
// puts the drone at p (height over the ground) looking towards t, for pictures of a certain moment
window.stand=(p,t,o=-.62)=>{const w=G.world,q=G.q;if(q.dead||G.lost){G.lost=null;q.dead=false}G.obsOn=false;q.armed=true;q.p=[p[0],w.height(p[0],p[2])+p[1],p[2]];const y=Math.atan2(p[0]-t[0],p[2]-t[1]),a=Math.cos(y/2),b=Math.sin(y/2),c=Math.cos(o/2),d=Math.sin(o/2);q.q=[a*c,a*d,b*c,-b*d];q.v=[-Math.sin(y)*14,0,-Math.cos(y)*14];G.link.v=G.link.c=.95;G.vidHit=0;G.ops.cut.stop();G.camera(.01);G.world.update(.02,G.cam.position)};
// until something is true, at most n seconds
window.till=(f,n=60)=>{for(let i=0;i<n*60&&G.state==='fly';i++){go1();if(f&&f(G.story))return (i/60).toFixed(1)}return f?'aldri':'ferdig'};
window.info=()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;return i.calls+' kall '+(i.triangles/1e6).toFixed(2)+' M tri'};
// beats with start and length, and the longest stretch without an event
window.table=()=>{const S=window.lastS,L=S.log,o=[],B=[];for(const e of L)if(e[2].startsWith('beat '))B.push([e[0],e[2].slice(5),0,0]);B.forEach((b,i)=>{const e=i+1<B.length?B[i+1][0]:S.t;b[2]=e-b[0];let p=b[0],m=0,w=0;for(const x of L)if(x[0]>=b[0]&&x[0]<=e){if(x[0]-p>m){m=x[0]-p;w=p}p=x[0]}if(e-p>m){m=e-p;w=p}b[3]=m;b[4]=w});return B.map(b=>[b[1],+b[0].toFixed(1),+b[2].toFixed(1),+b[3].toFixed(1),+(b[4]||0).toFixed(1)])};
0"""
# High Rise: the pilot of tower/pilot.mjs, with his sticks on the axes of the radio
_T=open('tower/pilot.mjs').read();_T=_T[_T.index('export const SKILL'):_T.index('function step()')].replace('export ','');_T='\n'.join(x for x in _T.split('\n') if not x.startswith('G.input.read'))
PILOT=PILOT.replace('TOWERPILOT',"(()=>{const skill='clean',seed=1;"+_T+"\nwindow.fly.tower=(S)=>{decide(S);P.axes=[st.r,st.p,st.t*2-1,st.y,0,0,0,0]}})();")
# good knows the mission, mid sees it for the first time, poor flies straight at the nearest, none does nothing
FLY={k:"window.pi={...W.%s,who:'%s',err:[0,0,0],east:0};fails=[]"%(w,w) for k,w in dict(good='B',mid='A',poor='S',none='N').items()}
HARD=open('hard.py').read().split('HARD=r"""')[1].split('"""')[0]
# after a failure: on again from the checkpoint as soon as it can be chosen, and what was lost is written down
AGAIN=r"""window.fails=[];(()=>{const t=tick1;window.tick1=()=>{const S=G.story;if(S&&S.failed&&!S.failed.told&&window.auto!==0){S.failed.told=1;fails.push(S.beat.id+':'+S.log[S.log.length-1][2].slice(5));S.failed.go=true}
 if(!S||S.view||S.id==='x'){step();return}t()}})();
(()=>{const T=G.threats,n=T.near;T.near=function(b,x,y,z,d){if(b.s&&b.s.aim&&d<4&&window.pi)pi.last=(pi.last||0)+1;return n.call(T,b,x,y,z,d)}})();0"""
AUTO=1
SKILL={'good':"SK={v:23,miss:0,slow:0}",'mid':"SK={v:20,miss:1.6,slow:2}",'poor':"SK={v:17,miss:3.4,slow:5,over:1,direct:1}",'A':"SK={v:22,miss:.7,slow:0,react:2}",'B':"SK={v:22,miss:.7,slow:0,react:.6,know:1}",'none':"SK={v:17,miss:0,slow:0,none:1}"}
# who knows doors, not woods: Block 9 has its own two, with the hands it was measured with. The fastest pilot is too fast for doors
HOUSE={'A':"SK={v:20,miss:1.9,slow:0,react:1.9,naive:1}",'B':"SK={v:20,miss:1.9,slow:0,react:.8}",'straight':"SK={v:20,miss:0,slow:0,naive:1,straight:1}"};HOUSE['good']=HOUSE['B']
# The Bridge has its own three (kind): straight, A and B
SPAN={'straight':"SK={v:22,miss:0,slow:0,kind:'S'}",'A':"SK={v:20,miss:1.5,slow:0,kind:'A'}",'B':"SK={v:22,miss:.7,slow:0,kind:'B'}"};SPAN['S']=SPAN['straight']
skill=lambda m,k:{'blokk':HOUSE,'bro':SPAN}[m].get(k,SKILL.get(k)) if m in('blokk','bro') else SKILL[k]+';'+FLY.get(k,FLY['good'])
# everything the pilots need, on a page that is open (same.py uses it too)
def pilots(g): g.evaluate(BOT);g.evaluate(PILOT);g.evaluate(open('pilots.js').read());g.evaluate(open('chasepilot.js').read());g.evaluate(HARD);AUTO and g.evaluate(AGAIN)
def boot(p,w=1280,h=720):
    b,g=page(p,w,h,init=MOCK);pilots(g);return b,g
def snap(g,n): g.evaluate("G.draw(.06);G.draw(.06);ui.ht=0;ui.tick(.3)");g.screenshot(path=OUT+n+'.png');print('   bilde',n,g.evaluate("[+(G.story?G.story.t:0).toFixed(1),G.story&&G.story.beat.id].join(' ')+' '+info()"),flush=True)
def start(g,m,sk='good',beat=None): g.evaluate(f"{skill(m,sk)};G.set.danger={os.environ.get('DANGER','1')};G.camp.mem.d.at=null;G.start('{m}');lastS=G.story;0")
def run(g,m,sk,say=False):
    P=[];t0=time.time();start(g,m,sk);r=g.evaluate("till(null,%s)"%os.environ.get("SEC","900"));s=g.evaluate("({t:+G.story.t.toFixed(1),state:G.state,sent:G.sent,left:G.left,fails,m:G.story.m,men:G.men,own:G.ownLost,back:G.story.log.filter(l=>l[2]==='fall back').length,breach:G.story.log.filter(l=>l[2]==='breach').length,retry:G.story.log.filter(l=>l[2]==='retry').length,lost:G.story.log.filter(l=>l[2].startsWith('lost')).map(l=>l[2].slice(5).split(" ")[0]).join(' ')})")
    P.append((m,sk,r,json.dumps(s,ensure_ascii=False),'ekte tid',round(time.time()-t0)))
    for r in g.evaluate("table()"): P.append(('   %-10s start %6.1f  varer %5.1f  lengste ro %4.1f (fra %.1f)'%tuple(r),))
    if say:
        for l in g.evaluate("lastS.log.filter(l=>!/^(blast|nearmiss|radio|hurt|dodged)$/.test(l[2])).slice(0,150)"): P.append(('   %6.1f %-9s %s'%tuple(l),))
    return '\n'.join(' '.join(map(str,x)) for x in P)
# name, how far to fly first (a condition on the story S, with q = the drone's place), at most so many seconds
MOMENTS={'blokk':[('01out','fourth','S.t>2.6',9),('02stairs','stairs','S.t>3',20),('03third','third','S.log.some(l=>l[2]=="found")',60),('04gun','gun','S.t>7',20),('05fall','wall','S.log.some(l=>l[2]=="wall"&&S.t-l[0]>.9)',50),('06open','open','S.t>5',20),('07cross','cross','S.t>9',30),('08end',None,'S.beat.id=="cellar"&&S.view&&S.view.t>3',120)],
 'tur':[('01start','S.t>.5',9),('02goggles','S.t>2.6',9),('03bed','S.t>6.1',9),('04jeep','S.hunters.some(h=>h.v.alive&&D2(h.v,q)<16)&&!S.G.q.dead',30),('05two','pair','S.log.some(l=>l[2]==="rocket")',40),('05bikes','bikes','S.log.some(l=>l[2]==="thrown")',40),('06barn','farm','S.pd.at>985',40),('07guntruck','farm','S.hunters.some(h=>h.v.alive&&D2(h.v,q)<18)&&!S.G.q.dead',40),('08carrier','heavy','S.hunters.some(h=>h.v.alive&&D2(h.v,q)<20)&&!S.G.q.dead',40),
 ('09kvern','kvern','S.t>1',5),('12kvern','S.beat.id=="kvern"&&S.G.flown>3.2',40),('13topp','S.beat.id=="kvern"&&q[1]>1.5&&q[2]<800',30),('14tank','S.beat.id=="kvern"&&D2({x:100,z:742},q)<24',40),
 ('15brann','S.beat.id=="brannen"&&S.view&&S.view.t>.75',40),('16brann2','S.view&&S.view.t>2.6',9),('17taarn','S.k.tower.a>.7',12),('18vann','S.log.some(l=>l[2]=="tower")&&S.view.t>7',12),('19tall','S.beat.id=="tallet"&&S.view&&S.view.t>7',30)],
 'daggry':[(n,None if n[:2]!='01' else 'lytteposten',f,t,*s) for n,f,t,*s in [('01start','S.t>.9',9),('02graven','S.t>2.6',9,'[4,3.4,447],[-6,380],-.5'),('03bluss','S.sky.lit>.6',14,'[-2,5,376],[-10,330],-.35'),('04speider','S.t>8.5',30,'[-15,3.4,374],[-24,346],-.42')]]+[
 ('05loper','lytteposten','S.sq.q.lo.a.q.length>0&&S.sq.q.lo.a.m.z>403',80,'[-7,3.2,391],[2,440],-.4'),('06lykter','royken','S.lamps.some(v=>v.alive&&v.z>303)',20,'[28,5,386],[30,300],-.42'),('07naer','royken','S.lamps.some(v=>v.alive&&D2(v,q)<24)&&!S.G.q.dead',20),('08storm','royken','S.foes.filter(a=>a.alive&&!a.on&&a.m.z>338).length>2',70,'[24,5,392],[14,350],-.42'),
 ('09krater','krateret','S.t>9&&S.muz>.6',30,'[-32,4,413],[-66,370],-.45'),('10reiret','krateret','S.t>13&&S.muz>.6',30,'[-102,5,330],[-84,352],-.55'),('11stille','lettingen','S.t>8',30,'[14,3.2,446],[24,400],-.35'),('12lysner','lettingen','S.sky.now.d<.013',30,'[20,8,440],[14,280],-.3'),('13linja','lettingen','S.t>10.5',30,'[20,7,380],[10,280],-.3'),('14stotet','lettingen','!S.cease&&S.t>24',60,'[2,6,382],[20,300],-.4'),('15salve','lettingen','S.log.some(l=>l[2]=="salvo"&&S.t-l[0]>6.6)',60,'[22,9,440],[22,340],-.35'),('16siste','siste','S.last&&S.last.alive&&S.last.driver.at>50',60,'[30,3,424],[22,370],-.35'),('17naer','siste','S.last&&D2(S.last,q)<22&&!S.G.q.dead',30),('18morgen','opprop','S.t>15',60,'[0,4.5,411],[24,452],-.4'),('19opprop','opprop','S.log.some(l=>/Tully: Joss/.test(l[2]))',60,'[14,5.5,458],[30,390],-.3')]}
NR='S.r&&!S.G.q.dead&&!S.r.down&&D2(S.r.v,q)<'
MOMENTS['kroner']=[('01start',None,'S.t>1.2',9),('02follow',None,NR+'30',30),('03off','road','S.r&&S.r.at>S.r.cuts[0].from+1',20,'[S.r.cuts[0].a[0]+7,1.9,S.r.cuts[0].a[1]+10],[S.r.v.x,S.r.v.z],-.5'),('03under','road','S.r&&S.r.at>199',20,'[S.r.v.x+Math.sin(S.r.v.yaw)*13,1.5,S.r.v.z+Math.cos(S.r.v.yaw)*13],[S.r.v.x,S.r.v.z],-.5'),('03out','road','S.r&&S.r.at>S.r.cuts[0].to-5',25,'[S.r.cuts[0].b[0]+9,2,S.r.cuts[0].b[1]+13],[S.r.v.x,S.r.v.z],-.5'),('04side',None,NR+'99&&S.t>14',30,'[S.r.v.x+Math.cos(S.r.v.yaw)*4.2+Math.sin(S.r.v.yaw)*3,1.6,S.r.v.z-Math.sin(S.r.v.yaw)*4.2+Math.cos(S.r.v.yaw)*3],[S.r.v.x,S.r.v.z],-.5'),
 ('05hit','road','S.r&&S.G.lost&&S.G.obsOn&&S.G.lost.t>.5||!S.r&&S.t>9',60),('06listen','still',NR+'40&&S.r.sit',40),('07sits','still','S.t>3',40,'[S.r.v.x+3.4,1.5,S.r.v.z+3.4],[S.r.v.x,S.r.v.z],-.55'),
 ('08gap1','hunter','S.shook==0&&D2(S.def.gaps[0],q)<26&&!S.G.q.dead',40),('09hunter','hunter','S.G.threats.air.h&&S.G.threats.air.h.t>1',40,'[S.def.gaps[0].x-Math.sin(S.def.gaps[0].yaw)*13+2,2.4,S.def.gaps[0].z-Math.cos(S.def.gaps[0].yaw)*13],[S.def.gaps[0].x,S.def.gaps[0].z],-.42'),('10gap2','hunter','S.shook==1&&D2(S.def.gaps[1],q)<17&&!S.G.q.dead',40),('11gap3','hunter','S.shook==2&&D2(S.def.gaps[2],q)<17&&!S.G.q.dead',60),
 ('12bridge','bridge','S.span.up&&D2(S.span.box,q)<30&&!S.G.q.dead',40),('13side','bridge','S.t>2',30,'[S.span.box.x-9,3.2,S.span.box.z+15],[S.span.box.x+1,S.span.box.z-3],-.45'),('14down','bridge','!S.span.up&&S.t>19',40,'[S.span.box.x-6,3,S.span.box.z+10],[S.span.box.x,S.span.box.z],-.55'),('15wade','bridge','S.r&&S.r.wade()',60,'[S.r.v.x-5,1.8,S.r.v.z+4],[S.r.v.x,S.r.v.z],-.5'),
 ('16map','map','S.view&&S.view.t>4',90),('17ring','map','S.view&&S.view.t>17',60)]
MOMENTS['bro']=[('01start','S.t>1.25',9),('02vent','S.t>9',20,'[-500,9,190],[-560,60],-.05'),('03naa','S.col.stopped',90,'[-538,13,S.col.wrecks[0].v.z-28],[-560,S.col.wrecks[0].v.z],-.1'),
 ('04bakover','S.beat.id=="last"&&S.col.tail&&S.col.tail.back',30,'[-535,15,S.col.tail.v.z+34],[-560,S.col.tail.v.z],-.3'),('05vrak','banks','S.beat.id=="banks"&&S.col.p&&S.col.p.w.e>1.3',60,'[-547,19,S.col.p.w.v.z+18],[-560,S.col.p.w.v.z],-.35'),('06kant','S.beat.id=="banks"&&S.col.falls.length>0&&S.col.falls[0].t>.5',70),
 ('07ring','marks','S.beat.id=="marks"&&S.flying=="big"&&Math.hypot(q[0]+560,q[2]-S.B.ring[0].at[2])<26',40),('08pilar','S.B.broken==1',40,'[-520,9,104],[-560,110],-.05'),('09bue','S.B.broken==2',60,'[-505,12,130],[-560,130],-.05'),('10under','ring','S.beat.id=="ring"&&S.flying=="big"&&q[0]<-540&&q[0]>-556',40),
 ('11fall','S.beat.id=="fall"&&S.B.down>.9',200),('12fall','S.B.down>2.75',9),('13fall','S.B.down>4.1',9),('14fall','S.B.down>5.8',9),('15fall','S.beat.id=="fall"&&S.B.down>11',9),('16hus','S.beat.id=="house"&&S.t-S.cpT>14',40,'[-585,20,60],[S.window[0],S.window[2]],-.12')]
if __name__=='__main__':
    a=sys.argv[1:];ms=[m for m in a if m in('tur','daggry','kroner','blokk','bro')] or ['tur','daggry','kroner','blokk','bro'];sk=[s for s in a if s in SKILL or s in HOUSE or s in SPAN] or ['good','mid','poor']
    with sync_playwright() as p:
        if 'run' in a:
            for t in simlib.pool(lambda p:boot(p,640,360),lambda g,j:run(g,*j,'say' in a),[(m,s) for m in ms for s in sk],p=p): print(t,flush=True)
        if 'pics' in a:
            only=[x for x in a if x[:2].isdigit()]
            for m in ms:
                b,g=boot(p);start(g,m,sk[0])
                for x in MOMENTS[m]:
                    # a beat after the name: starts from that checkpoint
                    n,bt,f,t,*st=x if x[1] is None or x[1].isalpha() else (x[0],None,*x[1:])
                    if only and n[:2] not in only and bt: continue
                    if bt: g.evaluate(f"{skill(m,sk[0])};G.camp.from={{id:'{m}',beat:'{bt}',m:{{line:1,lost:{{}},hurt:{{}},own:0,tank:0,krater:1,krok:0,barn:1,fled:0,stop:0,wreck:null,told:0}}}};G.start('{m}');lastS=G.story;window.wk=0;fails=[];0")
                    r=g.evaluate(f"till(S=>{{const q=S.G.q.p;return {f}}},{t})")
                    if r=='aldri': print('   ikke nådd:',n,g.evaluate("G.story&&G.story.beat.id+' '+G.story.t.toFixed(1)"));continue
                    if not only or n[:2] in only:
                        if st: g.evaluate(f"(S=>stand({st[0]}))(G.story);0")
                        snap(g,m+n)
                b.close()
        BAD=[];ok=lambda n,c,x='':(c or BAD.append(n),print(('OK   ' if c else 'FEIL ')+n,x,flush=True))
        if 'cp' in a:
            b,g=boot(p,960,540)
            # the map and what is in the scene, without the drone models: each is built once, before the first mission that needs it, and kept
            W="JSON.stringify([[...G.world.solids.m.values()].reduce((s,l)=>s+l.length,0),G.scene.children.filter(c=>!Object.values(G.models).includes(c)).length,G.world.murk>1e6,+G.world.scene.fog.density.toFixed(5),G.units.men.length>99])"
            g.evaluate("G.set.danger=0;G.start('tur');G.toMenu();G.camp.mem.d.at=null;ui.show('menu')");w0=g.evaluate(W);g.evaluate(skill('tur','good')+';0')
            ok('Start',g.evaluate("document.querySelector('#c-go').textContent")=='Start: Last Light');g.click('#c-go');ok('  først kortet',g.evaluate("ui.cur+ui.mid")=='brieftur');g.click('#b-start');ok('knappen starter oppdrag 1',g.evaluate("G.state+G.mid+G.story.beat.id")=='flyturjordet')
            g.evaluate("till(S=>S.beat.id=='pair',120)")
            r=g.evaluate("(()=>{const t=NOW(),S=G.story,b=S.beat.id;S.fail('rocket');let n=0;while(S.failed&&n<600){if(n>66)S.failed.go=true;step();n++}return [b,S.beat.id,n/60,NOW()-t,G.q.dead,G.ops.launch.hold,G.left]})()");ok('mislykket, og tilbake i lufta på under to sekunder',r[0]==r[1]=='pair' and r[2]+r[3]/1000<2 and not r[4],r)
            # the last drone just lost, so that the picture before is over: nothing may start or end while the failure is shown
            r=g.evaluate("(()=>{const S=G.story,f=G.spawn;let n=0,k=0;G.spawn=function(...a){if(S.failed&&!S.again)n++;return f.apply(this,a)};const out=[];for(const left of [3,0]){for(let i=0;i<150;i++)step();G.left=left;G.lose('crash');k=0;if(left)S.fail('rocket');else while(!S.failed&&G.state==='fly'&&k++<300)step();k=0;while(S.failed&&k<600){if(k>66)S.failed.go=true;step();k++}k=0;while(S.again&&k++<120)step();for(k=0;k<5;k++)step();out.push(G.state,S.beat.id,G.left>0)}delete G.spawn;return [n,...out]})()");ok('ingen ny drone og ingen slutt mens det vises',r==[0,'fly','pair',True,'fly','pair',True],r)
            r=g.evaluate("(()=>{const d=G.camp.mem.d,o=d.at;d.at={...o,id:'tur',beat:'bakken'};const b=G.camp.at&&G.camp.at.beat;d.at=o;return b})()");ok('gammel lagring av bakken virker',r=='heavy',r)
            g.evaluate("G.story.tries=0;G.pause()");ok('pause viser sjekkpunkt',g.evaluate("!document.querySelector('#p-cp').hidden&&document.querySelector('#p-skip').hidden"));g.click('#p-cp');ok('fra pausen',g.evaluate("G.state+G.story.beat.id")=='flypair')
            g.evaluate("for(let i=0;i<200;i++)go1();G.pause()");g.click('#p-quit');w1=g.evaluate(W);ok('menyen, og kartet er som før',g.evaluate("G.state")=='menu' and w0==w1,(w0,w1))
            ok('fortsett fra sjekkpunkt',g.evaluate("document.querySelector('#c-go').textContent")=='Continue: Last LightTwo behind you' and 'two behind you' in g.evaluate("document.querySelector('#camp .now').textContent"),g.evaluate("document.querySelector('#c-go').textContent+' | '+document.querySelector('#camp .now').textContent"));g.click('#c-go');ok('  i samme del',g.evaluate("G.story.beat.id")=='pair')
            # everything skipped, one part at a time
            g.evaluate("G.story.tries=2;G.pause()");ok('hopp over vises etter to forsøk',g.evaluate("!document.querySelector('#p-skip').hidden"));g.click('#p-skip');ok('hoppet til',g.evaluate("G.story.beat.id")=='bikes',g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();G.camp.skip();for(let i=0;i<30;i++)go1();G.camp.skip();for(let i=0;i<30;i++)go1();0");ok('og videre',g.evaluate("G.story.beat.id")=='kvern')
            w=g.evaluate("till(S=>S.view&&!S.film,240)");r=g.evaluate("(()=>{const S=G.story;let n=0;while(S.beat.id==='brannen'&&n<900){P.axes[0]=n>60&&n%40<20?.9:0;step();n++}return [n/60,S.beat.id]})()");ok('film kan hoppes over',4<r[0]<9,(r,w))
            g.evaluate("till(null,60)");g.wait_for_timeout(300);ok('ferdig, neste er Daggry',g.evaluate("ui.cur+document.querySelector('#c-next').textContent"),g.evaluate("document.querySelector('#d-why').textContent"));g.screenshot(path=OUT+'side_slutt1.png')
            g.keyboard.press('Enter');g.wait_for_timeout(100);ok('først fotografiet',g.evaluate('ui.cur')=='nine',g.evaluate('ui.cur'));g.evaluate('for(let i=0;i<30;i++)G.camp.photo.step(1/60);0')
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
            r=g.evaluate("(()=>{const t=NOW();document.querySelector('#fail .go').click();let n=0;do{step();n++}while(G.q.dead&&n<200);return [G.state,G.story.beat.id,n/60+(NOW()-t)/1000]})()");ok('  og er tilbake på under to sekunder',r[0]=='fly' and r[1]=='road' and r[2]<2,r)
            seen=[]
            for i in range(5):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly':break
            g.evaluate("till(null,60)");g.wait_for_timeout(300);ok('  hele kan hoppes gjennom',g.evaluate("G.state")=='end' and 'map' in seen,(seen,g.evaluate("JSON.stringify(G.camp.mem.d.facts)")))
            g.evaluate("G.toMenu()");ok('  kartet er som før',g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # Block 9: every part starts from its checkpoint in no time, can be lost there, and the map is the same when it is over
            g.evaluate("G.start('blokk');0");seen=[]
            for i in range(9):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"))
                r=g.evaluate("(()=>{const S=G.story,b=S.beat.id,t=NOW();S.retry();let n=0;while(S.again&&n<300){step();n++}return [b,S.beat.id,+(n/60+(NOW()-t)/1000).toFixed(2)]})()")
                if r[0]!='wall': ok('  '+r[0]+': tilbake på under to sekunder',r[0]==r[1] and r[2]<2,r)
                g.evaluate("G.camp.skip();0")
                if g.evaluate("G.story.beat.id")=='cellar' or seen[-1]=='cross':break
            ok('hele Block 9 kan hoppes gjennom','cross' in seen,seen);g.evaluate("till(null,120)");g.wait_for_timeout(200);ok('ferdig',g.evaluate("G.state")=='end',g.evaluate("document.querySelector('#d-why').textContent+' | '+document.querySelector('#d-top').textContent"));g.screenshot(path=OUT+'side_slutt4.png')
            g.click('#d-menu');g.wait_for_timeout(100);w9=g.evaluate(W);ok('kartet er som før etter Block 9',w9==w0,(w0,w9))
            # Blind Them: lost to their camera, back in under two seconds, skipped through, and the map as it was
            g.evaluate("fly.blind=fly.wire=fly.train=fly.lastbus=fly.nightdrive=fly.snow=()=>{};SK={v:17,none:1};G.start('blind');for(let i=0;i<60;i++)go1();if(G.story.film)G.story.film.end();for(let i=0;i<300;i++)go1();G.story.hunt.k=1;for(let i=0;i<20;i++)go1();0");ok('kameraet deres fant dem',g.evaluate("!!G.story.failed&&Object.keys(G.story.fails).join()")=='found',g.evaluate("Object.keys(G.story.fails).join()"))
            g.evaluate("for(let i=0;i<400;i++)go1();0");r=g.evaluate("(()=>{const h=G.input.hitKey;G.input.hitKey=()=>true;let n=0;while(G.story.failed&&n<300){go1();n++}G.input.hitKey=h;while(G.story.again&&n<300){go1();n++}return [n/60,G.story.beat.id,G.q.dead]})()");ok('tilbake',r[0]<2 and r[1]=='eye' and not r[2],r)
            seen=[]
            for i in range(7):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly':break
            ok('hele Blind Them kan hoppes gjennom','quiet' in seen,seen);g.evaluate("till(null,60)");g.wait_for_timeout(300);ok('ferdig',g.evaluate("G.state=='end'&&G.camp.mem.d.facts.blind==1"),g.evaluate("G.state+JSON.stringify(G.camp.mem.d.facts)"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('kartet er som før etter Blind Them',g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # The Long Wire: skipped through to the end, every part with the right kind of drone, and the map and the radio as they were
            g.evaluate("G.start('wire');0");seen=[]
            for i in range(7):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id+(G.fibre.on?' wire':' radio')"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly' or seen[-1].startswith('silence'):break
            ok('hele The Long Wire kan hoppes gjennom',seen[:6]==['blind radio','wire wire','inside wire','nightjar wire','smoke wire','big wire'],seen);g.evaluate("till(null,90)");g.wait_for_timeout(300);ok('ferdig, ledningen',g.evaluate("G.state=='end'&&G.camp.mem.d.facts.wire==1"),g.evaluate("G.state+JSON.stringify(G.camp.mem.d.facts)"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('kartet er som før etter The Long Wire',g.evaluate(W)==w0 and not g.evaluate("G.fibre.on||G.link.wire"),(w0,g.evaluate(W)))
            # High Rise: skipped through to the end, with the tower that falls, and the map as it was
            g.evaluate("window.mode0=G.set.mode;G.set.mode='acro';G.start('tower');0");seen=[] # the pilot flies with the sticks of ACRO
            for i in range(6):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"))
                if seen[-1]=='fall':break
                g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
            ok('hele High Rise kan hoppes gjennom',seen==['floors','drop','loop','fall'],seen);g.evaluate("till(null,150)");g.wait_for_timeout(300);ok('ferdig',g.evaluate("G.state=='end'&&G.camp.mem.d.facts.tower==1"),g.evaluate("G.state+JSON.stringify(G.camp.mem.d.facts)"))
            g.evaluate("G.set.mode=mode0;0");g.click('#d-menu');g.wait_for_timeout(100);ok('kartet er som før etter High Rise',g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # The Bridge: lost, back in under two seconds, skipped through, and the map as it was
            g.evaluate("SK={v:22,miss:0,slow:0,kind:'S'};G.start('bro');for(let i=0;i<5400&&!G.story.failed;i++)go1();0");ok('for tidlig er tapt',g.evaluate("!!G.story.failed&&G.story.lostIt")=='early')
            g.evaluate("for(let i=0;i<300;i++)go1();0");r=g.evaluate("(()=>{const h=G.input.hitKey;G.input.hitKey=()=>true;let n=0;while(G.story.failed&&n<300){go1();n++}G.input.hitKey=h;while(G.story.again&&n<300){go1();n++}return [n/60,G.story.beat.id,G.q.dead]})()");ok('tilbake',r[0]<2 and r[1]=='first' and not r[2],r)
            seen=[]
            for i in range(9):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly':break
            ok('hele The Bridge kan hoppes gjennom','house' in seen,seen);g.evaluate("till(null,90)");g.wait_for_timeout(300);g.screenshot(path=OUT+'side_slutt5.png');ok('ferdig, tallet er husket',g.evaluate("G.state=='end'&&G.camp.mem.d.facts.over>=0&&G.camp.mem.d.facts.bridge==1"),g.evaluate("JSON.stringify(G.camp.mem.d.facts)"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('menyen etter The Bridge',g.evaluate("document.querySelector('#camp .now b').textContent")=='Dead Water' and g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # Dead Water: skipped through to the last part, and then counted as done
            g.evaluate("fly.ship=()=>{};SK={v:17,none:1};G.start('ship');0");seen=[]
            for _ in range(7):
                g.evaluate("for(let i=0;i<60;i++)go1();0");seen.append(g.evaluate("G.story.beat.id"))
                if seen[-1]=='home':break
                g.evaluate("G.camp.skip();0")
            ok('hele Dead Water kan hoppes gjennom',seen==['mast','lanes','down','fast','home'],seen)
            g.evaluate("G.toMenu();G.camp.mem.d.at=null;G.camp.mem.d.done.ship={n:1,t:200};G.camp.mem.save();0")
            # The Train: every part skipped, the end seen, and the map as it was
            g.evaluate("fly.train=()=>{};G.start('train');0");seen=[]
            for i in range(12):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly':break
            ok('hele The Train kan hoppes gjennom','engine' in seen,seen);g.evaluate("till(null,60)");g.wait_for_timeout(300);ok('ferdig, toget',g.evaluate("G.state=='end'&&G.camp.mem.d.facts.train==1&&G.camp.mem.d.facts.freed==5"),g.evaluate("G.state+JSON.stringify(G.camp.mem.d.facts)"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('menyen etter The Train',g.evaluate("document.querySelector('#camp .now b').textContent")=='The Last Bus' and g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # The Last Bus: the same
            g.evaluate("fly.lastbus=fly.snow=()=>{};G.start('lastbus');0");seen=[]
            for i in range(9):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly' or seen[-1]=='gate':break
            ok('hele The Last Bus kan hoppes gjennom',seen[-1]=='gate' and 'hunter' in seen,seen);g.evaluate("till(null,120)");g.wait_for_timeout(300);ok('ferdig, bussen',g.evaluate("G.state=='end'&&!!G.camp.mem.d.done.lastbus"),g.evaluate("G.state+JSON.stringify(G.camp.mem.d.facts)"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('menyen etter The Last Bus',g.evaluate("document.querySelector('#camp .now b').textContent")=='Blood Run' and g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # Blood Run: skipped through to the end
            g.evaluate("window.mode0=G.set.mode;G.set.mode='acro';fly.blood=()=>{};SK={v:17,none:1};G.start('blood');0");seen=[]
            for _ in range(6):
                g.evaluate("for(let i=0;i<60;i++)go1();0");seen.append(g.evaluate("G.story.beat.id"))
                if seen[-1]=='out':break
                g.evaluate("G.camp.skip();0")
            ok('hele Blood Run kan hoppes gjennom',seen==['in','down','slit','out'],seen)
            g.evaluate("for(let i=0;i<60*60&&G.state==='fly';i++){const k=G.story.marks[0];if(k&&k.u){k.u.alive=false}go1()}0");g.wait_for_timeout(300);ok('ferdig, Blood Run',g.evaluate("G.state=='end'&&!!G.camp.mem.d.done.blood"),g.evaluate("G.state+JSON.stringify(G.camp.mem.d.done.blood||0)"))
            g.click('#d-menu');g.wait_for_timeout(100);g.evaluate("G.set.mode=mode0;0");ok('menyen etter Blood Run',g.evaluate("document.querySelector('#camp .now b').textContent")=='The Night Drive' and g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # The Night Drive: the same
            g.evaluate("fly.nightdrive=()=>{};G.start('nightdrive');0");seen=[]
            for i in range(9):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly' or seen[-1]=='lights':break
            ok('hele The Night Drive kan hoppes gjennom',seen==['passengers','eyes','way','home','lights'],seen);g.wait_for_timeout(300);ok('ferdig, nattkjoringen',g.evaluate("G.state=='end'&&!!G.camp.mem.d.done.nightdrive"),g.evaluate("G.state"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('menyen etter The Night Drive',g.evaluate("document.querySelector('#camp .now b').textContent")=='The Front Line' and g.evaluate(W)==w0,(w0,g.evaluate(W)))
            # Whiteout comes after The Front Line: closed until that is won
            ok('Whiteout er låst',g.evaluate("G.camp.mem.d.open||document.querySelector('#camp [data-id=snow]').disabled"));g.evaluate("G.start('snow');0");seen=[]
            for i in range(6):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly' or seen[-1]=='works':break
            ok('hele Whiteout kan hoppes gjennom',seen==['storm','fence','hangar','works'],seen);g.evaluate("till(null,60)");g.wait_for_timeout(300);ok('ferdig, Whiteout',g.evaluate("G.state=='end'&&!!G.camp.mem.d.done.snow"),g.evaluate("G.state"));ok('siste oppdrag har ikke noe neste',g.evaluate("document.querySelector('#c-next').hidden&&document.querySelector('#d-again').classList.contains('go')"));g.click('#d-menu')
            g.evaluate("G.start('front');for(let i=0;i<120;i++)step();0");ok('Frontlinjen virker etterpå',g.evaluate("G.state+G.mid+!!G.story")=='flyfrontfalse');g.evaluate("G.toMenu()")
            # every checkpoint in the later missions: the page is closed there, and Continue goes to that very part
            for m,l in (('kroner',('still','hunter','bridge')),('blokk',('stairs','gun','cross')),('tower',('drop','loop','fall')),('blind',('wing','escort','big')),('wire',('wire','inside','nightjar','smoke','big')),('bro',('banks','marks','ring')),('ship',('lanes','down','fast','home')),('train',('cut','light')),('lastbus',('bell','hunter','gate')),('blood',('down','slit','out')),('nightdrive',('eyes','way','home','lights')),('snow',('fence','hangar','works'))):
                g.evaluate(f"G.start('{m}');0")
                for bt in l:
                    g.evaluate("(b)=>{let n=0;while(G.story.beat.id!==b&&n++<9)G.camp.skip();fly.blind=fly.wire=fly.train=fly.lastbus=fly.blood=fly.ship=fly.nightdrive=fly.snow=()=>{};for(let i=0;i<30;i++)go1()}",bt)
                    g.reload();g.wait_for_function('window.ready');g.evaluate(BOT);g.evaluate(PILOT);g.evaluate('fly.blind=fly.wire=fly.train=fly.lastbus=fly.blood=fly.ship=fly.nightdrive=fly.snow=()=>{};0');t=g.evaluate("document.querySelector('#c-go').textContent");g.click('#c-go');g.evaluate("SK={v:17,none:1};for(let i=0;i<60;i++)go1();0")
                    r=g.evaluate("[G.state,G.story&&G.story.id,G.story&&G.story.beat.id,G.q.dead]");ok(f'  {m}: husket {bt} etter omlasting',r==['fly',m,bt,False],(t,r))
            g.evaluate("G.toMenu()")
            g.reload();g.wait_for_function('window.ready');ok('husket etter omlasting',g.evaluate("Object.keys(G.camp.mem.d.done).join()")=='tur,daggry,kroner,blokk,blind,wire,tower,bro,ship,train,lastbus,blood,nightdrive,snow');b.close()
        if 'menu' in a:
            for w,h in ((1440,780),(1280,745)):
                b,g=page(p,w,h,init=MOCK);g.evaluate("ui.turn('missions');G.world.update(.05,G.cam.position);G.draw(.06);G.draw(.06);G.draw(.06)");g.screenshot(path=OUT+f'meny_{h}.png');ok('ingen rulling',g.evaluate("(()=>{const m=document.querySelector('#menu');return m.scrollHeight<=m.clientHeight+1})()"),h)
                g.evaluate("Object.assign(G.camp.mem.d,{done:{tur:{n:1,t:192}},at:{id:'daggry',beat:'royken',m:{line:1,lost:{}}}});ui.show('menu');ui.turn('missions');G.draw(.06)");g.screenshot(path=OUT+f'meny2_{h}.png');g.evaluate("ui.brief('daggry');G.draw(.06)");g.screenshot(path=OUT+f'meny3_{h}.png');b.close()

        for part in [x for x in a if x in ('sound','sound2')]:
            # the real loop with real sound: no errors, and levels that make sense
            b,g=page(p,480,300,test=False);g.click('#c-go');g.click('#b-start');g.evaluate('G.draw=()=>{}');g.keyboard.down('w');g.wait_for_timeout(1500)
            g.evaluate("(()=>{const X=G.snd.x,m=[G.snd.m,G.camp.snd.out,G.camp.snd.mus].map(n=>{const a=X.createAnalyser();a.fftSize=2048;n.connect(a);return a});const d=new Float32Array(2048);window.lev=()=>m.map(a=>{a.getFloatTimeDomainData(d);let s=0,p=0;for(const v of d){s+=v*v;p=Math.max(p,Math.abs(v))}return +Math.sqrt(s/2048).toFixed(3)})})()")
            for m,bt in (('tur','jordet'),('tur','kvern'),('daggry','lytteposten'),('daggry','royken'),('daggry','lettingen'),('daggry','opprop'),('kroner','road'),('kroner','still'),('kroner','hunter'),('kroner','bridge'))[part=='sound2'::2]:
                g.evaluate(f"G.camp.from={{id:'{m}',beat:'{bt}',m:{{line:1,lost:{{}},krok:0,barn:1,fled:0,stop:0,wreck:null,told:0}}}};G.set.danger=0;G.start('{m}')");L=[]
                for i in range(14):
                    g.wait_for_timeout(700);L.append(g.evaluate("lev()"))
                print('  ',m,bt,'spill',max(x[0] for x in L),'scene',[x[1] for x in L][::2],'musikk',[x[2] for x in L][::3],g.evaluate("G.story.t.toFixed(1)+' s, motorer '+G.camp.snd.src.size"))
            g.evaluate("G.pause()");g.wait_for_timeout(900);ok('stille i pausen',max(g.evaluate("lev()")[1:])<.01,g.evaluate("lev()"));g.evaluate("G.resume()");g.wait_for_timeout(2500);ok('lyden kommer tilbake',g.evaluate("lev()")[1]>0 or g.evaluate("lev()")[2]>0,g.evaluate("lev()"))
            g.evaluate("G.toMenu()");g.wait_for_timeout(900);ok('stille i menyen',max(g.evaluate("lev()")[1:])<.01);b.close()
    import sys
    sys.exit(bool(globals().get('BAD')))
