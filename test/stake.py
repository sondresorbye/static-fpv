# What is at stake in every mission, and how it moves. python3 stake.py idle|play|idle,play [missions, comma]   RUNS=4 DANGER=1 CURVES=1
# idle: the pilot does nothing at all, and every combat mission must be lost. play: the weaving pilot from all.py, who should win 55 to 75 %.
# Prints hold every 15 s, how often it went up again, the turning points, and what the report says. TUNE is the table in src/stake.js;
# try other numbers without building: SET='TUNE.forest.press=.003;TUNE.ruins.first=9'
from lib import *
import all as W,json,os
COMBAT=['front','storm','forest','ruins','convoy']
JS="""
window.idle=(m,max)=>{G.set.tempo='high';G.start(m);G.input.poll=()=>{};let i=0;for(;i<60*max&&G.state==='fly';i++){G.fly(1/60)}return 0};
// he does not always start at once, or every flight would be the same one
window.brain0=window.brain;window.brain=()=>{if(brain0.t!==G.sent||G.t<1){if(G.t<1||brain0.t>G.sent)brain0.w=Math.random()*9;brain0.t=G.sent}if(G.t<brain0.w){P.axes=[0,0,-1,0,0,0,0,0];return}brain0()};
window.sheet=()=>{const S=G.ops.stake,c=S.curve,n=[];let up=0,lo=1,hi=0,t=0;for(const v of c){if(v>lo+.12){up++;lo=hi=v}lo=Math.min(lo,v);if(v>hi)hi=v;if(v<hi-.12){hi=v;lo=v}t+=v<.62?1:0}
 for(let i=0;i<c.length;i+=15)n.push(Math.round(c[i]*100));return {win:!!(G.result&&G.result.win),end:G.state,t:Math.round(G.t),why:G.result?G.result.why:'',say:S.why(),up,low:Math.round(Math.min(...c)*100),press:Math.round(100*t/Math.max(1,c.length)),turns:S.turns.length,sent:G.sent,men:G.men,n}};0"""
if __name__=='__main__':
    A=(sys.argv[1:]+['',''])[:2];KIND=(A[0] or 'idle,play').split(',');M=(A[1] or ','.join(COMBAT)).split(',');RUNS=int(os.environ.get('RUNS','4'))
    with sync_playwright() as p:
        b,g=W.ready(p,danger=float(os.environ.get('DANGER','1')));g.evaluate(JS+';window.TUNE=G.ops.stake.table;0')
        if os.environ.get('SET'):g.evaluate(os.environ['SET']+';0')
        for k in KIND:
            for m in M:
                R=[]
                for i in range(RUNS):
                    if k=='idle':g.evaluate("window.po=window.po||G.input.poll;0");g.evaluate(f"idle('{m}',660)");r=g.evaluate("sheet()");g.evaluate("G.input.poll=po;0")
                    else:
                        g.evaluate(f"whole('{m}','','high',{780 if m=='front' else 600})");r=g.evaluate("sheet()")
                    R.append(r)
                    if os.environ.get('CURVES','1')=='1':print(f"   {'won ' if r['win'] else 'LOST'} {r['t']:4d} s  {' '.join(map(str,r['n']))}",flush=True)
                    g.evaluate("(document.querySelector('#d-menu')&&G.state==='end'?document.querySelector('#d-menu').click():G.toMenu());0")
                w=sum(r['win'] for r in R);av=lambda f:round(sum(r[f] for r in R)/RUNS,1)
                print(f"{k:5s}{m:7s} won {w}/{RUNS}  time {min(r['t'] for r in R)}-{max(r['t'] for r in R)} s  drones {av('sent')}  men {av('men')}  lowest {av('low')}  under pressure {av('press')} %  came back {av('up')} times  turning points {av('turns')}",flush=True)
                for s in sorted(set((r['why']+' | '+r['say']) for r in R))[:4]:print('        ',s)
        b.close()
