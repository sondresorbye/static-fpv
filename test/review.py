# A player's timeline of the campaign parts, and the dull tricks tried on each. Made for docs/review.md.
# python3 review.py parts [tur,kroner,blokk,bro] [B,A,straight,high,level,hover,none] n=6     every part from its checkpoint
# python3 review.py whole [missions] [B,A] n=3      the mission from its start, on again from the checkpoint after a failure
# DANGER is enemy accuracy, 1 is Normal. Seconds are shares of the median flight:
#   tense   a round within 4 m, a hit, a missile or a hunter in the last 2.5 s
#   close   not tense, but less than 60 m from what the marker points at (the run in, the chase)
#   plain   flying with neither: transport or waiting        gone  no drone in the air        film  the picture belongs to the game
import simlib;simlib.nodraw()
import sys,os,json,statistics as st
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
JS=r"""
window.TRICK={high:{h:45,v:20},level:{h:12,v:18},hover:{h:12,v:18,hold:55},low:{h:2.6,v:18}};
window.R0={};
window.mark0=()=>{const S=G.story,l=(G.m.targets?G.m.targets(G):[]).filter(t=>t&&!t.own),t=l.find(t=>t.main)||l[0];return t||null};
window.trick=(k)=>{const S=G.story,q=G.q;
 if(S.failed||G.lost||q.dead||S.view||G.ops.launch.hold){P.axes=[0,0,.1,0,0,0,0,0];return}
 if(R0.sent!==G.sent){R0.sent=G.sent;window.vi=0;R0.S={style:{...TRICK[k]},t:0}}
 const t=mark0();if(!t){return hand({style:{h:TRICK[k].h,v:9,hold:900},t:0,held:[q.p[0],q.p[2]]},[q.p[0],q.p[1],q.p[2]-50])}
 const u=t.u,d=u?Math.hypot(u.x-q.p[0],u.z-q.p[2])/20:0,v=u?(u.driver?u.driver.sp:u.v||0):0;
 // the marker floats over a vehicle, but stands on the thing itself where it has no unit
 R0.S.t+=1/60;hand(R0.S,u&&u.d?[u.x+Math.sin(u.yaw)*v*d,u.y+u.d.size[1]*.5,u.z+Math.cos(u.yaw)*v*d]:u?[u.x,u.y+.8,u.z]:[t.x,t.y-1,t.z])};
(()=>{const T=G.threats,n=T.near;T.near=function(b,x,y,z,d){if(d<4)R0.hot=G.story?G.story.t:0;return n.call(T,b,x,y,z,d)};
 G.bus.on('hurt',()=>{R0.hot=G.story?G.story.t:0;R0.hurt=(R0.hurt||0)+1});G.bus.on('kill',(e)=>{R0.kill=(R0.kill||0)+1})})();
window.bad=(S)=>S.failed||S.failing||S.lostIt||S.again;
window.why0=(S)=>{const l=S.log.filter(l=>/^fail/.test(l[2])).pop();return l?l[2].slice(5):Object.keys(S.fails)[0]||'?'};
window.kind=(S)=>{const A=G.threats.air;if(S.view||S.failed)return 'film';if(G.lost||G.q.dead)return 'gone';if(S.t-(R0.hot??-9)<2.5||(A&&(A.h||A.m)))return 'tense';
 const t=mark0();return t&&Math.hypot(t.x-G.q.p[0],t.z-G.q.p[2])<60?'close':'plain'};
window.clock0=(who,max,end)=>{const S=G.story,c={tense:0,close:0,plain:0,gone:0,film:0},per={};let i=0,run=0,long=0,at=0,fails=[],was=false,hi=0,dist=0;const sent0=G.sent;R0={hurt:0,kill:0,hot:-9};
 for(;i<max*60&&G.state==='fly';i++){if(TRICK[who]){if(!S.view)trick(who);step()}else go1();
  const k=kind(S);c[k]++;const b=S.beat.id;per[b]=per[b]||{tense:0,close:0,plain:0,gone:0,film:0};per[b][k]++;
  if(k==='plain'){run++;if(run>long){long=run;at=S.t}}else run=0;if(!G.q.dead)dist+=G.q.speed/60;
  const f=!!bad(S);if(f&&!was)fails.push(b+':'+why0(S));if(f&&!end&&S.failed&&auto)S.failed.go=true;was=f;if(f&&end)break;if(end&&end(S))break;if(S.over)break}
 return {ok:!was&&(S.over||!!(end&&end(S))||G.state!=='fly'),t:i/60,c:Object.fromEntries(Object.entries(c).map(([k,v])=>[k,v/60])),per,long:long/60,at,why:was?why0(S):(i>=max*60?'time':''),beat:S.beat.id,sent:G.sent-sent0+1,hurt:R0.hurt,kill:R0.kill,fails,m:dist,said:S.log.filter(l=>l[2].length>20).length}};
window.part0=(m,b,who,seed)=>{simSeed(seed);window.sd=seed;window.auto=0;G.camp.mem.d.at=null;const D=MISSIONS[m],M={line:1,lost:{},hurt:{},own:0,tank:0,krater:1,krok:0,harm:1,barn:1,fled:0,stop:0,wreck:null,told:0,n:10,over:0};
 G.start(m);const def=G.story.def,B=def.beats,i0=B.findIndex(x=>x.id===b);if(m!=='tur'&&i0&&def.skip)def.skip({m:M},b);G.camp.from={id:m,beat:b,m:M};G.start(m);window.lastS=G.story;
 for(const k of ['wk','ws','tq','tm','gx','pk','pn','rk','rt','rr0','lk','ra','sw','sk1'])window[k]=null;window.pi&&(pi.beat=pi.sent=null);
 let n=i0+1;while(n<B.length&&!B[n].cp)n++;return clock0(who,200,(S)=>S.i>=n)};
window.whole0=(m,who,seed)=>{simSeed(seed);window.sd=seed;window.auto=1;G.camp.mem.d.at=null;G.camp.from=null;G.start(m);window.lastS=G.story;return clock0(who,900)};0
"""
PARTS={'tur':['jordet','veien','hill','kvern'],'kroner':['road','still','hunter','bridge'],'blokk':['fourth','stairs','third','gun','open','cross'],'bro':['first','banks','marks','ring']}
def open_(p):
    b,g=boot(p,480,270);g.evaluate(JS);g.evaluate("G.set.danger=%s;0"%os.environ.get('DANGER','1'));return b,g
def prep(g,m,who):
    k='straight' if who=='straight' and m in('blokk','bro') else 'poor' if who=='straight' else who if who in('A','B','none') else 'B'
    if m=='tur': k={'A':'mid','B':'good'}.get(k,k) # the names of those who know Last Light
    g.evaluate(f"{skill(m,k)};G.set.danger={os.environ.get('DANGER','1')};0")
KEYS=['tense','close','plain','gone','film']
md=lambda l:st.median(l) if l else 0
if __name__=='__main__':
    a=sys.argv[1:];N=int(([x[2:] for x in a if x[:2]=='n=']or['6'])[0]);M=[m for x in a for m in x.split(',') if m in PARTS] or list(PARTS)
    W=[w for x in a[1:] for w in x.split(',') if w in('A','B','straight','high','level','hover','low','none')] or ['B','A']
    def work(g,j):
        m,b,w,i=j;prep(g,m,w);return g.evaluate("([m,b,w,i])=>b?part0(m,b,w,i):whole0(m,w,i)",[m,b,w,i])
    todo=[(m,b,w,i+1) for m in M for b in (PARTS[m] if a[0]=='parts' else [None]) for w in W for i in range(N)]
    out=simlib.pool(open_,work,todo)
    for k in dict.fromkeys(t[:3] for t in todo):
        r=[o for t,o in zip(todo,out) if t[:3]==k];ok=[o for o in r if o['ok']];why={}
        for o in r:
            for f in (o['fails'] if k[1] is None else [o['why']] if not o['ok'] else []): why[f]=why.get(f,0)+1
        print(f"{k[0]:6s} {k[1] or 'WHOLE':7s} {k[2]:8s} ok {len(ok)}/{len(r)}  {md([o['t'] for o in ok or r]):5.0f} s  "+' '.join(f"{q} {md([o['c'][q] for o in ok or r]):.0f}" for q in KEYS)+f"  longest plain {md([o['long'] for o in ok or r]):.0f}  drones {md([o['sent'] for o in r]):.0f}  hits {md([o['hurt'] for o in r]):.0f}  lost {why}",flush=True)
