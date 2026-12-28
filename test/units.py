from lib import *
import subprocess
with sync_playwright() as p:
    b,g=page(p,1000,600)
    g.evaluate("""document.querySelector('#ui').hidden=true;window.look=(a,b,f=0.5)=>{const c=G.cam,w=G.world;G.state='x';c.position.set(a[0],w.height(a[0],a[2])+a[1],a[2]);c.lookAt(b[0],w.height(b[0],b[2])+b[1],b[2]);w.update(.02,c.position);G.fx.update(.0001,c.position);const u=G.post.u;u.expo.value=w.exposure;u.mode.value=2;u.osdA.value=0;G.post.size(innerWidth,innerHeight);G.post.render(G.scene,c,f,0);};G.units.clear();
    ['tank','ifv','truck','uaz','jammer','gun','crates'].forEach((t,i)=>G.units.vehicle(t,-12+i*6.5,620,0.5));for(let i=0;i<8;i++){G.units.man(-8+i*3,611);const m=G.units.men[i];m.s=['idle','aim','prone','run','idle','aim','walk','idle'][i];m.tx=m.x+50;m.tz=m.z;m.t=9;m.yaw=.4;}G.units.update(.01,{active:false,p:[0,0,0],v:[0,0,0]});0""")
    g.evaluate("look([4,4,601],[6,1,620])");g.screenshot(path='/tmp/u1.png')
    g.evaluate("look([-16,3,610],[-10,1.2,620])");g.screenshot(path='/tmp/u2.png')
    r=g.evaluate("""(()=>{const u=G.units.vehicles[0];const r=G.units.blast([u.x,u.y+2.4,u.z-1.5],[0,-.9,.3],{u});return JSON.stringify([r.zone,r.kills.length,u.hp])})()""");print(r)
    for i,t in enumerate([.06,.3,1.2,5]):
        g.evaluate(f"{{let n=Math.round(({t}-(window.tt||0))/.02);window.tt={t};for(let i=0;i<n;i++){{G.fx.update(.02,G.cam.position);G.units.update(.02,{{active:false,p:[0,0,0],v:[0,0,0]}})}}look([10,13,585],[-10,4,620],.45)}}");g.screenshot(path=f'/tmp/e{i}.png')
    g.evaluate("G.world.weather('gold');look([60,16,-250],[0,4,-350],.6)");g.screenshot(path='/tmp/v.png')
    g.evaluate("G.world.weather('gray');look([-20,4,-22],[10,0,-46],.6)");g.screenshot(path='/tmp/tr.png');b.close()
subprocess.run('montage /tmp/u1.png /tmp/u2.png /tmp/e0.png /tmp/e1.png /tmp/e2.png /tmp/e3.png /tmp/v.png /tmp/tr.png -tile 2x -geometry 800x+4+4 /tmp/u.jpg',shell=True)
