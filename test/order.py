# Is a flight the same whatever was flown before it in the same process? simlib.pool() relies on it: the answers of a measurement may not
# depend on how many processes share the work. Every mission is flown in a new process, and after others, and every step goes into a checksum
# (same.py). What has to be put back between two flights is in sim/clock.js, simFresh. python3 order.py [missions]
import simlib;simlib.nodraw()
from lib import *
import same,sys
from concurrent.futures import ThreadPoolExecutor
L=same.LOG.replace("simSeed(4711);simClock.now=1e5;","simFresh(4711);")
FIRST=[[],['tur','storm','kroner'],['front','blokk','daggry']]
def go(j):
    m,first=j;g=same.ready(simlib.Sim(),m,math=False);g.evaluate(L);g.evaluate("simKeep();0")
    for b in first+([m] if first else []): g.evaluate(f"flown('{b}',900,0,()=>step())")
    r=g.evaluate(f"flown('{m}',2400,0,brain0)");g.close();return r
if __name__=='__main__':
    M=sys.argv[1:] or ['tur','daggry','kroner','blokk','front','storm','forest','ruins','course','convoy'];simlib.pack();bad=0
    with ThreadPoolExecutor(simlib.jobs()) as x: R=list(x.map(go,[(m,f) for m in M for f in FIRST]))
    for i,m in enumerate(M):
        a=R[i*3]
        for f,b in zip(FIRST[1:],R[i*3+1:i*3+3]):
            same_=a['end']==b['end'] and a['steps']>600;bad+=not same_
            print('OK  ' if same_ else 'FAIL',m,'after',' '.join(f+[m]),a['end'],'' if same_ else f"{b['end']}, apart from second {next((k for k,(x,y) in enumerate(zip(a['marks'],b['marks'])) if x!=y),'-')}",flush=True)
    print('\nfaults:',bad);sys.exit(1 if bad else 0)
