from lib import *
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
with sync_playwright() as p:
    b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT)
    g.evaluate("""window.cnt=()=>{const c={};const f=new Map();G.scene.traverse(o=>{if(o.isMesh||o.isLineSegments){const old=o.onBeforeRender;o.onBeforeRender=function(...a){const k=o.isInstancedMesh?'inst '+(o.material.type)+(o.material.map?' tre':''):G.world.terrainGroup.getObjectById(o.id)?'terreng':'annet';c[k]=(c[k]||0)+1;old&&old.apply(this,a)};f.set(o,old)}});G.r.info.autoReset=false;G.r.info.reset();G.draw(.06);const i={...G.r.info.render};G.r.info.autoReset=true;f.forEach((v,o)=>o.onBeforeRender=v);return JSON.stringify({kall:i.calls,tri:i.triangles,uten_skygge:c})};0""")
    for m,x,z,y in [('storm',20,470,8),('forest',585,440,6),('recon',30,700,40),('free',30,860,3)]:
        g.evaluate(f"G.start('{m}');G.q.p=[{x},G.world.height({x},{z})+{y},{z}];G.q.q=[1,0,0,0];G.fly(.004);0");print(m,g.evaluate("cnt()"))
    b.close()
