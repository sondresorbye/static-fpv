# The campaign, flown by a scripted pilot. python3 camp.py [run|pics|menu|cp] [tur|daggry] [good|poor] ...
# run: whole missions, prints when every beat began, what was said, and the longest time nothing happened.
# pics: a picture through the pilot's camera at each named moment -> /tmp/camp. cp: checkpoints, restart, skipping, leaving. menu: the pages.
from lib import *
import json
exec(open('play.py').read().split('with sync_playwright')[0])
OUT='/tmp/camp/';os.makedirs(OUT,exist_ok=True)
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
 tur(S){if(SK.none)return bot([G.q.p[0],0,G.q.p[2]-30],{hold:200,agl:14,dive:0});const b=S.beat.id,q=G.q.p,B=G.world.ruins['Gården'];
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
window.go1=()=>{const S=G.story;if(S&&!G.q.dead&&!G.ops.launch.hold){SK.slow&&G.sent%2&&(window.sl=window.sls===G.sent?sl+1:0,window.sls=G.sent,sl<SK.slow*60)?bot([G.q.p[0]-Math.sin(G.base.yaw)*9,0,G.q.p[2]-9],{hold:30,agl:9}):fly[S.id](S)}else P.axes=[0,0,-.2,0,0,0,0,0];step()};
// puts the drone at p (height over the ground) looking towards t, for pictures of a certain moment
window.stand=(p,t,o=-.62)=>{const w=G.world,q=G.q;if(q.dead||G.lost){G.lost=null;q.dead=false}G.obsOn=false;q.armed=true;q.p=[p[0],w.height(p[0],p[2])+p[1],p[2]];const y=Math.atan2(p[0]-t[0],p[2]-t[1]),a=Math.cos(y/2),b=Math.sin(y/2),c=Math.cos(o/2),d=Math.sin(o/2);q.q=[a*c,a*d,b*c,-b*d];q.v=[-Math.sin(y)*14,0,-Math.cos(y)*14];G.link.v=G.link.c=.95;G.vidHit=0;G.ops.cut.stop();G.camera(.01);G.world.update(.02,G.cam.position)};
// until something is true, at most n seconds
window.till=(f,n=60)=>{for(let i=0;i<n*60&&G.state==='fly';i++){go1();if(f&&f(G.story))return (i/60).toFixed(1)}return f?'aldri':'ferdig'};
window.info=()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;return i.calls+' kall '+(i.triangles/1e6).toFixed(2)+' M tri'};
// beats with start and length, and the longest stretch without an event
window.table=()=>{const S=window.lastS,L=S.log,o=[],B=[];for(const e of L)if(e[2].startsWith('beat '))B.push([e[0],e[2].slice(5),0,0]);B.forEach((b,i)=>{const e=i+1<B.length?B[i+1][0]:S.t;b[2]=e-b[0];let p=b[0],m=0,w=0;for(const x of L)if(x[0]>=b[0]&&x[0]<=e){if(x[0]-p>m){m=x[0]-p;w=p}p=x[0]}if(e-p>m){m=e-p;w=p}b[3]=m;b[4]=w});return B.map(b=>[b[1],+b[0].toFixed(1),+b[2].toFixed(1),+b[3].toFixed(1),+(b[4]||0).toFixed(1)])};
0"""
SKILL={'good':"SK={v:23,miss:0,slow:0}",'mid':"SK={v:20,miss:1.6,slow:2}",'poor':"SK={v:17,miss:3.4,slow:5,over:1,direct:1}",'none':"SK={v:17,miss:0,slow:0,none:1}"}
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
 ('09krater','krateret','S.t>9&&S.muz>.6',30,'[-32,4,413],[-66,370],-.45'),('10reiret','krateret','S.t>13&&S.muz>.6',30,'[-102,5,330],[-84,352],-.55'),('11stille','stille','S.t>14',30,'[14,3.2,446],[24,400],-.35'),('12lysner','lettingen','S.sky.now.d<.013',30,'[20,8,440],[14,280],-.3'),('13linja','lettingen','S.t>10.5',30,'[20,7,380],[10,280],-.3'),('14stotet','lettingen','!S.cease&&S.t>24',60,'[2,6,382],[20,300],-.4'),('15salve','lettingen','S.log.some(l=>l[2]=="salve"&&S.t-l[0]>6.6)',60,'[22,9,440],[22,340],-.35'),('16siste','siste','S.last&&S.last.alive&&S.last.driver.at>50',60,'[30,3,424],[22,370],-.35'),('17naer','siste','S.last&&D2(S.last,q)<22&&!S.G.q.dead',30),('18morgen','opprop','S.t>15',60,'[0,4.5,411],[24,452],-.4'),('19opprop','opprop','S.log.some(l=>/Eik: Lo/.test(l[2]))',60,'[14,5.5,458],[30,390],-.3')]}
if __name__=='__main__':
    a=sys.argv[1:] or ['run'];ms=[m for m in a if m in('tur','daggry')] or ['tur','daggry'];sk=[s for s in a if s in SKILL] or ['good','mid','poor']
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
                        if st: g.evaluate(f"stand({st[0]});0")
                        snap(g,m+n)
                b.close()
