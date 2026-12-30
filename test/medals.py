# What the limits of the medals (LIMITS in src/medals.js) are taken from: the scripted pilot who knows the mission, from start to end, failures
# included, counted by the game itself.   python3 medals.py [n=10] [mission ...]
import simlib;simlib.nodraw()
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
from statistics import median
a=sys.argv[1:];N=int(([x[2:] for x in a if x[:2]=='n=']or['10'])[0]);MS=[x for x in a if x[:2]!='n=']or['tur','daggry','kroner','blokk','bro'] # the others: medalfront.mjs, medaltally.py
def work(g,j):
    m,i=j;g.evaluate(f"simSeed({i*7+1});G.medals.done=null;0");
    start(g,m,'B')
    g.evaluate(f"SK.ph={i*6.2832/N:.3f};window.FAILS=0;till(()=>{{const F=G.story&&G.story.failed;if(F&&!F.met){{F.met=1;if(++FAILS>12)return true}}if(F&&F.open)F.go=true;return false}},1500);0")
    return g.evaluate("({d:G.medals.done&&{...G.medals.done,ok:1},state:G.state,part:G.story&&G.story.beat.id,fails:FAILS,r:G.career.r.best,line:(document.querySelector('#d-medal')||{}).textContent})")
if __name__=='__main__':
    R=list(simlib.pool(lambda p:boot(p,480,270),work,[(m,i) for m in MS for i in range(N)]))
    for k,m in enumerate(MS):
        r=R[k*N:k*N+N];d=[x['d'] for x in r if x['d']];t=sorted(x['t'] for x in d);l=sorted(x['lost'] for x in d)
        print(m,'time and lost:',sorted((round(x['t']),x['lost']) for x in d));print('%-8s won %d of %d  time median %s best %s   lost median %s least %s   failures %s   silver or better %d, gold %d'%(m,len(d),N,t and round(median(t)),t and round(t[0]),l and median(l),l and l[0],sorted(x['fails'] for x in r),sum(x['medal']>1 for x in d),sum(x['medal']>2 for x in d)),'' if d else Counter(x['part'] for x in r) if 0 else [x['part'] for x in r if not x['d']],flush=True)
