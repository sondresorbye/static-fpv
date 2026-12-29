# How hard is a story, part by part? The scripted pilots of camp.py, each part N times from its checkpoint, to the next part or to MISSION FAILED.
# SK.ph gives each of the N flights its own aim and timing.
# python3 rate.py bro|blokk|kroner|tur|daggry [A] [B] [n=12] [part ...]    DANGER=1. DRAG=1: the plain air resistance, to compare
import simlib;simlib.nodraw()
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
from collections import Counter
a=sys.argv[1:];m=a[0];N=int(([x[2:] for x in a if x[:2]=='n=']or['12'])[0]);sk=[x for x in a[1:] if x in('A','B','good','straight')]or['B'];pt=[x for x in a[1:] if x not in sk and x[:2]!='n=']
RUN="""([m,bt,i])=>{G.story&&G.toMenu();G.camp.from={id:m,beat:bt,m:{...(MISSIONS[m].start0||{}),lost:{},hurt:{},own:0,tank:0}};window.sd=i;window.fails=[];const D=[];
 G.camp.mem.d.at={id:m,beat:bt,m:{}};const s=G.camp;
 if(first&&bt!==first){G.camp.from=null;G.start(m);let n=0;while(G.story.beat.id!==bt&&n++<12)G.camp.skip();for(let k=0;k<90&&G.story.again;k++)step()}else{G.camp.from=null;G.start(m)}
 const S=G.story,n0=S.i;window.pk=window.rk=window.tm=window.tk=window.lk=null;S.tries=0;let k=0,dead=0,c=0;for(;k<60*200&&G.state==='fly';k++){go1();if(G.lost&&!dead&&G.lost.why!=='fail'){c++;D.push(G.lost.why)}dead=!!G.lost;if(S.failed)return {ok:0,t:k/60,c,D,why:S.lostIt||S.failing||S.failed.o.id};if(S.i>n0||S.over)return {ok:1,t:k/60,c,D}}return {ok:0,t:k/60,c,D,why:'time'}}"""
def opened(p):
    b,g=boot(p,480,270);g.evaluate(f"G.set.danger={os.environ.get('DANGER','1')};window.first='';0")
    if os.environ.get('DRAG'): g.evaluate("(()=>{const s=G.spawn;G.spawn=function(...a){G.q.drag=%s;return s.apply(this,a)}})();0"%os.environ['DRAG'])
    return b,g
if __name__=='__main__':
    b,g=opened(simlib.Sim());ps=pt or g.evaluate(f"(()=>{{G.start('{m}');const r=G.story.def.beats.filter(b=>b.cp&&!b.still).map(b=>b.id);G.toMenu();return r}})()");f=g.evaluate(f"(()=>{{G.start('{m}');const r=G.story.def.beats[0].id;G.toMenu();return r}})()");g.close()
    for k in sk:
        def work(g,j): g.evaluate(f"{skill(m,k)};window.first='{f}';simSeed({j[1]*7+1});if({j[1]})SK.ph={j[1]*6.2832/N:.3f};0");return j[0],g.evaluate(RUN,[m,j[0],j[1]])
        R=list(simlib.pool(opened,work,[(x,i) for x in ps for i in range(N)]))
        for x in ps:
            r=[q for y,q in R if y==x];o=[q for q in r if q['ok']];W=Counter(d for q in r for d in q['D'])
            print('%-3s %-8s passed %3d %%  time %5.1f s  drones %.1f '%(k,x,100*len(o)/len(r),sum(q['t'] for q in o)/max(1,len(o)),sum(q['c'] for q in r)/len(r)),dict(Counter(q['why'] for q in r if not q['ok'])),dict(W),flush=True)
