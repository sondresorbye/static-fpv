# Blind Them, flown by scripted pilots without a picture. python3 blind.py [eye|wing|escort|big|whole] [straight|A|B|K|KS|none] [n=4] [v=34, m/s] [low|high] [log] [near=85] [side=38] (m: when K leaves his place, and how far inside it he flies)
# O is an ordinary player: straight at it, aims 1 to 2 m wrong, a little less each time, shoots past and comes round again. Q misses the same way, but knows what the mission teaches
# K flies with the keyboard in assist and uses what the mission teaches, KS does the same but flies straight at it.
import simlib;simlib.nodraw()
from lib import *
MOCK=open('radio.py').read().split('MOCK="""')[1].split('"""')[0]
KIND={'O':"way:'straight',late:.36,off:1.1,v:26,miss:3.2,turns:1",'Q':"way:'know',late:.32,off:1,v:28,miss:2.6,turns:1",'none':"way:'none',late:.2,off:1,v:20",'straight':"way:'straight',late:.22,off:.9,v:27",'A':"way:'know',late:.24,off:1.3,v:25",'B':"way:'know',late:.18,off:.7,v:30,turns:1",
 'K':"way:'know',late:.24,off:1,v:12,keys:1",'KS':"way:'straight',late:.24,off:1,v:12,keys:1"}
a=sys.argv[1:];V=[x[2:] for x in a if x[:2]=='v='];N=int(([x[2:] for x in a if x[:2]=='n=']or['4'])[0]);D=.5 if 'low' in a else 2 if 'high' in a else 1
NEAR=''.join(',near:'+x[5:] for x in a if x[:5]=='near=')+''.join(',side:'+x[5:] for x in a if x[:5]=='side=')
parts=[x for x in a if x in('eye','wing','escort','big','whole')]or['eye','wing'];kinds=[x for x in a if x in KIND]or['straight','A','B']
def start(p):
    b,g=page(p,320,200,init=MOCK);g.evaluate(open('blind.js').read());g.evaluate(f"G.set.danger={D};0");return b,g
def fly(g,j):
    pt,k,i=j
    g.evaluate("(n)=>{simSeed(n);0}",i+1)
    return g.evaluate("([o,s])=>trip(eval('({keys:0,turns:0,miss:0,'+o+'})'),s)",[KIND[k]+(',v:'+V[0] if V else '')+NEAR+(",beat:'%s'"%pt if pt!='whole' else ',beat:0'),480 if pt=='whole' else 200])
todo=[(pt,k,i) for pt in parts for k in kinds for i in range(N)];out=list(simlib.pool(start,fly,todo))
for i in range(0,len(todo),N):
    r=out[i:i+N];print(*todo[i][:2],*V,'won',sum(x['win'] for x in r),'of',N,'| time',[x['t'] for x in r],'drones',[x['sent'] for x in r],'middle %',[x['mid'] for x in r if x['win']],'in picture %',[x['pic'] for x in r if x['win']],'height in it',[x['y'] for x in r if x['win']],'top km/h',max(x['top'] for x in r),[x['why'] for x in r],flush=True)
    if 'log' in a:
        for x in r: print('   ',x['log'])
