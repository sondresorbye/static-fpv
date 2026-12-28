# Pictures of the threats through the goggles: python3 dodge_look.py [names] -> /tmp/dodge/look_<name>.png
from dodge import *
import os
os.makedirs('/tmp/dodge',exist_ok=True)
SCENES={
 # drone x, z, height; what happens; how many steps; when to stop
 'strom':"""G.start('free','five');begin(20,340,7,0);G.q.v=[0,0,-9];const U=G.units;for(let i=0;i<4;i++)U.man(14+i*4,272+i*3);run(400,()=>vel([0,hgt(7),-7],0),()=>{const e=G.cam.matrixWorld.elements,c=G.cam.position;return G.threats.live.filter(b=>{const x=b.x+b.ux*b.d-c.x,y=b.y+b.uy*b.d-c.y,z=b.z+b.uz*b.d-c.z,d=Math.hypot(x,y,z);return d<16&&d>3&&-(x*e[8]+y*e[9]+z*e[10])/d>.75}).length>0})""",
 'reir':"""G.start('free','five');begin(20,318,8,0);const v=G.units.vehicle('nest',22,270,0);v.crew=G.units.man(22,269.4,{nest:v});run(400,()=>vel([0,hgt(8),0],0),()=>v.gun&&v.gun.s&&v.gun.s.aim&&v.gun.s.k>.5&&G.threats.live.some(b=>b.s===v.gun.s&&b.d>12&&b.d<30))""",
 'hagle':"""G.start('free','strike');begin(20,290,3,0);const U=G.units;for(let i=0;i<3;i++)U.man(16+i*3.5,268+i*2);const s=U.man(21,276);s.shotgun=1;G.loadLive=0;run(500,()=>vel([0,hgt(3),0],0),()=>s.sg&&s.sg.s===1&&s.sg.t<.12)""",
 'haglefjern':"""G.start('free','strike');begin(20,297,5,0);const U=G.units;for(let i=0;i<3;i++)U.man(16+i*3.5,268+i*2);const s=U.man(26,276);s.shotgun=1;G.set.danger=0;s.sg={t:99,s:0};run(20,()=>vel([0,hgt(5),0],0),()=>0)""",
 'missil':"""G.start('free','five');begin(20,420,22,0);const A=G.threats.air;const x=90,z=240;A.launch({x,y:H(x,z)+2,z});run(400,()=>vel([6,hgt(22),-6],.25),()=>A.m&&A.m.d<95)""",
 'missilside':"""G.start('free','five');begin(20,420,22,0);const A=G.threats.air;const x=-120,z=300;A.launch({x,y:H(x,z)+2,z});run(400,()=>vel([9,hgt(22),0],-.5),()=>A.m&&A.m.d<60)""",
 'missilvarsel':"""G.start('free','five');begin(20,420,22,0);const A=G.threats.air;A.call();run(70,()=>vel([0,hgt(22),0],0),()=>0)""",
 'jeger':"""G.start('free','five');begin(20,420,12,0);const A=G.threats.air;A.P={hunter:{first:0}};A.rise(-30,360);A.ht=1e9;run(700,()=>vel([0,hgt(12),0],0),()=>A.h&&A.h.s==='ram'&&A.h.d<11)""",
 'jegerbak':"""G.start('free','five');begin(20,460,12,0);const A=G.threats.air;A.P={hunter:{first:0}};A.rise(30,540);A.ht=1e9;run(700,()=>vel([0,hgt(12),-14],0),()=>A.h&&A.h.s==='ram'&&A.h.d<24)""",
 'treff':"""G.start('free','five');begin(20,340,9,0);run(20,()=>vel([0,hgt(9),-1],0),()=>0);G.threats.hurt({x:80,z:320,off:[.1,0,.08],dir:[-1,0,.2]});run(5,()=>vel([0,hgt(9),-1],0),()=>0)""",
}
LOOK="""
window.begin=(x,z,h,a)=>{G.set.danger=1;G.set.mode='angle';const q=G.q;q.p=[x,H(x,z)+h,z];q.v=[0,0,0];q.q=[Math.cos(a/2),0,-Math.sin(a/2),0];q.armed=true;q.om=q.om.map(()=>900);window.vi=0;G.flown=9;G.tilt=()=>6;G.threats.quiet=0;G.link.update=()=>{};G.link.v=G.link.c=1};
window.run=(n,f,stop)=>{for(let i=0;i<n&&!G.lost;i++){f();step();G.cam.updateMatrixWorld();if(stop())break}};0
"""
if __name__=='__main__':
    want=sys.argv[1:] or list(SCENES)
    with sync_playwright() as p:
        b,g=page(p,1280,800,init=ns['MOCK']);g.evaluate(ns['BOT']);g.evaluate(JS+LOOK)
        for n in want:
            print(n,g.evaluate("(()=>{"+SCENES[n]+";G.osd.k=0;const T=G.threats;G.draw(.06);G.osd.k=0;G.draw(.001);ui.tick(.3);return [G.lost&&G.lost.why,T.live.length,T.fx.n,T.agl.toFixed(1),G.r.info.render.calls].join(' ')})()"))
            g.screenshot(path=f'/tmp/dodge/look_{n}.png')
        b.close()
