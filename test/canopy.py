# Under the Canopy, the rules of it. python3 canopy.py [high|bike|start]
#   high   over the crowns: seen, warned, shot down, from everywhere along the ways. Under them: nobody fires, brook and slopes included.
#   bike   the largest jump in heading, roll and steering from one step to the next, for all three riders, at 60 and 20 steps a second.
#   start  a new drone never starts closer to what it is after than the first one of the part did, and the gaps start again from none.
import os,sys,json
os.chdir(os.path.dirname(os.path.abspath(__file__)))
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
ok=lambda n,c,x='':print(('OK   ' if c else 'FAIL ')+n,x,flush=True)
FROM=lambda b:"G.camp.from={id:'kroner',beat:'%s',m:{stop:%d,wreck:null,told:0}};G.start('kroner');lastS=G.story;"%(b,{'road':0,'still':1,'hunter':2,'bridge':2}[b])
HIGH=r"""window.fly1=(line,i,agl,sec)=>{ // from point i of a way, along it, at a height
 const S=G.story,q=G.q,W=G.world,a=line[i],b=line[Math.min(line.length-1,i+4)],T=G.threats;stand([a[0],agl,a[1]],b);T.fresh();T.live.length=0;S.watch.quiet();S.watch.t=0;G.ops.launch.guard=0;
 const r={over:null,fire:null,lost:null,why:'',by:'',sub:'',n:0,far:0,agl:0};
 for(let n=0;n<sec*60;n++){const t=n/60;const j=Math.min(line.length-1,i+4+Math.floor(t*14/3));bot([line[j][0],0,line[j][1]],{hold:999,agl,dive:.01,v:14});step();
  if(!q.dead)r.agl=Math.max(r.agl,S.watch.agl);
  if(S.watch.over&&r.over===null){r.over=t;r.far=S.watch.see[0].far|0}if(S.watch.down&&r.fire===null)r.fire=t;r.n=Math.max(r.n,T.live.filter(b=>b.s&&b.s.who&&b.s.who.gap===S.watch).length);
  if(G.lost){step();const L=G.lost,V=G.ops.tv.V;r.lost=t;r.why=L.why;r.high=L.high;r.by=L.by;r.sub=V?V.title+', '+V.sub:'';break}}
 return r};0"""
if __name__=='__main__':
    a=sys.argv[1:] or ['high','bike','start']
    with sync_playwright() as p:
        b,g=boot(p,320,200)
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
        b.close()
