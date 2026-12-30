# How the scripted pilots fly a whole mission, measured with meter.js as a recording of a person is. For analyse.mjs
# After a failure they go on from the checkpoint, 7 times at most.
# python3 meter.py MISSION OUT.json [A B ...] [n=4] [limits=FILE]     the pilots of camp.py. n flights of each, SEC=400 seconds at most
# limits: from analyse.mjs limits=FILE. The pilots then fly as fast as the person did, and move the sticks no further and no faster
import simlib;simlib.nodraw()
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
a=sys.argv[1:];m,out=a[0],a[1];N=int(([x[2:] for x in a if x[:2]=='n=']or['4'])[0]);sk=[x for x in a[2:] if x[:2]!='n=' and x[:7]!='limits=']or['A','B'];LIM=([json.load(open(x[7:])).get(m) for x in a if x[:7]=='limits=']or[None])[0]
SEC=float(os.environ.get('SEC','400'))
def opened(p): b,g=boot(p,480,270);g.evaluate(open('meter.js').read()+';METER.start(G);0');LIM and g.evaluate('('+HOLD+')('+json.dumps(LIM)+');0');return b,g
# the radio is read once for each picture: what the pilot wanted is held within what the person did
HOLD=r"""(L)=>{const I=G.input,f=I.poll,was=[0,0,0,0];window.LIM=L;I.poll=function(...a){const X=P.axes.slice();for(const i of [0,1,3]){const m=L.stick,s=L.stickSpeed/60;P.axes[i]=was[i]=Math.max(-m,Math.min(m,Math.max(was[i]-s,Math.min(was[i]+s,X[i]))))}
 const r=f.apply(this,a);return r}}"""
def work(g,j):
    k,i=j;g.evaluate(f"simSeed({i*7+1});Object.assign(METER,{{P:{{}},c:null,t:0,n:0,cur:null,a:null,order:[],tail:[],F:null,goal:null}});0");start(g,m,k)
    LIM and g.evaluate("SK.v=LIM.speed;HAND.v=LIM.speed;0");g.evaluate(f"SK.ph={i*6.2832/N:.3f};window.FAILS=0;till(()=>{{const F=G.story&&G.story.failed;if(F&&!F.met){{F.met=1;if(++FAILS>7)return true}}if(F&&F.open)F.go=true;return METER.t>{SEC}}},{SEC*2});0");r=g.evaluate("METER.done()");r['who']=k;return r
if __name__=='__main__':
    R=list(simlib.pool(opened,work,[(k,i) for k in sk for i in range(N)]));json.dump(R,open(out,'w'))
    for r in R: print(r['who'],r['sec'],[(p['id'],len(p['tries']),p['tries'][-1]['end'],len(p['lost'])) for p in r['parts']])
