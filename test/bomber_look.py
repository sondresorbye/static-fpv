# Pictures of the grenade drone: /tmp/bo/*.png
from lib import *
exec(open('bomber.py').read().split('\nwith sync_playwright')[0])
with sync_playwright() as p:
    b,g=page(p,1440,800,init=MOCK);g.evaluate(BOT);g.evaluate(PUT)
    g.evaluate("window.run=(n,f)=>{for(let i=0;i<n;i++){f&&f();step()}};0")
    g.evaluate("ui.brief('storm')");g.click('[data-a=bomber]');g.wait_for_timeout(150);g.screenshot(path='/tmp/bo/brief_storm.png')
    g.evaluate("ui.brief('supply')");g.wait_for_timeout(150);g.screenshot(path='/tmp/bo/brief_supply.png')
    g.evaluate("P.on=false;G.input.poll();G.set.mode='assist';G.start('supply');G.set.danger=0;run(100)");sh(g,'start')
    g.evaluate("G.start('storm','bomber');G.set.danger=0;run(200);const m=G.all[0];put(m.x-6,m.z+46,11,21);G.input.keys={ArrowUp:1};run(26);0");sh(g,'fwd')
    g.evaluate("G.input.keys={};const A=G.all.filter(m=>m.g===0),x=A.reduce((s,m)=>s+m.x,0)/4,z=A.reduce((s,m)=>s+m.z,0)/4;put(x,z+9,14,3,0);run(12);0");sh(g,'down')
    g.evaluate("G.input.edge.KeyE=1;run(48)");sh(g,'air')
    g.evaluate("for(let i=0;i<120&&G.bomb.live.length;i++)step();run(9)");sh(g,'bang')
    g.evaluate("G.start('supply');G.set.danger=0;run(260);put(-75,-90,17,3);run(20);G.input.edge.KeyE=1;run(26);G.input.edge.KeyE=1;run(10)");sh(g,'air2')
    g.evaluate("for(let i=0;i<200&&!G.bomb.see;i++)step();run(9);0");sh(g,'bang2')
    g.evaluate("run(60);put(95.4,-111.2,14,0);run(12)");sh(g,'store')
    g.evaluate("put(62,153,3,0);run(50)");sh(g,'reload')
    g.evaluate("G.bomb.load(4);G.chase=true;put(62,150,2.4,0);run(2);0")
    for n in [4,2]:
        g.evaluate(f"G.bomb.load({n});step();const c=G.cam,q=G.q.p;c.position.set(q[0]+.42,q[1]-.12,q[2]-.75);c.lookAt(q[0],q[1]-.02,q[2]);0");sh(g,f'out{n}')
    g.evaluate("run(30)");sh(g,'chase')
    g.evaluate("G.chase=false;const I=G.r.info;I.autoReset=false;put(-60,-60,16,12);step();window.N=[];for(const d of [true,false]){G.bomb.down=d;G.bomb.eye.k=0;I.reset();G.draw(.02);N.push([d,I.render.calls,I.render.triangles])};I.autoReset=true;0");print('kamera ned av/på, tegnekall og trekanter:',g.evaluate("JSON.stringify(N)"))
    b.close()
