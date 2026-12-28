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
window.go1=()=>{const S=G.story;if(S&&!G.q.dead&&!G.ops.launch.hold){SK.slow&&G.sent%2&&(window.sl=window.sls===G.sent?sl+1:0,window.sls=G.sent,sl<SK.slow*60)?bot([G.q.p[0]-Math.sin(G.base.yaw)*9,0,G.q.p[2]-9],{hold:30,agl:9}):fly[S.id](S)}else P.axes=[0,0,-.2,0,0,0,0,0];step()};
// puts the drone at p (height over the ground) looking towards t, for pictures of a certain moment
window.stand=(p,t,o=-.62)=>{const w=G.world,q=G.q;if(q.dead||G.lost){G.lost=null;q.dead=false}G.obsOn=false;q.armed=true;q.p=[p[0],w.height(p[0],p[2])+p[1],p[2]];const y=Math.atan2(p[0]-t[0],p[2]-t[1]),a=Math.cos(y/2),b=Math.sin(y/2),c=Math.cos(o/2),d=Math.sin(o/2);q.q=[a*c,a*d,b*c,-b*d];q.v=[-Math.sin(y)*14,0,-Math.cos(y)*14];G.link.v=G.link.c=.95;G.vidHit=0;G.ops.cut.stop();G.camera(.01);G.world.update(.02,G.cam.position)};
// until something is true, at most n seconds
window.till=(f,n=60)=>{for(let i=0;i<n*60&&G.state==='fly';i++){go1();const Z=G.story;if(Z&&Z.id==='bro'&&Z.failed){Z.failed=false;Z.view=null;Z.rewind()}if(f&&f(G.story))return (i/60).toFixed(1)}return f?'aldri':'ferdig'};
window.info=()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;return i.calls+' kall '+(i.triangles/1e6).toFixed(2)+' M tri'};
// beats with start and length, and the longest stretch without an event
window.table=()=>{const S=window.lastS,L=S.log,o=[],B=[];for(const e of L)if(e[2].startsWith('beat '))B.push([e[0],e[2].slice(5),0,0]);B.forEach((b,i)=>{const e=i+1<B.length?B[i+1][0]:S.t;b[2]=e-b[0];let p=b[0],m=0,w=0;for(const x of L)if(x[0]>=b[0]&&x[0]<=e){if(x[0]-p>m){m=x[0]-p;w=p}p=x[0]}if(e-p>m){m=e-p;w=p}b[3]=m;b[4]=w});return B.map(b=>[b[1],+b[0].toFixed(1),+b[2].toFixed(1),+b[3].toFixed(1),+(b[4]||0).toFixed(1)])};
0"""
SKILL={'S':"SK={v:22,miss:0,slow:0,kind:'S'}",'A':"SK={v:20,miss:1.5,slow:0,kind:'A'}",'B':"SK={v:22,miss:.7,slow:0,kind:'B'}",'good':"SK={v:23,miss:0,slow:0}",'mid':"SK={v:20,miss:1.6,slow:2}",'poor':"SK={v:17,miss:3.4,slow:5,over:1,direct:1}",'none':"SK={v:17,miss:0,slow:0,none:1}"}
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
MOMENTS['bro']=[('01start','S.t>1.25',9),('02vent','S.t>9',20,'[-500,9,190],[-560,60],-.05'),('03naa','S.col.stopped',90,'[-538,13,S.col.wrecks[0].v.z-28],[-560,S.col.wrecks[0].v.z],-.1'),
 ('04bakover','S.beat.id=="last"&&S.col.tail&&S.col.tail.back',30,'[-535,15,S.col.tail.v.z+34],[-560,S.col.tail.v.z],-.3'),('05vrak','banks','S.beat.id=="banks"&&S.col.p&&S.col.p.w.e>1.3',60,'[-547,19,S.col.p.w.v.z+18],[-560,S.col.p.w.v.z],-.35'),('06kant','S.beat.id=="banks"&&S.col.falls.length>0&&S.col.falls[0].t>.5',70),
 ('07ring','marks','S.beat.id=="marks"&&S.flying=="big"&&Math.hypot(q[0]+560,q[2]-S.B.ring[0].at[2])<26',40),('08pilar','S.B.broken==1',40,'[-520,9,104],[-560,110],-.05'),('09bue','S.B.broken==2',60,'[-505,12,130],[-560,130],-.05'),('10under','ring','S.beat.id=="ring"&&S.flying=="big"&&q[0]<-540&&q[0]>-556',40),
 ('11fall','S.beat.id=="fall"&&S.B.down>.9',200),('12fall','S.B.down>2.75',9),('13fall','S.B.down>4.1',9),('14fall','S.B.down>5.8',9),('15fall','S.beat.id=="fall"&&S.B.down>11',9),('16hus','S.beat.id=="house"&&S.t-S.cpT>14',40,'[-585,20,60],[S.window[0],S.window[2]],-.12')]
if __name__=='__main__':
    a=sys.argv[1:] or ['run'];ms=[m for m in a if m in('tur','daggry','bro')] or ['tur','daggry'];sk=[s for s in a if s in SKILL] or ['good','mid','poor']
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
                    if bt: g.evaluate(f"{SKILL[sk[0]]};G.camp.from={{id:'{m}',beat:'{bt}',m:{{line:1,lost:{{}},krater:1,krok:0,barn:1,fled:0}}}};G.start('{m}');lastS=G.story;window.wk=0;0")
                    r=g.evaluate(f"till(S=>{{const q=S.G.q.p;return {f}}},{t})")
                    if r=='aldri': print('   ikke nådd:',n,g.evaluate("G.story&&G.story.beat.id+' '+G.story.t.toFixed(1)"));continue
                    if not only or n[:2] in only:
                        if st: g.evaluate(f"{{const S=G.story;stand({st[0]})}};0")
                        snap(g,m+n)
                b.close()
        ok=lambda n,c,x='':print(('OK   ' if c else 'FEIL ')+n,x,flush=True)
        if 'cp' in a:
            b,g=boot(p,960,540)
            W="JSON.stringify([[...G.world.solids.m.values()].reduce((s,l)=>s+l.length,0),G.scene.children.length,G.world.murk>1e6,+G.world.scene.fog.density.toFixed(5),G.units.men.length>99])"
            g.evaluate("G.set.danger=0;G.start('tur');G.toMenu();G.camp.mem.d.at=null;ui.show('menu')");w0=g.evaluate(W);g.evaluate("SK={v:20,miss:0,slow:0};0")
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
            g.click('#d-menu');g.wait_for_timeout(100);ok('neste er The Bridge',g.evaluate("document.querySelector('#camp .now b').textContent")=='The Bridge' and g.evaluate(W)==w0,g.evaluate(W))
            # The Bridge: lost, back in under two seconds, skipped through, and the map as it was
            g.evaluate("SK={v:22,miss:0,slow:0,kind:'S'};G.start('bro');for(let i=0;i<5400&&!G.story.failed;i++)go1();0");ok('for tidlig er tapt',g.evaluate("!!G.story.failed&&G.story.lostIt")=='early')
            g.evaluate("for(let i=0;i<300;i++)go1();0");r=g.evaluate("(()=>{const h=G.input.hitKey;G.input.hitKey=()=>true;let n=0;while(G.story.failed&&n<300){go1();n++}G.input.hitKey=h;while(G.story.again&&n<300){go1();n++}return [n/60,G.story.beat.id,G.q.dead]})()");ok('tilbake',r[0]<2 and r[1]=='first' and not r[2],r)
            seen=[]
            for i in range(9):
                g.evaluate("till(null,3)");seen.append(g.evaluate("G.story.beat.id"));g.evaluate("G.camp.skip();for(let i=0;i<30;i++)go1();0")
                if g.evaluate("G.state")!='fly':break
            ok('hele The Bridge kan hoppes gjennom','house' in seen,seen);g.evaluate("till(null,90)");g.wait_for_timeout(300);g.screenshot(path=OUT+'side_slutt5.png');ok('ferdig, tallet er husket',g.evaluate("G.state=='end'&&G.camp.mem.d.facts.over>=0&&G.camp.mem.d.facts.bridge==1"),g.evaluate("JSON.stringify(G.camp.mem.d.facts)"))
            g.click('#d-menu');g.wait_for_timeout(100);ok('menyen til slutt',g.evaluate("document.querySelector('#camp .now b').textContent")=='The Front Line' and g.evaluate(W)==w0,(w0,g.evaluate(W)))
            g.evaluate("G.start('front');for(let i=0;i<120;i++)step();0");ok('Frontlinjen virker etterpå',g.evaluate("G.state+G.mid+!!G.story")=='flyfrontfalse');g.evaluate("G.toMenu()")
            g.reload();g.wait_for_function('window.ready');ok('husket etter omlasting',g.evaluate("Object.keys(G.camp.mem.d.done).join()")=='tur,daggry,bro');b.close()
        if 'menu' in a:
            for w,h in ((1440,780),(1280,745)):
                b,g=page(p,w,h,init=MOCK);g.evaluate("ui.turn('missions');G.world.update(.05,G.cam.position);G.draw(.06);G.draw(.06);G.draw(.06)");g.screenshot(path=OUT+f'meny_{h}.png');ok('ingen rulling',g.evaluate("(()=>{const m=document.querySelector('#menu');return m.scrollHeight<=m.clientHeight+1})()"),h)
                g.evaluate("Object.assign(G.camp.mem.d,{done:{tur:{n:1,t:192}},at:{id:'daggry',beat:'royken',m:{line:1,lost:{}}}});ui.show('menu');ui.turn('missions');document.querySelector('#camp details').open=true;G.draw(.06)");g.screenshot(path=OUT+f'meny2_{h}.png');g.evaluate("ui.brief('daggry');G.draw(.06)");g.screenshot(path=OUT+f'meny3_{h}.png');b.close()

        if 'sound' in a:
            # the real loop with real sound: no errors, and levels that make sense
            b,g=page(p,480,300,test=False);g.click('#c-go');g.click('#b-start');g.evaluate('G.draw=()=>{}');g.keyboard.down('w');g.wait_for_timeout(1500)
            g.evaluate("(()=>{const X=G.snd.x,m=[G.snd.m,G.camp.snd.out,G.camp.snd.mus].map(n=>{const a=X.createAnalyser();a.fftSize=2048;n.connect(a);return a});const d=new Float32Array(2048);window.lev=()=>m.map(a=>{a.getFloatTimeDomainData(d);let s=0,p=0;for(const v of d){s+=v*v;p=Math.max(p,Math.abs(v))}return +Math.sqrt(s/2048).toFixed(3)})})()")
            for m,bt in (('tur','jordet'),('tur','kvern'),('daggry','lytteposten'),('daggry','royken'),('daggry','stille'),('daggry','lettingen'),('daggry','opprop')):
                g.evaluate(f"G.camp.from={{id:'{m}',beat:'{bt}',m:{{line:1,lost:{{}},krok:0,barn:1,fled:0}}}};G.set.danger=0;G.start('{m}')");L=[]
                for i in range(14):
                    g.wait_for_timeout(700);L.append(g.evaluate("lev()"))
                print('  ',m,bt,'spill',max(x[0] for x in L),'scene',[x[1] for x in L][::2],'musikk',[x[2] for x in L][::3],g.evaluate("G.story.t.toFixed(1)+' s, motorer '+G.camp.snd.src.size"))
            g.evaluate("G.pause()");g.wait_for_timeout(900);ok('stille i pausen',max(g.evaluate("lev()")[1:])<.01,g.evaluate("lev()"));g.evaluate("G.resume()");g.wait_for_timeout(2500);ok('lyden kommer tilbake',g.evaluate("lev()")[1]>0 or g.evaluate("lev()")[2]>0,g.evaluate("lev()"))
            g.evaluate("G.toMenu()");g.wait_for_timeout(900);ok('stille i menyen',max(g.evaluate("lev()")[1:])<.01);b.close()
