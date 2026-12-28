from lib import *
src=open('play.py').read();exec(src.split('def shot')[0])
with sync_playwright() as p:
    b,g=page(p,800,500,init=MOCK);g.evaluate(BOT);c=g.context.new_cdp_session(g);c.send('Profiler.enable')
    g.evaluate("G.start('convoy');G.set.danger=0;G.units.hitChance=0;window.conv=()=>{const a=G.trucks.find(t=>t.alive);bot([0,G.world.height(0,-350)+25,-350],{hold:60,agl:30,v:25})};for(let i=0;i<3300;i++){conv();step()};0");c.send('Profiler.start')
    print(g.evaluate("(()=>{const t=performance.now();for(let i=0;i<600;i++){conv();step()}return (performance.now()-t)/600})()"),'ms per bilde')
    r=c.send('Profiler.stop')['profile'];d={};n={x['id']:x for x in r['nodes']}
    for s,t in zip(r['samples'],r['timeDeltas']):k=n[s]['callFrame'];q=k['functionName'] or f"anon:{k['lineNumber']}";d[q]=d.get(q,0)+t
    T=sum(d.values())
    for k,v in sorted(d.items(),key=lambda a:-a[1])[:16]:print(f'{v/T*100:5.1f}% {k}')
    b.close()
