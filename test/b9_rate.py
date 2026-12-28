# How hard is Block 9? python3 b9_rate.py [A] [B] [good] [n=20] [part ...]
# Pilot A has good hands and does not know what is coming, B knows it. Parts: each one N times from its checkpoint, to the end of it or
# to MISSION FAILED. straight: at full speed straight at the nearest one. whole: the mission from its start, over at the first failure. DANGER is the level: 0.5 Low, 1 Normal, 2 High (0 is Never hits).
import simlib;simlib.nodraw()
exec(open('b9.py').read())
a=sys.argv[1:];N=int(([x[2:] for x in a if x[:2]=='n=']or['20'])[0]);sk=[x for x in a if skill('blokk',x)]or['A','B'];P7=['fourth','stairs','third','gun','wall','open','cross'];pt=[x for x in a if x in P7+['whole']]or P7
RUN="""(bt)=>{const whole=bt==='whole';if(!whole)G.camp.from={id:'blokk',beat:bt,m:{lost:{},hurt:{},own:0,tank:0}};G.camp.mem.d.at=null;G.start('blokk');const S=G.story,n0=S.def.beats.findIndex(b=>b.id===(whole?'cross':bt));window.pk=window.rk=window.tm=window.tk=null;
 let s=0,i=0,dead=0,mh=9;const D={};for(;i<60*(whole?900:150)&&G.state==='fly';i++){go1();if(S.ph&&(S.contact||S.toll))mh=Math.min(mh,S.hold+1-S.backs);if(G.lost&&!dead){s++;D[G.lost.why]=(D[G.lost.why]||0)+1}dead=!!G.lost;if(S.failing||S.again)break;if(S.i>n0)return {ok:1,t:i/60,s,D,mh,own:S.m.own,lost:Object.keys(S.m.lost).length}}
 return {ok:0,t:i/60,s,D,mh,why:S.failing||(S.again?'?':'time'),ph:S.ph,own:S.m.own,lost:Object.keys(S.m.lost).length}}"""
from collections import Counter
D=os.environ.get('DANGER','1')
def open_(p):
    b,g=boot(p,480,270)
    # RATE=door:1.2,gun:0.8 tries other numbers than those in the mission
    if os.environ.get('RATE'): g.evaluate("(l)=>{G.start('blokk');for(const x of l.split(',')){const [k,v]=x.split(':');G.story.def.rate[k]*=v}}",os.environ['RATE'])
    # FIRE=door.aim:1.2,open.rest:2 the same for how they take turns at the drone
    if os.environ.get('FIRE'): g.evaluate("(l)=>{G.start('blokk');for(const x of l.split(',')){const [k,v]=x.split(':'),[a,b]=k.split('.');G.story.def.fire[a][b]=+v}}",os.environ['FIRE'])
    return b,g
def work(g,j):
    (k,x),i=j;g.evaluate(f"{skill('blokk',k)};G.set.danger={D};0");return g.evaluate(f"({RUN})('{x}')")
if __name__=='__main__':
    with sync_playwright() as p:
        for (k,x),r in simlib.rounds(open_,work,[(k,x) for k in sk for x in pt],N,p):
            o=[q for q in r if q['ok']];m=lambda f,l:sum(q[f] or 0 for q in l)/max(1,len(l));W=Counter()
            for q in r: W.update(q['D'])
            print('%-4s %-7s passed %3d %%  time %5.1f s  drones %.1f  own %.2f  lost %.2f  worst %s '%(k,x,100*len(o)/N,m('t',o or r),m('s',r),m('own',r),m('lost',r),' '.join('%.1f'%q['mh'] for q in sorted(r,key=lambda q:q['mh'])[::max(1,N//5)])),dict(Counter((q['ph']+' ' if x=='whole' else '')+q['why'] for q in r if not q['ok'])),dict(W),flush=True)
