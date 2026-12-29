# How hard are the parts of Last Light and Daybreak? Scripted pilots with the same hands and different knowledge.
# A does not know what is coming: reacts late, takes what is nearest. B knows the order and the ways. S flies straight at the nearest enemy. N does nothing.
# python3 hard.py [tur|daggry] [A|B|S|N] [n=20] [lv=0.5,1,2] [part=veien] [full] [trace]
#   without full: every part from its checkpoint, n times: how often it is done on the first try, how it is lost, and tries until done.
#   tries: how many attempts a part takes for A, who has read the hint after the second failure and flies like B from then on.
#   full: the whole mission without failing once. The guns that enforce a gap are imitated here while src/gaps.js is missing.
import sys,os,json,time,simlib
if __name__=='__main__': simlib.nodraw()
os.chdir(os.path.dirname(os.path.abspath(__file__)))
exec(open('camp.py').read().split("if __name__=='__main__'")[0]);AUTO=0
HARD=r"""
window.rs=1;window.rn=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};window.gs=()=>Math.sqrt(-2*Math.log(rn()+1e-9))*Math.cos(6.283*rn());
window.W={A:{react:2,know:0},B:{react:.35,know:1},S:{react:.8,know:0,straight:1},N:{none:1}};
window.HAND={sd:2.6,v:20};
window.pi=null;
// the bot slows down in front of its target. One that runs away needs its own speed on top
window.cl=(v,a,b)=>v<a?a:v>b?b:v;
window.bot=eval('('+bot.toString().replace('term&&!o.hold?17:Math.min(o.v||24,6+d*.4)','term&&!o.hold?17+(o.tv||0)*.6:Math.min(o.v||24,6+d*.4+(o.tv||0))')+')');
window.fire=(u,o={})=>{ // at something, with this drone's error, ahead of it when it moves
  const q=G.q.p,d=D2(u,q),v=(u.driver?u.driver.sp:u.v||0)||0,t=d/21,s=u.yaw||0,e=pi.err,k=pi.straight?0:1;
  const a=[u.x+Math.sin(s)*v*t*k+e[0],u.y+(u.d?u.d.size[1]*.5:.8)+e[1]*.3-.35*Math.max(0,q[1]-u.y-2),u.z+Math.cos(s)*v*t*k+e[2]];
  if(window.hand&&!(o.run&&d<45)&&(d>24||v>3))return weave(a);
  if(o.run)return bot(a,{v:pi.straight?22:33,agl:3.5,dive:o.run,tv:pi.straight?0:v});
  return bot(a,{v:HAND.v+(o.fast||0),agl:o.agl||6,dive:o.dive||32})};
// with test/pilots.js there: low, from side to side, breaks away when a round cracks past. B also picks the way in with the fewest eyes on it
window.weave=(a)=>{if(pi.hs!==G.sent){pi.hs=G.sent;window.vi=0;pi.h={style:{...STYLES[pi.straight?'level 5 m':pi.know&&G.mid==='tur'&&pi.beat!=="jordet"?'low cover weave':'low weave']},t:0}}
  pi.h.t+=1/60;if(pi.last>(pi.h.t0||0))pi.h.last=pi.h.t,pi.h.t0=pi.last;
  if(pi.hg&&Math.hypot(pi.hg[0]-a[0],pi.hg[2]-a[2])>25)pi.h.way=null;pi.hg=a;return hand(pi.h,a)};
window.route=(w,o={})=>{ // waypoints for this drone. true when flown
  const q=G.q.p;if(pi.rt!==o.id+G.sent){pi.rt=o.id+G.sent;pi.wi=0}
  while(pi.wi<w.length&&Math.hypot(w[pi.wi][0]-q[0],w[pi.wi][1]-q[2])<(w[pi.wi][3]||7))pi.wi++;
  if(pi.wi>=w.length)return true;const p=w[pi.wi];if(window.hand&&!o.tight){weave([p[0],G.world.height(p[0],p[1])+3,p[1]]);return false}bot([p[0],G.world.height(p[0],p[1])+(p[2]||4),p[1]],{v:p[4]||HAND.v,agl:p[2]||4,dive:p[2]<3?99:0});return false};
window.drift=()=>{const q=G.q.p,y=G.base.yaw,f=G.q.rotate(0,0,-1,[]);return bot([q[0]+f[0]*40,0,q[2]+f[2]*40],{agl:6,dive:0,v:15})};
window.BARN=[[112,1061.5,2.4,6,15],[128,1054.6,2,4,13],[142,1048.7,1.9,4,13],[166,1038.4,1.9,4,13],[184,1030.6,2.4,6,15]];
window.PIL={
 tur(S,b,s){const K=S.k;
  if(b==="jordet"){if(s<2.2)return drift();if(S.uaz.alive&&s>3)return fire(S.uaz,{run:16});const p=S.pick;return bot([p.x-20,p.y+3,p.z],{agl:4,dive:0,v:Math.max(8,p.v+(D2(p,G.q.p)-22)*.3)})}
  if(b==='veien'){if(!pi.straight&&S.thru!==G.sent&&!route(BARN,{id:'barn',tight:1}))return;
   const l=S.l.filter(l=>l.v.alive);if(!l.length)return drift();
   const t=pi.know?l[0].v:near(l.map(l=>l.v));
   // the way out of the yard goes north, between the barn and the house
   if(!pi.straight&&!route([[196,1016,5,8]],{id:'out',tight:1}))return;
   return fire(t)}
  if(b==='hill'){const v=S.l[1].v;if(!v.alive)return drift();return fire(v,{run:18})}
  if(b==='kvern'){const T=K.v.tank;if(T.alive&&T.driver&&pi.know===0)return fire(T);
   const open=K.net.some(n=>n.open);const e=pi.err;
   if(pi.know){if(!route([[90,880,5,14],[215,800,5,14],[200,705,6,14],[140,688,7,12]],{id:'e',tight:1}))return;return bot([102.4+e[0],G.world.height(104,742)+1.8+e[1]*.3,740+e[2]],{v:HAND.v,agl:6,dive:32})}
   if(!open){const n=K.net[0];return bot([n.x+e[0]*.5,G.world.height(n.x,n.z)+2.4,n.z+e[2]],{v:HAND.v,agl:6,dive:30})}return bot([95.6+e[0],G.world.height(95,742)+1.8+e[1]*.3,742.5+e[2]],{v:HAND.v,agl:6,dive:34})}
  return drift()}
};
PIL.daggry=(S,b,s)=>{const E=S.foes.filter(a=>a.alive&&!a.m.gone&&!a.m.yields).map(a=>a.m),V=G.units.vehicles.filter(v=>v.alive&&!v.old&&!v.own&&v.type!=='nest'),q=G.q.p,
  idle=()=>bot([24+10*Math.sin(S.t*.2),0,q[2]-60],{hold:Math.abs(q[2]-458)<4?99:q[2]<458?99:0,agl:7,dive:0,v:8});
 if(b==='lytteposten'){const L=S.sq.q.lo.a.m;if(S.homeward)return idle();const C=S.foes.filter(a=>a.alive&&a.C);if(!C.length)return idle();
  // quiet: far enough off that nobody lights him up
  if(!S.hunt)return chase3(L.x+24+8*Math.sin(S.t*.5),G.world.height(q[0],q[2])+7,L.z+54+5*Math.cos(S.t*.5),9);
  if(pi.straight)return fire(near(C.map(a=>a.m)),{agl:4});
  // a pass: low over his head and on for a while, then round and in again. A takes the one closest to Joss, B the one who matters now and still can be scared
  const d=u=>Math.hypot(u.x-q[0],u.z-q[2]),J=a=>Math.hypot(a.m.x-L.x,a.m.z-L.z);
  if(pi.ps!==G.sent)pi.ps=G.sent,pi.u=null,pi.out=0;
  if(pi.u&&!pi.out&&(d(pi.u.m)<(pi.know?4:6)||!pi.u.alive||pi.u.C.mad>1))pi.out=S.t+(pi.know?.5:1),pi.far=[G.q.v[0],G.q.v[2]];
  if(pi.out){const v=Math.hypot(...pi.far)||1;if(S.t<pi.out)return chase3(q[0]+pi.far[0]/v*30,G.world.height(q[0],q[2])+5,q[2]+pi.far[1]/v*30,18);pi.out=0;pi.u=null}
  if(!pi.u||!pi.u.alive||(pi.know&&pi.u.C.mad>.5)){const w=a=>J(a)+(a.C.on?(pi.know?-30:-14):0)+(pi.know?a.C.n*7+d(a.m)*.25+(a.C.mad>0?60:0)+(a.C.cd>1?20:0):0)+rn()*(pi.know?3:14);pi.u=C.slice().sort((a,b)=>w(a)-w(b))[0];pi.kill=pi.know?(pi.u.C.n>=3||S.peril>.6):S.peril>.8||pi.u.C.n>4}
  const u=pi.u.m,r=d(u),e=pi.err;
  if(pi.kill&&r<40)return fire(u,{agl:3,dive:18});
  return chase3(u.x+e[0]*(pi.know?.4:1.6)+(u.x-q[0])/r*12,u.y+2.6+Math.abs(e[1])*.4,u.z+e[2]*(pi.know?.4:1.6)+(u.z-q[2])/r*12,pi.know?20:17,.14)}
 // the lights. S: at the nearest one. A: looks at the nearest one first, and hits what turns out to be real. B: knows which two, and comes at the dark one from the side
 if(b==='royken'){const Q=S.lights;if(!Q||s<.6)return drift();const D=S.real[1],T=S.real[0],up=Q.filter(l=>l.u.alive);
  if(pi.straight)return up.length?fire(near(up.map(l=>l.u)),{agl:4}):D.v.alive?fire(D.v,{agl:4}):idle();
  const knows=pi.know||0,tgt=T.v.alive&&(knows||Q[3].known)?T.v:D.v.alive&&(knows||S.log.some(l=>l[2]==='found dark'))?D.v:null;
  if(tgt){if(tgt===D.v){const v=D.v,e=q[0]>v.x?1:-1;if(!route([[v.x+e*26,v.z+4,4,11,17]],{id:'dk',tight:1}))return}return fire(tgt,{agl:4,dive:24})}
  const l=up.filter(l=>!l.known).map(l=>l.u);if(l.length){const u=near(l);return steer(u.x+2,u.z+2,13,4.5)}
  return D.v.alive&&S.log.some(l=>l[2]==='found empty')?bot([D.v.x+3,0,D.v.z-2],{agl:5.5,dive:.01,v:14,hold:8}):idle()}
 // the gun: B waits beside the hole for the belt, A goes as he comes, S straight at it
 if(b==='krateret'){const n=S.nest,R=S.row;if(!n||!n.alive)return bot([q[0]+30,0,q[2]+20],{agl:9,dive:.01,hold:9});if(pi.straight)return fire(n,{agl:5});const g=R.next;if(!g)return fire(n,{agl:2,dive:12});
  const d=-R.at(g,q)[2],i=R.passed,e=(pi.gn===(pi.gk=G.sent*9+i)?pi.ge:(pi.gn=pi.gk,pi.ge=gs()*(pi.know?.4:.8))),ph=(S.t-S.t0+3.4)%11.3,to=(7.4-ph+11.3)%11.3+.2;
  // B comes late enough to be at the first hole when he runs dry, and goes all the way in one go
if(pi.gs!==G.sent)pi.gs=G.sent,pi.go=0;if(d<42&&to<2.9)pi.go=1;
  const v=!pi.know?13:i||pi.go?15.5:d<42?3:cl((d-40)/Math.max(.5,(to-2.9+11.3)%11.3),5,18),l=Math.max(-3,d-9),off=(!i&&pi.know&&d>22)?4:0;
  const X=d<4?g.x+g.fx*9:g.x-g.fx*l+g.rx*(off+e),Z=d<4?g.z+g.fz*9:g.z-g.fz*l+g.rz*(off+e);
  return gapline(g,R.at(g,q),d,e,off,g.y+pi.err[1]*.12+(d>40?1.2:0),v)}
 // the line. S: straight down the middle. A: tries to pass close, late and wide. B: a smooth bend past all of them, and then into the nearest one when it is enough
 if(b==='lettingen'){const A=S.line;if(!A||!A.length||S.cease)return A&&A.length?bot([q[0]+90,0,q[2]+3],{agl:5,dive:.01,hold:99}):bot([q[0]+90,0,q[2]+3],{agl:5,dive:.01,hold:99});return along2(S,A,q)}
 // the tank: S straight at it from where he is, A up behind it, B from wreck to wreck, off its tail until he is close
 if(b==='siste'){const v=S.last;if(!v||!v.alive)return idle();const w=v.yaw,a=Math.sin(w),c=Math.cos(w),x=q[0]-v.x,z=q[2]-v.z,L=x*a+z*c,A=x*c-z*a,r=Math.hypot(x,z);
  if(pi.straight)return fire(v,{agl:5});const e=pi.err;
  // B has listened to Odell: stays out of the gunners' reach on one side, and when it goes blind he flies round it and in where the wall is not
  // A tries to outrun the turret with his first drone. Then he does the same as B, but goes when he sees the smoke and not when he hears it come
  if(pi.know||G.sent>1&&!pi.deaf){const k=S.t-S.cpT-.02,i=[15,26,37].find(t=>k>t+(pi.know?-.9:0)&&k<t+(pi.know?5.2:5.8));
   if(i===undefined){pi.sd=0;const o=34,u=x/r,w2=z/r,ax=-w2*5,az=u*5;return chase3(v.x+u*o+ax*.4+a*v.driver.sp*.8,G.world.height(q[0],q[2])+5,v.z+w2*o+az*.4+c*v.driver.sp*.8,Math.min(16,4+Math.abs(r-o)*.9+v.driver.sp*.6))}
   const N=a=>Math.atan2(Math.sin(a),Math.cos(a)),F=N(Math.atan2(x,z)-v.wall);if(!pi.sd)pi.sd=Math.abs(N(v.wall+1.9-w))>Math.abs(N(v.wall-1.9-w))?1:-1;const g=F*pi.sd,m=v.driver.sp;
   if(g>1.5||g<-2.2)return chase3(v.x+a*m*r/16+e[0]*.35,v.y+(r>7?2.6:1.4)+e[1]*.15,v.z+c*m*r/16+e[2]*.35,17,.2);
   const T=v.wall+pi.sd*2;return chase3(v.x+Math.sin(T)*9+a*m*r/17,v.y+4.6,v.z+Math.cos(T)*9+c*m*r/17,r>16?19:12,.16)}
  if(L<-3&&(r<(pi.know?17:14)||Math.abs(A)<2.2&&r<30)){const t=r/(v.driver.sp+(pi.know?9:7));return chase3(v.x-a*3.3+a*v.driver.sp*t*.5+e[0]*.35,v.y+1.2+e[1]*.15,v.z-c*3.3+c*v.driver.sp*t*.5+e[2]*.35,v.driver.sp+11)}
  const o=(pi.know?11:3)*(A>0?1:-1),m=L>-8?-22:Math.max(L+12,-13);return chase3(v.x+a*m+c*o,Math.max(v.y+2.4,G.world.height(q[0],q[2])+1.8),v.z+c*m-a*o,L>-8?17:v.driver.sp+13)}
 return idle()};
window.steer=(X,Z,v,agl,look=0)=>{ // towards a point, with bank and yaw, the height over what is ahead
  const q=G.q.p,d=Math.hypot(X-q[0],Z-q[2])||1,g=40/d;bot([q[0]+(X-q[0])*g,0,q[2]+(Z-q[2])*g],{v,agl,dive:.01});
  const f=G.q.rotate(0,0,-1,[]),a=Math.atan2(X-q[0],-(Z-q[2]))-Math.atan2(f[0],-f[2]),A=Math.atan2(Math.sin(a),Math.cos(a)),V=Math.atan2(G.q.v[0],-G.q.v[2]),c=Math.atan2(X-q[0],-(Z-q[2]))-V,C=Math.atan2(Math.sin(c),Math.cos(c));
  P.axes[0]=cl(C*1.5,-.85,.85);P.axes[3]=cl(A*1.5,-.9,.9)};
window.chase3=(X,Y,Z,v,k=.09)=>{ // towards a point that moves: speed towards it, height held, nose on it
  const q=G.q,dx=X-q.p[0],dz=Z-q.p[2],r=Math.hypot(dx,dz)||1,n=q.rotate(0,0,-1,[]),h=Math.atan2(n[0],-n[2]),e=Math.atan2(dx,-dz)-h,E=Math.atan2(Math.sin(e),Math.cos(e)),
   A=G.world.height(q.p[0]+n[0]*9,q.p[2]+n[2]*9)+1.6,wy=cl((Math.max(Y,r>12?A:-99)-q.p[1])*1.8,-6,6),tilt=Math.max(.5,q.rotate(0,1,0,[])[1]);
  const wx=dx/r*v-q.v[0],wz=dz/r*v-q.v[2],s=Math.sin(h),c=Math.cos(h),F=wx*s-wz*c,R=wx*c+wz*s;
  window.vi=cl((window.vi||0)+(wy-q.v[1])*.0006,-.2,.25);
  P.axes=[cl(R*k,-.7,.7),cl(F*k+.2+v*.012,-.6-(k>.1?.25:0),.85),cl(q.hover/tilt+(wy-q.v[1])*.06+window.vi,0,1)*2-1,cl(E*1.5,-.8,.8),0,0,0,0]};
window.gapline=(g,a,d,e,off,Y,v)=>{ // along the line through an opening: held sideways and in height, the way a person lines up for a gap
  const q=G.q,s=q.v[0]*g.rx+q.v[2]*g.rz,f=q.v[0]*g.fx+q.v[2]*g.fz,u=q.v[1],n=q.rotate(0,0,-1,[]),h=Math.atan2(n[0],-n[2])-Math.atan2(g.fx,-g.fz),k=Math.max(.35,Math.cos(h)),
   ws=cl((off+e-a[0])*1.1,-5,5),wy=cl((Y-q.p[1])*2,-5,5),tilt=Math.max(.5,q.rotate(0,1,0,[])[1]);
  window.vi=cl((window.vi||0)+(wy-u)*.0006,-.2,.25);
  P.axes=[cl((ws-s)*.12*k,-.6,.6),cl((v-f)*.09+.25+v*.012,-.5,.8),cl(q.hover/tilt+(wy-u)*.06+window.vi,0,1)*2-1,cl(-Math.atan2(Math.sin(h),Math.cos(h))*1.4,-.7,.7),0,0,0,0]};
window.along2=(S,A,q)=>{const n=A.length,e=pi.err,B=pi.know,run=S.log.filter(l=>l[2].startsWith('run ')&&!/lost/.test(l[2])).length;
  if(pi.lr!==G.sent){pi.lr=G.sent;pi.dir=1;pi.runs=run}
  if(run>pi.runs){pi.runs=run;pi.dir*=-1;pi.turn=S.t;pi.home=S.targets().some(t=>t.label==='Mark it')}
  // enough on paper: into the nearest of them, and she fires on the smoke
  const mk=S.targets().find(t=>t.label==='Mark it');if(mk)return fire(mk.u||mk,{agl:4,dive:26});
  const mid=(i)=>A.reduce((s,v)=>s+v.z-0,0)/n,off=pi.straight?0:B?4.2:3.4,D=pi.dir;
  // where to be beside each of them: on the side towards the middle of the bend
  const W=A.map((v,i)=>{const c=(A[Math.max(0,i-2)].z+A[Math.min(n-1,i+2)].z+A[Math.max(0,i-1)].z+A[Math.min(n-1,i+1)].z)/4,m=v.z-c,k=Math.sin(i*7.3+G.sent*3.1)*(B?.9:2.6);
    return [v.x,pi.straight?430+26*Math.sin(v.x*.006)-94+(v.z-v.driver.c.points[0].z)*1:v.z-(Math.abs(m)<.1?1:Math.sign(m))*off+k]});
  const X=q[0]+D*(B?15:19);let Z;if(X<=W[0][0])Z=W[0][1];else if(X>=W[n-1][0])Z=W[n-1][1];else{const i=W.findIndex((w,k)=>k<n-1&&X>=w[0]&&X<W[k+1][0]),t=(X-W[i][0])/(W[i+1][0]-W[i][0]),u=t*t*(3-2*t);Z=W[i][1]+(W[i+1][1]-W[i][1])*u}
  return steer(X,Z,pi.straight?24:B?21:19,B?3.6:5)};
window.mayD=()=>{ // outside the barn, on the far side of the door line: the guns have it
  const S=G.story;if(!S||S.gate||S.beat.id!=='veien'||G.q.dead||S.thru===G.sent||S.failed)return;const B=G.world.ruins['Farm'],q=G.q.p,x=q[0]-B.x,z=q[2]-B.z,u=x*Math.cos(B.yaw)-z*Math.sin(B.yaw),v=x*Math.sin(B.yaw)+z*Math.cos(B.yaw);
  if(u>-B.half-1&&u<B.half+60&&(u>B.half||Math.abs(v)>7)){S.note('gapdeath');G.lose('shot')}};
window.tick1=()=>{const S=G.story;
  if(pi.beat!==S.beat.id){pi.beat=S.beat.id;pi.t0=S.t}
  if(pi.sent!==G.sent){pi.sent=G.sent;pi.err=[gs()*HAND.sd,gs()*HAND.sd,gs()*HAND.sd];pi.t1=S.t}
  if(pi.none||G.q.dead||G.ops.launch.hold||S.failed){P.axes=[0,0,-.2,0,0,0,0,0];if(pi.none&&!G.q.dead&&!S.failed)bot([G.q.p[0],0,G.q.p[2]-30],{hold:200,agl:14,dive:0})}
  else if(S.t-pi.t0<pi.react||S.t-pi.t1<(pi.know?.1:.5))drift();else PIL[S.id](S,S.beat.id,S.t-pi.t0);
  step();mayD()};
window.play=(m,who,lv,seed,beat,o={})=>{ // {ok, why, t, sent}
  rs=seed*7919+13;Math.random=rn;pi={...W[who],who,err:[0,0,0],east:0,...o};G.set.danger=lv;
  G.camp.mem.d.at=null;G.camp.from=beat?{id:m,beat,m:{line:1,lost:{},krater:1,krok:0,harm:1,barn:1,fled:0}}:null;G.start(m);lastS=G.story;const S=G.story,B=S.def.beats.map(b=>b.id),i0=beat?B.indexOf(beat):0,nx=S.def.beats.slice(i0+1).find(b=>b.cp);
  let n=0;const lim=(o.sec||(beat?200:900))*60,sent0=G.sent;
  while(n<lim){tick1();n++;if(S.failed)return {ok:0,why:Object.keys(S.fails)[0],beat:S.beat.id,t:+(n/60).toFixed(1),sent:G.sent-sent0};
   if(G.state!=='fly'||S.over||(beat?B.indexOf(S.beat.id)>i0:/^(brannen|tallet|opprop)$/.test(S.beat.id)))return {ok:1,beat:S.beat.id,t:+(n/60).toFixed(1),sent:G.sent-sent0,m:JSON.stringify(S.m)}}
  return {ok:0,why:'time',beat:S.beat.id,t:lim/60,sent:G.sent-sent0}};0
"""
PARTS={'tur':['jordet','veien','hill','kvern'],'daggry':['lytteposten','royken','krateret','lettingen','siste']}
if __name__=='__main__':
    a=sys.argv[1:];opt=dict(x.split('=') for x in a if '=' in x);n=int(opt.get('n',12));lvs=[float(x) for x in opt.get('lv','1').split(',')]
    def open_(p):
        b,g=boot(p,320,200)
        g.evaluate("(()=>{const T=G.threats,n=T.near;T.near=function(b,x,y,z,d){if(b.s&&b.s.aim&&d<4&&window.pi)pi.last=(pi.last||0)+1;return n.call(T,b,x,y,z,d)}})()")
        if 'sd' in opt: g.evaluate("HAND.sd=%s"%opt['sd'])
        return b,g
    def work(g,j):
        (m,w,lv,bt),i=j;r=g.evaluate("([m,w,l,s,b,o])=>play(m,w,l,s,b,o)",[m,w,lv,i+1,bt,{'east':int('east' in a)}])
        if 'trace' in a and i==n-1: r['log']=g.evaluate("lastS.log.map(l=>l.join(' ')).slice(-60).join(' | ')")
        return r
    if 'tries' in a:
        with sync_playwright() as p:
            b,g=open_(p)
            for m in [x for x in a if x in PARTS] or ['tur']:
                for bt in PARTS[m]:
                    T=[]
                    for i in range(n):
                        k=1
                        while k<9 and not g.evaluate("([m,w,l,s,b])=>play(m,w,l,s,b)",[m,'A' if k<3 else 'B',lvs[0],i*10+k,bt])['ok']: k+=1
                        T.append(k)
                    print(f"{m} tries for A, lv{lvs[0]:g} {bt:12s} mean {sum(T)/n:.1f}  median {sorted(T)[n//2]}  most {max(T)}",flush=True)
            b.close();sys.exit()
    rows=[(m,w,lv,bt) for m in [x for x in a if x in PARTS] or ['tur'] for w in [x for x in a if x in 'ABSN'] or ['A','B','S'] for lv in lvs for bt in ([None] if 'full' in a else [opt['part']] if 'part' in opt else PARTS[m])]
    with sync_playwright() as p:
        T0=time.time()
        for (m,w,lv,bt),R in simlib.rounds(open_,work,rows,n,p):
            ok=[r for r in R if r['ok']];why={}
            for r in R:
                if not r['ok']: k=(r['beat']+':' if not bt else '')+str(r['why']);why[k]=why.get(k,0)+1
            md=lambda l:sorted(l)[len(l)//2] if l else '-'
            print(f"{m} {w} lv{lv:g} {bt or 'WHOLE':12s} {len(ok)}/{n}  t ok {md([r['t'] for r in ok])}  t fail {md([r['t'] for r in R if not r['ok']])}  drones {md([r['sent'] for r in R])}  lost {why}  ({time.time()-T0:.0f}s)",flush=True)
            if 'trace' in a: print('   ',R[-1]['log'])
