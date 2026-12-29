# Gaps (src/gaps.js): is through always counted and never punished, and round it always punished? Scripted pilots, no drawing.
# python3 gap.py [table] [rules] [race] [pics] [down]      RUNS=3 for more of each. Pictures in /tmp/gap
import simlib;simlib.parts(logic='table rules turn race',extra='pics down')
from lib import *
import os
src=open('play.py').read();exec(src.split('def shot')[0])
N=int(os.environ.get('RUNS','2'));A=sys.argv[1:] or ['table','rules','turn','race'];bad=0;OUT='/tmp/gap/';os.makedirs(OUT,exist_ok=True)
def ok(n,c,x=''):
    global bad
    bad+=not c;print(('OK   ' if c else 'FEIL ')+n,x,flush=True)
# A pilot that flies a line of points at a given speed. He is moved by the real physics: the flight controller gets stick values in acro
# and the speed is held by a simple law on the wanted acceleration, so that 140 km/h and hard weaving are possible.
PILOT="""
G.snd.start=()=>{};G.set.voice='off';G.set.danger=1;window.EV=[];for(const n of ['gap','lost','hurt'])G.bus.on(n,e=>EV.push({ev:n,id:e.id,ok:e.ok,why:e.why,t:G.t,round:e.round}));
G.controls=function(dt){this.mode='acro';this.stick=0;this.rc={r:0,p:0,y:0,t:0,mode:'acro'};this.loadLive=false;this.link.v=this.link.c=1};
// put at p with speed v, nothing left from before
window.put=(p,v,yaw=0)=>{const q=G.q;G.lost=null;G.left=9;G.spawn();G.ops.launch.t=99;G.ops.launch.hold='';q.reset(...p,yaw);q.v=v.slice();q.armed=true;q.dead=false;G.threats.fresh();G.threats.quiet=0;G.threats.hist.length=0;G.gaps.pp=null;EV.length=0};
// The body is turned to give the acceleration the pilot wants, at most a of it. That is what good hands do, without the hands.
window.steer=(want,a,dt)=>{const q=G.q,e=want.map((w,i)=>(w-q.v[i])*6),l=Math.hypot(...e),k=l>a?a/l:1;for(let i=0;i<3;i++)q.v[i]+=e[i]*k*dt};
window.fly1=(dt,want,a)=>{const q=G.q,st=q.step;let v=q.v.slice();
  // the propellers are left out: the way is what is tested, and the real collisions, rounds and hits work on it
  q.step=function(h){steer(want,a,h);for(let i=0;i<3;i++)q.p[i]+=q.v[i]*h;q.om=[900,900,900,900]};G.fly(dt);q.step=st};0
"""
SET="""
// kind: which way. v: m/s. dt: length of a picture. Returns what happened.
window.trial=(kind,v,dt,o={})=>{const g=G.row.list[0],S=o.side||1,d0=Math.max(60,v*2.6),tr={kind,v,passed:false,shot:false,warn:null,line:null,death:null,far:null};G.row.reset();G.row.tried=false;G.row.warned=0;G.gaps.said=true;
  const rnd=()=>Math.random()-.5,w=g.w/2,h=g.h/2,y0=g.y,gy=G.world.height(g.x,g.z);
  // where he crosses the line: metres to the side and over the middle
  const at={through:[rnd()*w*1.1,rnd()*h*1.1],edge:[S*(w-.16),rnd()*h],corner:[S*(w-.16),h-.16],beside:[S*(16.5+Math.random()*3),0],wide:[S*(40+Math.random()*70),6],over:[rnd()*8,g.y+7.5-y0+Math.random()*4],high:[rnd()*30,60+Math.random()*50],under:[rnd()*6,3-y0+gy],weave:[S*22,3],turn:[S*(17+Math.random()*4),1],back:[0,0]}[kind];
  const dir=kind==='back'?-1:1,P=[g.x+at[0],y0+at[1],g.z+d0*dir];
  put(P,[0,0,-v*dir]);if(kind==='back'){G.row.list[0].was=false}
  let t=0,turned=false;const T=(d0+Math.max(90,v*2.5))/v+1.5;
  for(;t<T;t+=dt){const q=G.q,z=(q.p[2]-g.z)*dir;let vx=0,vy=0,vz=-v*dir;if(kind!=='high')vy=Math.max(-6,Math.min(6,(P[1]-q.p[1])*3));vx=Math.max(-8,Math.min(8,(P[0]-q.p[0])*3));
    if(kind==='weave'||o.weave){vx=Math.sin(t*5.2)*Math.min(18,v*.7);vy=Math.cos(t*4.1)*7+(P[1]-q.p[1])*1.2}
    if(G.row.warnT>0&&tr.warn===null){tr.warn=z;tr.warnT=t}
    // sees the tracers, and after .45 s he brakes as hard as a loaded five-inch can and flies back
    if(kind==='turn'&&tr.warn!==null&&t-tr.warnT>.45){turned=true;vz=14;vx=0;vy=2}
    const last=z;fly1(dt,[vx,vy,vz],kind==='turn'&&turned?24:kind==='weave'?55:40);
    const z1=(G.q.p[2]-g.z)*dir;if(last>0&&z1<=0&&tr.line===null)tr.line=t;
    if(G.lost){tr.death=t;tr.why=G.lost.why;tr.at=z1;tr.x=G.q.p[0]-g.x;break}
    if(turned&&z1>50)break}
  tr.passed=EV.some(e=>e.ev==='gap'&&e.ok);tr.told=EV.some(e=>e.ev==='gap'&&!e.ok);tr.hurt=EV.filter(e=>e.ev==='hurt').length;tr.shot=tr.why==='shot';if(tr.death!==null&&tr.line!==null)tr.after=tr.death-tr.line;if(tr.warn!==null&&tr.line!==null)tr.lead=tr.line-tr.warnT;return tr};0
"""
def ready(p,w=1280,h=745):
    b,g=page(p,w,h,init=MOCK);g.evaluate(open('gaprange.js').read()+';0');g.evaluate(PILOT);g.evaluate(SET);return b,g
def table(p):
    b,g=ready(p);g.evaluate("G.start('gapbarn');0")
    print('blind spots',g.evaluate("(()=>{const b=G.row.blind();return b.blind.length+' of '+b.of})()"))
    print(f"{'way':9}{'km/h':>5}{'fps':>5}  counted  shot  hurt   after line s      warned before line s")
    for kind in ['under','through','edge','corner','back','turn','beside','wide','over','high','weave']:
        g.evaluate(f"if(G.mid!=='{'gaphigh' if kind=='under' else 'gapbarn'}')G.start('{'gaphigh' if kind=='under' else 'gapbarn'}');0")
        for kmh in [30,80,140]:
            for fps in [60,10]:
                r=[g.evaluate(f"(()=>{{const dt=1/{fps},n=Math.ceil(dt/.034);return trial('{kind}',{kmh/3.6},dt/n,{{side:{-1 if i%2 else 1}}})}})()") for i in range(N*2)]
                th=kind in('through','edge','corner');n=len(r);c=sum(x['passed'] for x in r);s=sum(x['shot'] for x in r);d=sum(1 for x in r if x['hurt'])
                af=[x['after'] for x in r if x.get('after') is not None];le=[x['lead'] for x in r if x.get('lead') is not None]
                good=(c==n and s==0 and d==0) if th else (c==0 and s==0 and d==0) if kind in('back','turn') else (c==0 and s==n and all(x['told'] for x in r))
                if kind=='turn':good=good and all(x['warn'] is not None for x in r)
                ok(f"{kind:9}{kmh:5}{fps:5}",good,f"  {c}/{n}     {s}/{n}   {d}   "+(f"{min(af):.2f} to {max(af):.2f}" if af else '-').ljust(18)+(f"{min(le):.2f} to {max(le):.2f}" if le else '-')+('' if good else ' '+str([x.get('why') for x in r])))
    b.close()
def rules(p):
    b,g=ready(p)
    # every setting, both drones, and the modes that make the enemy kinder
    for frame in ['strike','bomber']:
        for danger in [.5,1,2]:
            g.evaluate(f"MISSIONS.gapbarn.frame='{frame}';G.set.danger={danger};G.start('gapbarn');0")
            for mode in ['acro','assist']:
                g.evaluate(f"G.controls=function(){{this.mode='{mode}';this.stick=0;this.rc={{r:0,p:0,y:0,t:0,mode:'acro'}};this.loadLive=false;this.link.v=this.link.c=1}};0")
                r=[g.evaluate(f"trial('{k}',22,1/60)") for k in ['beside','weave','high']*N]+[g.evaluate("trial('through',22,1/60)") for _ in range(N)]
                a=r[:-N];ok(f'{frame} accuracy {danger} {mode}',all(x['shot'] and x['told'] for x in a) and all(x['passed'] and not x['hurt'] and not x['death'] for x in r[-N:]),f"down after {min(x['after'] or 9 for x in a):.2f} to {max(x['after'] or 9 for x in a):.2f} s")
    g.evaluate("MISSIONS.gapbarn.frame='strike';G.set.danger=0;G.start('gapbarn');0")
    r=g.evaluate("trial('beside',22,1/60)");ok('nobody hits: around costs nothing and the row goes on',not r['shot'] and r['passed'] and g.evaluate("G.row.done"),r.get('why') or '')
    # the guns do not fire at somebody who waits in front of it, or hangs right behind it after having gone through
    g.evaluate("G.set.danger=1;G.start('gapbarn');0")
    r=g.evaluate("""(()=>{const q=G.row.list[0],n0=G.threats.stat.fired;put([q.x+12,q.y+5,q.z+40],[0,0,0]);for(let i=0;i<60*8;i++)fly1(1/60,[Math.sin(i/40)*3,0,0],20);const a=[G.threats.stat.fired-n0,!!G.lost];
      put([q.x,q.y,q.z+20],[0,0,-8]);for(let i=0;i<60*12;i++)fly1(1/60,[0,q.y+1-G.q.p[1],G.q.p[2]<q.z-6?0:-8],20);return [...a,G.threats.stat.fired-n0,!!G.lost,G.row.done]})()""")
    ok('silent while he waits before it, and after he came through',r==[0,False,0,False,True],r)
    # round the far end of the line, and in behind it: 170 m to the side, then back
    r=g.evaluate("""(()=>{G.start('gapbarn');const q=G.row.list[0];put([q.x+170,q.y+20,q.z+30],[0,0,-20]);let t=0;for(;t<9&&!G.lost;t+=1/60)fly1(1/60,G.q.p[2]>q.z-50?[0,0,-20]:[-20,0,0],30);return [!!G.lost,G.lost&&G.lost.why,Math.round(G.q.p[0]-q.x),G.lost&&G.lost.note]})()""")
    ok('round the far end of the line',r[0] and r[1]=='shot' and r[2]>120,r)
    # why, in words: on the card under SHOT DOWN, once, and no other explanation
    r=g.evaluate("""(()=>{G.start('gapbarn');G.msgs.length=0;const L=[],o=G.log;G.log=function(t){L.push(t);return o.apply(this,arguments)};trial('beside',20,1/60);const V=G.ops.tv.V,W=[];G.gaps.warn(W);G.log=o;return [V&&V.title,V&&V.sub,W.length,L.filter(t=>/Shot down by/.test(t)).length,!!G.lost]})()""")
    ok('the reason stands once, on the card',r==['SHOT DOWN','YOU MISSED THE GAP',0,0,True],r)
    # three in a row, where the guns found their own places
    r=g.evaluate("""(()=>{G.start('gaprow');const R=G.row,b=R.blind(),L=R.list,out={blind:b.blind.length+' of '+b.of,guns:R.guns.length};
      const go=(P,v)=>{let i=0;for(let t=0;t<20&&i<P.length&&!G.lost;t+=1/60){const p=P[i],d=p.map((c,k)=>c-G.q.p[k]),l=Math.hypot(...d);if(l<1.1){i++;continue}fly1(1/60,d.map(c=>c/l*v),50)}};
      const c=L.map(g=>[g.x,g.y,g.z]),mid=(k,s)=>[L[k].x+s,L[k].y,L[k].z-12];
      put([c[0][0],c[0][1],c[0][2]+40],[0,0,-12]);go([...c,[c[2][0],c[2][1]+1,c[2][2]-15]],12);out.all=[R.passed,R.done,!!G.lost,EV.filter(e=>e.ev==='gap').map(e=>e.id).join()];
      R.reset();put([c[0][0],c[0][1],c[0][2]+40],[0,0,-12]);go([c[0],mid(0,10),[c[1][0]+14,c[1][1],c[1][2]+4],[c[1][0]+14,c[1][1],c[1][2]-30]],12);out.second=[!!G.lost,G.lost&&G.lost.gap,G.lost&&G.lost.note,R.passed,R.tries];
      // the next drone: before the first one, turned towards it, and nobody fires at it
      for(let i=0;i<240&&G.lost;i++)G.fly(1/60);const f=G.ops.launch.from,q=G.q.p,hd=-Math.sin(f?f.yaw:0)*(L[0].x-q[0])-Math.cos(f?f.yaw:0)*(L[0].z-q[2]);out.next=[!G.lost,Math.round(q[2]-L[0].z),+(hd/Math.hypot(L[0].x-q[0],L[0].z-q[2])).toFixed(2)];
      // a crash between two of them starts the row again
      R.reset();put([c[0][0],c[0][1],c[0][2]+20],[0,0,-12]);go([c[0],[c[0][0],c[0][1],c[0][2]-6]],12);const was=R.passed;G.ops.launch.t=99;G.lose('crash');out.crash=[was,R.passed,G.lost.note||''];return out})()""")
    ok('three in a row: all through',r['all']==[3,True,False,'g0,g1,g2'],r['all']);ok('three in a row: round the second one',r['second'][0] and r['second'][1]=='g1' and r['second'][3:]==[0,1],r['second'])
    ok('the next drone starts before the first one',r['next'][0] and 40<r['next'][1]<110 and r['next'][2]>.95,r['next']);ok('a crash between two starts the row again, and is not called a miss',r['crash']==[1,0,''],r['crash']);ok('guns find their own places',r['guns']==3 and r['blind'].startswith('0 '),r['blind'])
    # in a story: S.gaps, back to the checkpoint, and nothing is left behind
    r=g.evaluate("""(()=>{const n=()=>{let k=0;for(const a of G.world.solids.m.values())k+=a.length;return k};G.toMenu();const s0=n();G.start('daggry');G.fly(1/60);if(G.reel.film)G.reel.film.end();const S=G.story,q=G.q.p.slice(),v0=G.units.vehicles.length;const d={id:'x',x:q[0],y:G.world.height(q[0],q[2]-60)+2,z:q[2]-60,yaw:0,w:3,h:3};
      const R=S.gaps([d],{miss:'checkpoint'});G.gaps.wall(d,{w:8,h:5});const v1=G.units.vehicles.length;put([d.x+25,d.y+3,d.z+30],[0,0,-15]);for(let i=0;i<240&&!G.lost;i++)fly1(1/60,[0,0,-15],30);const L=S.failed;let back=false;
      for(let i=0;i<60*12&&!back;i++){G.fly(1/60);if(S.failed&&i>90)S.failed.go=true;back=!G.gaps.rows.length}const out=[v1-v0,!!L&&L.o.text,S.beat.id,back&&!S.failed&&!G.q.dead,G.units.vehicles.filter(v=>v.gap).length];G.toMenu();return [...out,n()-s0]})()""")
    ok('in a story: MISSION FAILED, then back to the checkpoint, all of it gone',r[1]=='You missed the gap.' and r[0]>=2 and r[3] and r[4]==0 and r[5]==0,r)
    b.close()
def turn(p):
    # The real drone, flown by stick values: he sees the tracers, .5 s later he pulls the nose up and gives full throttle. Does he stop before the line?
    b,g=ready(p);g.evaluate("window.C0=Object.getPrototypeOf(G).controls;0")
    for frame in ['strike','seven']:
        g.evaluate(f"MISSIONS.gapbarn.frame='{frame}';G.start('gapbarn');0")
        for kmh in [30,60,80,110,140]:
            r=g.evaluate("""(v)=>{const o=[];for(let n=0;n<4;n++){const L=G.row.list[0];G.row.reset();G.row.warnT=0;put([L.x+18+n,L.y+6,L.z+v*2.6],[0,0,-v]);let w=null,t=0,min=99,z0=0;
              G.controls=function(){this.mode='angle';this.stick=0;const q=this.q,go=w!==null&&t-w>.5,up=q.rotate(0,1,0,[])[1];this.rc=go?{r:0,p:-1,y:0,t:Math.max(.35,Math.min(1,.95)),mode:'angle'}:{r:0,p:Math.min(.8,.1+v*.018),y:0,t:Math.min(1,q.hover/Math.max(.35,up)-q.v[1]*.08),mode:'angle'};this.loadLive=false;this.link.v=this.link.c=1};
              for(;t<7&&!G.lost;t+=1/60){if(w===null&&Math.abs(G.q.v[2])<v*.97&&t<9)G.q.v[2]=-v;G.fly(1/60);const z=G.q.p[2]-L.z;if(w===null&&G.row.warnT>0){w=t;z0=z}min=Math.min(min,z);if(w!==null&&G.q.v[2]>1)break}o.push([+z0.toFixed(0),+min.toFixed(1),G.lost?G.lost.why:''])}return o}""",kmh/3.6)
            ok(f'{frame} {kmh} km/h: warned at, closest to the line',all(x[1]>0 and not x[2] for x in r),r)
    b.close()
def race(p):
    b,g=ready(p);play=open('ruins_play.py').read();g.evaluate(play.split('FOLLOW="""')[1].split('"""')[0])
    line=open('ruins_routes.py').read().split("const T=w.ruins['Ruined Town']")[1].split('];')[0]
    g.evaluate("(()=>{const w=G.world;const T=w.ruins['Ruined Town']"+line+"];localStorage.removeItem('frontlinje.course');G.career.r.lap=0;G.start('course','five');0})()")
    # one lap and a bit by the scripted hands of fly1, along the known line. speed: m/s
    g.evaluate("""window.lapAt=(v,o={})=>{const P=COURSE_LINE.map(q=>q.slice()),out=[];if(o.skip!==undefined){const g=G.world.ruinCourse[o.skip],k=P.findIndex(q=>Math.hypot(q[0]-g.x,q[2]-g.z)<.8);P[k]=[P[k][0]-Math.cos(g.yaw)*4,P[k][1],P[k][2]+Math.sin(g.yaw)*4]}
      P.push([P[P.length-1][0],P[P.length-1][1]+45,P[P.length-1][2]],[P[0][0],P[P.length-1][1]+45,P[0][2]],P[0],P[1],P[2]);put([P[0][0]+6,P[0][1],P[0][2]],[0,0,0]);let i=0,s='';window.SAY=out;
      for(let t=0;t<150&&i<P.length&&!G.lost;t+=1/60){const d=P[i].map((c,k)=>c-G.q.p[k]),l=Math.hypot(...d);if(l<.5){i++;continue}const c=G.world.collide;if(o.free)G.world.collide=()=>0;fly1(1/60,d.map(c=>c/l*Math.min(v,2+l*4)),140);G.world.collide=c;if(G.gaps.text!==s)out.push(s=G.gaps.text)}
      return {i,n:P.length,lost:G.lost&&G.lost.why,at:G.q.p.map(v=>+v.toFixed(1)),lap:G.lap.i,laps:G.lap.n,best:G.lap.best,out}};0""")
    r=g.evaluate("lapAt(7)");ok('a whole lap, all twelve gates, clear of the frames',r['laps']==1 and not r['lost'],[r['best'],r['i'],r['n'],r['lost'],r['at']]);print('     ',r['out'])
    s=g.evaluate("JSON.parse(localStorage.getItem('frontlinje.course'))");ok('saved, with twelve splits',s and len(s['sp'])==12 and s['sp']==sorted(s['sp']) and abs(s['t']-r['best'])<1e-6)
    r=g.evaluate("(()=>{G.start('course','five');return lapAt(8.5)})()");ok('faster: ahead at every gate, and a new best',r['laps']==1 and sum('  -' in x for x in r['out'])>8 and any('NEW BEST' in x for x in r['out']),r['out'])
    r=g.evaluate("(()=>{G.start('course','five');return lapAt(7,{skip:2,free:1})})()");ok('a gate missed: does not count, and the later ones do not either',r['laps']==0 and r['lap']==2 and 'MISSED GATE 3, GO BACK' in r['out'],r['out'])
    r=g.evaluate("""(()=>{const g=G.world.ruinCourse[2],f=[-Math.sin(g.yaw),-Math.cos(g.yaw)],i0=G.lap.i;put([g.x+f[0]*5,g.y,g.z+f[1]*5],[0,0,0]);for(let i=0;i<60;i++)fly1(1/60,[-f[0]*9,0,-f[1]*9],60);const a=G.lap.i;for(let i=0;i<60;i++)fly1(1/60,[f[0]*9,0,f[1]*9],60);return [i0,a,G.lap.i,G.gaps.text]})()""")
    ok('back through the wrong way does not count, then the right way does',r[:3]==[2,2,3],r)
    r=g.evaluate("""(()=>{G.ops.launch.t=99;G.lose('crash');const a=[G.lap.i,G.gaps.race.row.passed];G.career.r.lap=20.5;G.toMenu();const c=[...G.world.solids.m.values()].some(a=>a.some(c=>G.world.ruinGates.userData.cols.includes(c)));G.start('course','five');const o=[...a,c,G.world.ruinGates.visible,G.gaps.race.best,G.obj.map(o=>o[1]()).join('|')];G.start('free','five');return [...o,G.world.ruinGates.visible]})()""")
    ok('a crash stops the run, the frames are only there in the race, an old record stands',r[:5]==[-1,0,False,True,20.5] and r[6] is False,r)
    # the clock does not depend on the frame rate
    r=g.evaluate("""(()=>{const o=[];for(const dt of [1/120,1/30]){G.start('course','five');const g=G.world.ruinCourse[0],f=[-Math.sin(g.yaw),-Math.cos(g.yaw)];put([g.x-f[0]*10,g.y,g.z-f[1]*10],[f[0]*20,0,f[1]*20]);const t0=G.t;for(let t=0;t<.7;t+=dt)fly1(dt,[f[0]*20,0,f[1]*20],60);o.push(+(G.lap.t-t0).toFixed(3))}return o})()""")
    ok('the clock starts at the same moment at 120 and 30 pictures a second',abs(r[0]-r[1])<.012,r)
    b.close()
VIEW="""window.eye=(p,to,roll=0)=>{const d=to.map((c,i)=>c-p[i]),yaw=Math.atan2(-d[0],-d[2]),pt=Math.atan2(d[1],Math.hypot(d[0],d[2]))-G.tilt()/57.3,q=G.q;put(p,[0,0,-8],yaw);const a=Math.cos(yaw/2),b=Math.sin(yaw/2),c=Math.cos(pt/2),e=Math.sin(pt/2);q.q=[a*c,a*e,b*c,-b*e];const o=Math.sqrt(q.f.mass*9.81/4/q.f.kT);q.om=[o,o,o,o];G.mode='acro';G.ops.launch.hold='';G.camera(.001);G.world.update(.02,G.cam.position);G.osd.k=0;G.link.v=G.link.c=1;for(let i=0;i<3;i++)G.fx.update(.05,G.cam.position)};
window.shotAt=()=>{G.osd.k=0;G.draw(.4);G.osd.k=0;G.draw(.4);ui.tick(.3)};0"""
def pics(p):
    b,g=ready(p,1280,745);g.evaluate(VIEW);n=[]
    def pic(name,js):
        g.evaluate(js+";shotAt();0");g.screenshot(path=OUT+name+'.png');n.append(name)
    B="const L=G.row.list[0],m=[L.x,L.y,L.z];"
    g.evaluate("G.start('gaphigh');0")
    for d in [90,30]:pic(f'sky_{d}',f"{{{B}eye([L.x+4,G.world.height(L.x+4,L.z+{d})+1.2,L.z+{d}],[L.x+1,L.y+1,L.z])}}")
    # between two trunks in the forest
    g.evaluate("""G.start('free');{const T=[],W=G.world,seen=new Set();for(const a of W.trunks.m.values())for(const t of a)if(!seen.has(t)&&t.r>.12&&Math.hypot(t.x-585,t.z-300)<130){seen.add(t);T.push(t)}
      let b=null;for(const s of T)for(const t of T){const d=Math.hypot(s.x-t.x,s.z-t.z);if(s.x>=t.x||d<2.6||d>4.2||Math.abs(s.z-t.z)>1.2)continue;const x=(s.x+t.x)/2,z=(s.z+t.z)/2;let n=0;for(const o of T)if(Math.abs(o.x-x)<1.6&&o.z>z&&o.z<z+40)n++;if(!b||n<b.n)b={n,x,z,d,yaw:Math.atan2(-(t.z-s.z),t.x-s.x)}}
      G.row=G.gaps.add([{id:'t',x:b.x,y:G.world.height(b.x,b.z)+1.9,z:b.z,yaw:b.yaw,w:b.d-.4,h:3.2}],{deny:false})};0""")
    for d in [60,9]:pic(f'forest_{d}',f"{{{B}const y=G.world.height(L.x,L.z+{d})+2.2;eye([L.x-.6,y,L.z+{d}],[L.x,L.y+.3,L.z])}}")
    # in the dark: the stage door of the theater and the window at the end of the hospital corridor
    g.evaluate("G.start('course','five');G.row=G.gaps.race.row;0")
    pic('dark_9',"{const L=G.row.list[5],w=G.world.ruins.Hospital.w(13,7.8,0);eye(w,[L.x,L.y,L.z]);G.row.list.forEach((g,i)=>g.ok=i<5)}")
    pic('dark_shop',"{const w=G.world.ruins.Shops.w(3.2,1.7,4.4),L=G.row.list[3];eye(w,[L.x,L.y,L.z]);G.row.list.forEach((g,i)=>g.ok=i<3)}")
    g.evaluate("G.set.weather='fog';G.world.weather('fog');G.start('gapbarn');0")
    for d in [110,30]:pic(f'fog_{d}',f"{{{B}eye([L.x+6,L.y+2,L.z+{d}],[L.x+1,L.y+1,L.z])}}")
    # out of the picture, through, and two in a row
    g.evaluate("G.set.weather='summer';G.world.weather('summer');G.start('gapbarn');0")
    pic('arrow',"{const L=G.row.list[0];eye([L.x+6,L.y+4,L.z+50],[L.x+90,L.y+2,L.z+20])}")
    pic('through',"{const L=G.row.list[0];eye([L.x,L.y,L.z+1],[L.x,L.y,L.z-30]);for(let i=0;i<9;i++)fly1(1/60,[0,0,-9],30);G.camera(.001)}")
    g.evaluate("G.start('gaprow');0");pic('row',f"{{{B}eye([L.x-3,L.y+3,L.z+26],[L.x+1,L.y,L.z])}}")
    b.close();os.system(f"cd {OUT} && {sys.executable} /tmp/claude-0/s/334744646381/scratchpad/gap/sheet.py pics.png 3 "+' '.join(x+'.png' for x in n)) if os.path.exists('/tmp/claude-0/s/334744646381/scratchpad/gap/sheet.py') else None
def down(p):
    # one series: past the door on the right side at 80 km/h, from the warning until the picture is gone
    b,g=ready(p,960,600);g.evaluate(VIEW);g.evaluate("G.start('gapbarn');{const L=G.row.list[0];eye([L.x+17,L.y+3,L.z+44],[L.x+15,L.y+2,L.z]);G.q.v=[0,0,-22]};window.T=0;0");k=0;f=[]
    for i in range(60):
        r=g.evaluate("""(()=>{let ev='';for(let i=0;i<4;i++){const q=G.q.q.slice(),w=G.row.warnT>0,d=!!G.row.doom,h=G.threats.hits,L=!!G.lost;fly1(1/60,[0,0,-22],30);if(!G.threats.hits)G.q.q=q,G.q.w=[0,0,0];T+=1/60;G.fx.update(1/60,G.cam.position);if(!w&&G.row.warnT>0)ev='warned';if(!d&&G.row.doom)ev='the line';if(G.threats.hits>h)ev='hit';if(!L&&G.lost){ev='down';break}}return [ev,+T.toFixed(2),!!G.lost]})()""")
        if r[0] or (i%5==0 and i>12) or r[2]:
            g.evaluate("G.osd.k=0;G.draw(.001);ui.tick(.3);0");nm=f'down_{len(f):02}';g.screenshot(path=OUT+nm+'.png');f.append(nm);print(nm,r)
        if r[2]:
            k+=1
            if k>2:break
    b.close();os.system(f"cd {OUT} && {sys.executable} /tmp/claude-0/s/334744646381/scratchpad/gap/sheet.py down.png 3 "+' '.join(x+'.png' for x in f)) if os.path.exists('/tmp/claude-0/s/334744646381/scratchpad/gap/sheet.py') else None
if __name__=='__main__':
    with sync_playwright() as p:
        for a in A:globals()[a](p)
    print('feil:',bad);sys.exit(bad>0)
