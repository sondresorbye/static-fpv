# What a mission may cost. Fails when one of them goes over: about a minute, Chrome with nothing painted (cost.py).
# python3 budget.py [moments, default all] [sec=15] [jobs=2: only so many Chromes at once] [seed=1: another flight]     The numbers are a good fifth over what the missions use now.
import re,sys,os,json,subprocess,tempfile
from concurrent.futures import ThreadPoolExecutor
CALLS=230   # draw calls in any picture, with the corner picture and all shadows
TRI=2.4e6   # triangles in any picture
MEAN=1.8e6  # and in the usual one
KB=480      # new memory per picture, on average: more means more cleaning
LATE=0      # shaders built while flying: each one is a jolt. What is new belongs in the scene before take-off, where warm.js finds it
BUFS=40     # shapes sent to the graphics card while flying, a minute
# Last Light is flown whole, whatever sec is, and measured part by part: 15 s end before the first jeep is stopped, and wrecks and smoke of one part are still there in the next.
# A part that was not reached, or where the drone was never after anybody, is a FAIL.
LL=['jordet','pair','bikes','farm','heavy','kvern'];FIRE=['brannen','tallet'] # five parts of the chase, Colver, and the fire and the count
AIR=3       # seconds with a drone in the air in each part, at least
NEAR=15     # metres from those it is after, at least once
A=[a for a in sys.argv[1:] if '=' not in a];jobs=next((int(a[5:]) for a in sys.argv if a.startswith('jobs=')),99);sec=next((a[4:] for a in sys.argv if a.startswith('sec=')),'15')
G=[[a] for a in A] or [['tur'],['intro','daggry','kroner'],['blokk','bro','fall'],['tower'],['blind','wire'],['blood','slit','out'],['course','free','wiretest'],['fattack','fdig','fduel','fwaits','fhunt','fend'],['train','tcut','tlight','tend'],['lastbus','gateroad','gate'],['ship','lanes','engine','boat','deck'],['snow','sfence','shangar','sworks'],['night','neyes','nway','nhome','nlights']];A=[m for g in G for m in g] # each group in one Chrome
D=tempfile.mkdtemp();here=os.path.dirname(os.path.abspath(__file__));bad=0
def run(i): return subprocess.run([sys.executable,'cost.py','+'.join(G[i]),f"sec={360 if 'tur' in G[i] else sec}",f'out={D}',*[a for a in sys.argv if a.startswith('seed=')]],cwd=here,stdout=open(f'{D}/{i}.log','w'),stderr=subprocess.STDOUT)
with ThreadPoolExecutor(min(jobs,len(G))) as p:
    for i,r in enumerate(p.map(run,range(len(G)))): # it stopped, or there was an error in the page
        if r.returncode: bad+=1;print('FAIL',' '.join(G[i]),'ended with an error:\n'+'\n'.join([l for l in open(f'{D}/{i}.log').read().split('\n') if re.match(r'ERR|FAIL|\S*Error|    at ',l)][:12]),flush=True)
def judge(m,R,e):
    global bad
    s=lambda k:[x[k] for x in R];q=sorted(s(4))[len(R)//2];n=len(R)/3600
    late=[x for x in R if x[10]]
    for name,v,top in (('draw calls',max(s(3)),CALLS),('triangles',max(s(4)),TRI),('triangles, usual',q,MEAN),('kB a picture',sum(s(2))/len(R)/1024,KB),('shaders built in flight',sum(s(10)),LATE),('shapes sent in flight, a minute',sum(s(12))/n,BUFS)):
        if v>top:e.append(f'{name}: {v:.0f}, the most is {top:.0f}')
    bad+=bool(e);print(('FAIL ' if e else 'OK   ')+f'{m:11s} {max(s(3)):4d} calls  {max(s(4))/1e6:.2f} M triangles, {q/1e6:.2f} usual  {sum(s(2))/len(R)/1024:4.0f} kB a picture  {sum(s(10))} shaders  {sum(s(12))/n:3.0f} shapes a minute  '+'; '.join(e)+(' '+' | '.join(f'{x[17]} s {x[0]}{x[20]}'[:120] for x in late[:4]) if late else ''),flush=True)
for m in A:
    try: R=[x for x in json.load(open(f'{D}/{m}.json')) if x[3]>0][3:]
    except Exception: bad+=1;print('FAIL',m,'did not run',''.join(open(f'{D}/{i}.log').read() for i in range(len(G)))[-600:]);continue
    if m!='tur': judge(m,R,[]);continue
    try: F=json.load(open(f'{D}/tur.flown.json'))
    except Exception: F={}
    for b in LL+['fire']:
        r=[x for x in R if (x[0] in FIRE if b=='fire' else x[0]==b)];e=[];f=F.get(b)
        if not r: bad+=1;print(f'FAIL tur {b:7s} was never reached');continue
        if b!='fire':
            if not f['done']: e.append('it was not flown to its end')
            if f['air']<AIR: e.append(f"the drone was in the air for {f['air']:.1f} s, the least is {AIR}")
            if f['near']>NEAR: e.append(f"the drone came no closer than {f['near']:.0f} m to those it is after, the most is {NEAR}")
        judge('tur '+b,r,e)
sys.exit(bool(bad))
