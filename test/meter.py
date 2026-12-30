# How the scripted pilots fly a whole mission, measured with meter.js as a recording of a person is. For analyse.mjs
# After a failure they go on from the checkpoint, 7 times at most.
# python3 meter.py MISSION OUT.json [A B ...] [n=4]     the pilots of camp.py. n flights of each, SEC=400 seconds at most
import simlib;simlib.nodraw()
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
a=sys.argv[1:];m,out=a[0],a[1];N=int(([x[2:] for x in a if x[:2]=='n=']or['4'])[0]);sk=[x for x in a[2:] if x[:2]!='n=']or['A','B']
SEC=float(os.environ.get('SEC','400'))
def opened(p): b,g=boot(p,480,270);g.evaluate(open('meter.js').read()+';METER.start(G);0');return b,g
def work(g,j):
    k,i=j;g.evaluate(f"simSeed({i*7+1});Object.assign(METER,{{P:{{}},t:0,n:0,cur:null,a:null,order:[],tail:[],F:null,goal:null}});0");start(g,m,k)
    g.evaluate(f"SK.ph={i*6.2832/N:.3f};window.FAILS=0;till(()=>{{const F=G.story&&G.story.failed;if(F&&!F.met){{F.met=1;if(++FAILS>7)return true}}if(F&&F.open)F.go=true;return METER.t>{SEC}}},{SEC*2});0");r=g.evaluate("METER.done()");r['who']=k;return r
if __name__=='__main__':
    R=list(simlib.pool(opened,work,[(k,i) for k in sk for i in range(N)]));json.dump(R,open(out,'w'))
    for r in R: print(r['who'],r['sec'],[(p['id'],len(p['tries']),p['tries'][-1]['end'],len(p['lost'])) for p in r['parts']])
