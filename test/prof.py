from lib import *
src=open('play.py').read();exec(src.split('def shot')[0])
with sync_playwright() as p:
    b,g=page(p,800,500,init=MOCK);g.evaluate(BOT);c=g.context.new_cdp_session(g);c.send('Profiler.enable')
    g.evaluate("G.start('storm');G.set.danger=0;window.hunt=()=>{const a=G.all.find(m=>m.alive&&!m.gone)||{x:20,y:G.world.height(20,230)+9,z:230};bot([a.x,a.y+1.6,a.z],{v:25,agl:16,dive:55})};for(let i=0;i<300;i++){hunt();step()};0");c.send('Profiler.start')
    print(g.evaluate("(()=>{const t=performance.now();for(let i=0;i<600;i++){hunt();step()}return (performance.now()-t)/600})()"),'ms per bilde')
    r=c.send('Profiler.stop')['profile'];d={};n={x['id']:x for x in r['nodes']}
    for s,t in zip(r['samples'],r['timeDeltas']):k=n[s]['callFrame'];q=k['functionName'] or f"anon:{k['lineNumber']}";d[q]=d.get(q,0)+t
    T=sum(d.values())
    for k,v in sorted(d.items(),key=lambda a:-a[1])[:16]:print(f'{v/T*100:5.1f}% {k}')
    b.close()
