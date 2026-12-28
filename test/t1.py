from lib import *
with sync_playwright() as p:
    t=time.time();b,g=page(p);print('lastet',round(time.time()-t,1),'s trær',g.evaluate('G.world.treeCount'))
    print(g.evaluate('(()=>{const t=performance.now();G.frameStep(.016);G.r.getContext().finish();return {ms:performance.now()-t,tri:G.r.info.render.triangles,calls:G.r.info.render.calls}})()'));g.screenshot(path='/tmp/menu.png')
    g.evaluate("G.start('free','five');for(let i=0;i<20;i++)G.fly(.016);G.q.p=[40,G.world.height(40,520)+9,520];G.q.v=[0,0,-14];G.fly(.001);G.frameStep(.016)");g.screenshot(path='/tmp/fly.png')
    b.close()
