# What a mission may cost. Fails when one of them goes over: about a minute, Chrome with nothing painted (cost.py).
# python3 budget.py [moments, default all] [sec=15]     The numbers are a good fifth over what the missions use now.
import sys,os,json,subprocess,tempfile
CALLS=230   # draw calls in any picture, with the corner picture and all shadows
TRI=2.4e6   # triangles in any picture
MEAN=1.8e6  # and in the usual one
KB=480      # new memory per picture, on average: more means more cleaning
LATE=0      # shaders built while flying: each one is a jolt. What is new belongs in the scene before take-off, where warm.js finds it
BUFS=40     # shapes sent to the graphics card while flying, a minute
A=[a for a in sys.argv[1:] if '=' not in a];sec=next((a[4:] for a in sys.argv if a.startswith('sec=')),'15')
G=[[a] for a in A] or [['tur','daggry','kroner'],['blokk','bro','fall'],['tower'],['blind'],['blood','slit','out'],['course','free'],['fattack','fdig','fduel','fwaits','fhunt','fend'],['train','tcut','tlight','tend'],['lastbus','market','gateroad','gate']];A=[m for g in G for m in g] # each group in one Chrome
D=tempfile.mkdtemp();here=os.path.dirname(os.path.abspath(__file__));bad=0
P=[subprocess.Popen([sys.executable,'cost.py','+'.join(g),f'sec={sec}',f'out={D}'],cwd=here,stdout=open(f'{D}/{i}.log','w'),stderr=subprocess.STDOUT) for i,g in enumerate(G)]
for p in P:p.wait()
for m in A:
    try: R=[x for x in json.load(open(f'{D}/{m}.json')) if x[3]>0][3:]
    except Exception: bad+=1;print('FAIL',m,'did not run',''.join(open(f'{D}/{i}.log').read() for i in range(len(G)))[-600:]);continue
    s=lambda k:[x[k] for x in R];q=sorted(s(4))[len(R)//2];n=len(R)/3600;e=[]
    late=[x for x in R if x[10]]
    for name,v,top in (('draw calls',max(s(3)),CALLS),('triangles',max(s(4)),TRI),('triangles, usual',q,MEAN),('kB a picture',sum(s(2))/len(R)/1024,KB),('shaders built in flight',sum(s(10)),LATE),('shapes sent in flight, a minute',sum(s(12))/n,BUFS)):
        if v>top:e.append(f'{name}: {v:.0f}, the most is {top:.0f}')
    bad+=bool(e);print(('FAIL ' if e else 'OK   ')+f'{m:8s} {max(s(3)):4d} calls  {max(s(4))/1e6:.2f} M triangles  {sum(s(2))/len(R)/1024:4.0f} kB a picture  {sum(s(10))} shaders  {sum(s(12))/n:3.0f} shapes a minute  '+'; '.join(e)+(' '+' | '.join(f'{x[17]} s {x[0]}{x[20]}'[:120] for x in late[:4]) if late else ''),flush=True)
sys.exit(bool(bad))
