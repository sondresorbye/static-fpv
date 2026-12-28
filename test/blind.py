# Blind Them, flown by scripted pilots without drawing. python3 blind.py [eye|wing|whole] [straight|A|B|none] [n=4] [v=34, m/s] [low|high] [log]
from lib import *
import json
MOCK=open('radio.py').read().split('MOCK="""')[1].split('"""')[0]
KIND={'none':"way:'none',late:.2,off:1,v:20",'straight':"way:'straight',late:.22,off:.9,v:27",'A':"way:'know',late:.24,off:1.3,v:25",'B':"way:'know',late:.18,off:.7,v:29"}
a=sys.argv[1:];V=[x[2:] for x in a if x[:2]=='v='];N=int(([x[2:] for x in a if x[:2]=='n=']or['4'])[0]);D=.5 if 'low' in a else 2 if 'high' in a else 1
parts=[x for x in a if x in('eye','wing','whole')]or['eye','wing'];kinds=[x for x in a if x in KIND]or['straight','A','B']
with sync_playwright() as p:
    b,g=page(p,320,200,init=MOCK);g.evaluate(open('blind.js').read());g.evaluate(f"G.set.danger={D};G.set.drag=1.28;0")
    for pt in parts:
        for k in kinds:
            r=[g.evaluate("([o,s])=>sim(eval('({'+o+'})'),s)",[KIND[k]+(',v:'+V[0] if V else '')+(",beat:'%s'"%pt if pt!='whole' else ''),200]) for _ in range(N)]
            print(pt,k,*V,'won',sum(x['win'] for x in r),'of',N,'| time',[x['t'] for x in r],'drones',[x['sent'] for x in r],[x['why'] for x in r],flush=True)
            if 'log' in a:
                for x in r[:2]: print('   ',x['log'])
    b.close()
