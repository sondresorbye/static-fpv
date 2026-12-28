# Under the Canopy, the rules of it. python3 canopy.py [high|bike|start]
#   high   over the crowns: seen, warned, shot down, from everywhere along the ways. Under them: nobody fires, brook and slopes included.
#   bike   the largest jump in heading, roll and steering from one step to the next, for all three riders, at 60 and 20 steps a second.
#   start  a new drone never starts closer to what it is after than the first one of the part did, and the gaps start again from none.
import os,sys,json
os.chdir(os.path.dirname(os.path.abspath(__file__)))
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
ok=lambda n,c,x='':print(('OK   ' if c else 'FAIL ')+n,x,flush=True)
FROM=lambda b:"G.camp.from={id:'kroner',beat:'%s',m:{stop:%d,wreck:null,told:0}};G.start('kroner');lastS=G.story;0;"%(b,{'road':0,'still':1,'hunter':2,'bridge':2}[b])
# Nothing is looked at here, so the page's own frames are stopped: on a busy machine the software renderer takes minutes for them
QUIET='window.requestAnimationFrame=()=>0;0'
HIGH=r"""window.fly1=(line,i,agl,sec)=>{ // from point i of a way, along it, at a height
 const S=G.story,q=G.q,W=G.world,a=line[i],b=line[Math.min(line.length-1,i+4)],T=G.threats;stand([a[0],agl,a[1]],b);T.fresh();T.live.length=0;S.watch.quiet();S.watch.t=0;G.ops.launch.guard=0;
 const r={over:null,fire:null,lost:null,why:'',by:'',sub:'',n:0,far:0,agl:0};
 for(let n=0;n<sec*60;n++){const t=n/60;const j=Math.min(line.length-1,i+4+Math.floor(t*14/3));bot([line[j][0],0,line[j][1]],{hold:999,agl,dive:.01,v:14});step();
  if(!q.dead)r.agl=Math.max(r.agl,S.watch.agl);
  if(S.watch.over&&r.over===null){r.over=t;r.far=S.watch.see[0].far|0}if(S.watch.down&&r.fire===null)r.fire=t;r.n=Math.max(r.n,T.live.filter(b=>b.s&&b.s.who&&b.s.who.gap===S.watch).length);
  if(G.lost){step();const L=G.lost,V=G.ops.tv.V;r.lost=t;r.why=L.why;r.high=L.high;r.by=L.by;r.sub=V?V.title+', '+V.sub:'';break}}
 return r};0"""
BIKE=r"""window.ride=(n,dt,mode)=>{ // the whole way with a drone on his tail, that he keeps getting away from
 const S=G.story,q=G.q;let r=null;const W=(a)=>Math.atan2(Math.sin(a),Math.cos(a)),m={yaw:[0],roll:[0],fork:[0],side:[0],step:[0]},c={swerves:0,brakes:0,looks:0,sides:0};let o=null,lk=0,t=0,ls=0,e=new Map();const Q=new (G.cam.quaternion.constructor)(),up=G.cam.position.clone();
 const put=(k,v,x)=>{if(Math.abs(v)>m[k][0])m[k]=[Math.abs(v),x]};
 G.lose=()=>{G.lost={}};if(mode==='walk')S.span.up=false;
 for(let i=0;i<150/dt;i++){r=S.r&&S.r.n===n?S.r:n===1?S.first:r;q.dead=false;G.lost=null;q.armed=true;G.ops.launch.hold=0;G.left=3;
  if(r){if(r.sit&&t>2){r.sit=false;r.v.off=false;r.sp=2;r.cool=1}const b=9+4*Math.sin(t*1.3),a=r.on(Math.max(0,r.at-b));q.p=[a[0],G.world.height(a[0],a[1])+1.6,a[1]];q.v=[Math.sin(a[2])*(r.sp+4),0,Math.cos(a[2])*(r.sp+4)];q.w=[0,0,0]}
  G.fly(dt);t+=dt;if(!r)continue;const v=r.v;
  if(S.failed||!r.down&&S.beat.id!==({1:'road',2:'still',3:'bridge'})[n]||r.left<=0)break;
  if(r.down){if(!mode)break}
  // read from what is drawn: heading, roll about the bike's own length, front wheel
  const d=v.o.quaternion,f=up.set(0,0,1).applyQuaternion(d),yaw=Math.atan2(f.x,f.z),l=up.set(1,0,0).applyQuaternion(d),roll=Math.asin(Math.max(-1,Math.min(1,l.y))),fork=r.fork||0,at=r.at.toFixed(0)+(r.down?' down':r.brake>0?' brakes':r.look>0?' looks':'')+' v '+r.sp.toFixed(1);
  if(o){put('yaw',W(yaw-o[0])/dt,at);put('roll',(roll-o[1])/dt,at);put('fork',(fork-o[2])/dt,at);put('step',Math.hypot(v.o.position.x-o[3],v.o.position.z-o[4])/dt,at)}
  put('side',r.side||0,at);if(Math.abs(r.side||0)>.8&&Math.sign(r.side)!==ls){c.sides++;ls=Math.sign(r.side)}if(r.look>0&&!lk)c.looks++;lk=r.look>0;
  o=[yaw,roll,fork,v.o.position.x,v.o.position.z];
  if(mode==='shot'&&t>9&&!r.down)v.damage(99,[v.x,v.y,v.z]);if(r.down&&r.cr.still)break}
 delete G.lose;c.swerves=S.log.filter(x=>x[2]==='swerves').length;c.brakes=S.log.filter(x=>x[2]==='brakes').length;
 return {end:r?Math.round(r.at)+' of '+Math.round(r.len):'',t:+t.toFixed(0),c,m:Object.fromEntries(Object.entries(m).map(([k,v])=>[k,[+v[0].toFixed(2),v[1]]]))}};0"""
# Loses drone after drone at different moments and looks at where the next one starts: [distance to the target, open way ahead]
START=r"""window.starts=(beat)=>{const S=G.story,out=[];const q=G.q;let last=null,sp=-1;const seen=[];
 G.bus.on('spawn',()=>sp=G.sent);
 const T=()=>{const r=S.r||S.first;return beat==='hunter'?G.world.ways&&S.def.gaps[0]:r.v};
 for(let i=0;i<60*70&&G.state==='fly'&&!S.failed;i++){G.left=5;G.ops.launch.hold=0;
  if(!q.dead&&G.flown>0&&sp===G.sent){sp=-1;const l=G.ops.launch.from,t=T(),r=S.r;seen.push({t:+S.t.toFixed(0),d:+Math.hypot(l.x-t.x,l.z-t.z).toFixed(0),at:r?+(r.at).toFixed(0):0,sit:r?!!r.sit:false,free:free(l),n:S.shook,row:S.row?S.row.passed:0,h:G.threats.air.h?1:0})}
  if(!q.dead&&G.flown>0){q.p=[...(window.hang||(hang=[]),[G.ops.launch.from.x,G.ops.launch.from.y+.5,G.ops.launch.from.z])];q.v=[0,0,0];q.w=[0,0,0]}
  if(!q.dead&&G.flown>3.4){if(beat==='hunter'&&S.row&&seen.length%3){const n=seen.length%3;for(let k=0;k<n;k++){S.row.through(S.row.list[k],0);for(let j=0;j<20;j++)G.fly(1/60)}seen.push('through '+S.shook)}
   G.lose('crash')}
  G.fly(1/60)}
 return seen};
window.free=(l)=>{let n=0;for(let s=0;s<40;s+=.5){const p=[l.x-Math.sin(l.yaw)*s,0,l.z-Math.cos(l.yaw)*s];p[1]=G.world.height(p[0],p[2])+(l.y-G.world.height(l.x,l.z));if(G.world.collide(p,[0,0,0],.25))return s}return 40};0"""
if __name__=='__main__':
    a=sys.argv[1:] or ['high','bike','start']
    with sync_playwright() as p:
        b,g=boot(p,320,200);g.evaluate(QUIET)
        if 'high' in a:
            g.evaluate(HIGH)
            for dg in (.5,1,2):
                R=[]
                for w in ('road','path','ride'):
                    n=g.evaluate(f"G.world.ways.{w}.line.length")
                    for i in range(6,n-25,17):
                        g.evaluate(FROM('road')+f"G.set.danger={dg};till(S=>S.t>1.5,5);0")
                        R.append((w,i,g.evaluate(f"fly1(G.world.ways.{w}.line,{i},16,9)")))
                if not any(r[2]['high'] for r in R): print(R[:8])
                L=[r for r in R if r[2]['lost'] is not None and r[2]['high']];T=sorted(r[2]['lost']-(r[2]['over'] or 0) for r in L);W=sorted((r[2]['fire'] or 9)-(r[2]['over'] or 0) for r in L)
                ok(f'danger {dg}: 16 m up is shot down',len(L)>=len(R)*.95,f"{len(L)} of {len(R)}, warning {W[0]:.1f} to {W[-1]:.1f} s, down {T[0]:.1f} / {T[len(T)//2]:.1f} / {T[-1]:.1f} s after they saw it, nearest gun {min(r[2]['far'] for r in L)} to {max(r[2]['far'] for r in L)} m")
                for r in R:
                    if r not in L: print('    ',r)
                if L: print('     card:',L[0][2]['sub'],'| by',L[0][2]['by'])
            for h in (2.5,6,9):
                R=[]
                for w in ('road','path','ride'):
                    n=g.evaluate(f"G.world.ways.{w}.line.length")
                    for i in range(4,n-12,11):
                        g.evaluate(FROM('road')+"G.set.danger=2;till(S=>S.t>1.5,5);0");R.append((w,i,g.evaluate(f"fly1(G.world.ways.{w}.line,{i},{h},4)")))
                ok(f'{h} m up: nobody in the glades fires',all(r[2]['n']==0 and r[2]['over'] is None for r in R if r[2]['agl']<12),f"{len(R)} stretches, highest over the ground {max(r[2]['agl'] for r in R):.1f} m");print('     lost:',[r[2]['why'] for r in R if r[2]['why']])
        if 'bike' in a:
            for n,bt in ((1,'road'),(2,'still'),(3,'bridge')):
                for dt in (60,20):
                    for mode in (os.environ.get('MODE','|shot').split('|'))+(['walk'] if n==3 else []):
                        g.evaluate(BIKE);g.evaluate(FROM(bt));r=g.evaluate(f"ride({n},1/{dt},'{mode}')");m=r['m'];lim=9 if mode=='shot' else 5.2
                        ok(f"rider {n}, {dt} steps/s {mode}",m['yaw'][0]<(6 if mode=='shot' else 3) and m['roll'][0]<lim and m['fork'][0]<4,f"largest per step: heading {m['yaw'][0]/dt*57.3:.1f}, roll {m['roll'][0]/dt*57.3:.1f}, front wheel {m['fork'][0]/dt*57.3:.1f} deg | {r}")
        if 'start' in a:
            for bt in ('road','still','hunter','bridge'):
                g.evaluate(START);g.evaluate(FROM(bt));r=g.evaluate(f"starts('{bt}')");l=[x for x in r if type(x) is dict];first=l[0]['d']
                near=[x for x in l if not (x['sit'] and bt=='bridge') and x['d']<first-6]
                ok('starts '+bt,len(l)>2 and not near and all(x['row']==0 and (bt!='hunter' or not x['n']) for x in l) and all(x['free']>14 for x in l),f"first {first} m, then {[x['d'] for x in l[1:]]} | {r}")
        b.close()
