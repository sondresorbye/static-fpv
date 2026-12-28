# Pictures of "Frontlinjen" -> /tmp/front/*.png. python3 front_look.py [menu brief above fpv types result ...]
from lib import *
import json
src=open('front.py').read();exec(src.split("if __name__")[0].split('src=open')[0]);exec(open('play.py').read().split('with sync_playwright')[0]);exec('SIM='+src.split('SIM=')[1].split('def runs')[0])
OUT='/tmp/front/';os.makedirs(OUT,exist_ok=True)
JS="""
// runs the battle n seconds without flying
window.adv=(s,cb)=>{const off={active:false,p:[0,-99,0],v:[0,0,0]};for(let i=0;i<s*30;i++){G.t+=1/30;G.units.update(1/30,off);G.m.tick(G,1/30);if(i%2)G.fx.update(1/15,G.cam.position);if(i%60==0)G.units.soldiers.draw(G.cam);if(cb&&cb()){return i/30}}return s};
// a free camera: from a to b (heights over the ground), f = half the diagonal field of view in radians
window.view=(a,b,f=.5)=>{const c=G.cam,w=G.world;G.nose.visible=false;c.position.set(a[0],w.height(a[0],a[2])+a[1],a[2]);c.lookAt(b[0],w.height(b[0],b[2])+b[1],b[2]);c.updateMatrixWorld();w.update(.02,c.position);G.units.soldiers.draw(c);const u=G.post.u;u.expo.value=w.exposure;u.sat.value=w.sat;u.mode.value=2;u.osdA.value=0;u.dark.value=0;G.post.size(innerWidth,innerHeight);G.post.render(G.scene,c,f,0);document.querySelector('#hud').hidden=true;G.nav.draw(.1,null)};
// the pilot's own view from p towards t, with everything on the screen
window.fpv=(p,t,o={})=>{const w=G.world,q=G.q;document.querySelector('#hud').hidden=false;document.querySelector('#ui').hidden=true;q.dead=false;q.armed=true;G.mode='acro';G.low=false;G.thr=.4;G.loadLive=true;D().show=false;G.link.jam=0;G.lost=null;G.obsOn=false;G.chase=false;q.p=[p[0],w.height(p[0],p[2])+p[1],p[2]];const dx=t[0]-p[0],dz=t[2]-p[2],yaw=Math.atan2(-dx,-dz),til=o.pitch??-.7;const cy=Math.cos(yaw/2),sy=Math.sin(yaw/2),cp=Math.cos(til/2),sp=Math.sin(til/2);q.q=[cy*cp,cy*sp,sy*cp,-sy*sp];q.v=[dx/Math.hypot(dx,dz)*15,0,dz/Math.hypot(dx,dz)*15];G.link.v=G.link.c=.95;G.flown=9;G.camera(.01);G.world.update(.02,G.cam.position);G.uav.fly(0);for(const m of G.msgs)m.t=Math.max(m.t,1);G.nav.k=0;G.draw(.06);G.nav.k=0;G.draw(.06);ui.ht=0;ui.tick(.3)};
window.D=()=>G.front;window.F=()=>G.front.F;0"""
def snap(g,n): g.screenshot(path=OUT+n+'.png');print(n,flush=True)
if __name__=='__main__':
    pick=sys.argv[1:] or ['menu','brief','above','fpv','types','result']
    with sync_playwright() as p:
        b,g=page(p,1440,800,init=MOCK);g.evaluate(BOT);g.evaluate(SIM);g.evaluate(JS)
        if 'menu' in pick:
            g.evaluate("G.draw(.06)");snap(g,'menu')
        if 'brief' in pick:
            g.evaluate("ui.brief('front');G.draw(.06)");snap(g,'brief')
        g.evaluate("window._w=G.world.weather.bind(G.world);G.start('front');G.world.weather('summer');0")
        if 'types' in pick:
            g.evaluate("""(()=>{const T=['ownifv','pickup','mgpost','mortarpit'];T.forEach((t,i)=>{const v=G.units.vehicle(t,-9+i*6,452,.5);});view([2,3.4,442],[0,.8,452],.42)})();0""");snap(g,'types')
        if 'above' in pick:
            g.evaluate("adv(25);0")
            for l,(a,b2) in enumerate([("[-108,9,293]","[-108,0,262]"),("[25,9,280]","[25,0,250]"),("[215,9,268]","[206,0,240]")]):
                g.evaluate(f"view({a},{b2},.62)");snap(g,f'post{l}')
            g.evaluate("adv(60);view([20,170,470],[20,0,190],.62)");snap(g,'high')
        for t in ['assault','mg','armour','mortar','trucks','wounded','carrier']:
            if t in pick or 'fpv' in pick:
                # one request of each kind, from above and through the camera
                g.evaluate("G.start('front');G.world.weather('summer');D().choose=()=>null;D().enter=a=>{D().act=a};F().f.join();0")
                print(t,g.evaluate("(()=>{adv(3);for(const l of [1,0,2]){const r=D().start('%s',l,{});if(r){window.r=r;return l}}return 'nei'})()"%t))
                g.evaluate("adv(%d,()=>r.over);0"%dict(assault=48,mg=22,armour=42,mortar=52,trucks=30,wounded=25,carrier=26)[t])
                print(g.evaluate("(()=>{const m=r.marks()[0];if(!m)return 'ingen';window.m=m;view([m.x+14,11,m.z+20],[m.x,0,m.z-3],.6);return JSON.stringify([m.label,r.over])})()"));snap(g,t+'_a')
                g.evaluate("(()=>{const p=[m.x+9,10,m.z+34];fpv(p,[m.x,0,m.z])})()");snap(g,t+'_f')
        if 'scenes' in pick:
            R="G.start('front');G.world.weather('summer');D().choose=()=>null;D().enter=a=>{D().act=a};F().f.join();0"
            def two(n,cams):
                for i,c in enumerate(cams): g.evaluate(c+";0");snap(g,f'{n}{i}')
            # our squad held down, seen from behind and from the side
            g.evaluate(R);g.evaluate("for(const l of [0,1,2])if(F().f[l]==1){window.r=D().start('mg',l,{});break}adv(26);window.s=F().squads.find(q=>q.pin);window.m=s.men.filter(q=>q.alive).sort((a,b)=>a.z-b.z)[0];0")
            two('pinned',["view([s.cx+7,6,s.cz+15],[s.cx,0,s.cz-9],.62)","view([r.g.v.x+4,3.2,r.g.v.z-7],[s.cx,2,s.cz],.55)","fpv([s.cx-6,9,s.cz+30],[r.g.v.x,0,r.g.v.z])"])
            # our own attack behind smoke
            g.evaluate(R);g.evaluate("window.l=[1,0,2].find(l=>F().f[l]==1);F().adv[l]=.6;F().screen(F().squads[l].cx,F().squads[l].cz-75,60);adv(3);F().push(l);adv(17);window.s=F().squads.filter(q=>q.side&&q.order==='attack')[0];0")
            two('attack',["view([s.cx+16,7,s.cz+22],[s.cx,0,s.cz-22],.66)","fpv([s.cx+10,14,s.cz+48],[s.cx,0,s.cz-30],{pitch:-.75})"])
            # our vehicle on the road
            g.evaluate(R);g.evaluate("window.r=D().start('carrier',1,{});adv(31);window.v=F().ifv.v;0")
            two('own',["view([v.x+9,4,v.z-13],[v.x,1.2,v.z],.55)","fpv([v.x-7,9,v.z+22],[v.x,0,v.z-6])"])
            # the enemy trench and the whole front from high up
            g.evaluate("G.start('front');G.world.weather('summer');adv(150);0")
            two('wide',["view([-60,95,430],[20,0,200],.6)","fpv([20,40,420],[20,0,150],{pitch:-.72})","view([26,60,-120],[26,0,150],.6)"])
        if 'fly' in pick:
            # the scripted pilot flies, a picture each time he is close to a target, and of what comes after
            g.evaluate(src.split('PILOT="""')[1].split('"""')[0]);g.evaluate("G.start('front');G.world.weather('summer');for(let i=0;i<20;i++)step();0")
            g.evaluate("G.draw(.06);G.draw(.06);ui.ht=0;ui.tick(.3)");snap(g,'fly_start')
            g.evaluate("""window.info=()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;return i.calls+' kall, '+(i.triangles/1e6).toFixed(2)+' M tri, menn '+F().men()+' t '+Math.round(D().t)+' '+D().targets().map(m=>m.label).join(' | ')};
            window.till=(near)=>{let k=0;for(let i=0;i<9000&&G.state==='fly';i++){pilot();step();const m=job&&job.marks()[0];if(near&&m&&!G.q.dead&&G.flown>4&&Math.hypot(m.x-G.q.p[0],m.z-G.q.p[2])<near)return 1;if(!near&&G.obsOn&&G.lost.t>1)return 2;if(near===-1&&G.lost&&G.lost.t>1.2)return 3}return 0};0""")
            for i in range(7):
                k=g.evaluate("till(%d)"%[55,38,70,45,30,60,40][i]);print(k,g.evaluate("info()"));g.evaluate("G.draw(.06);ui.ht=0;ui.tick(.3)");snap(g,f'fly{i}')
                g.evaluate("till(0)");g.evaluate("G.draw(.06);ui.ht=0;ui.tick(.3)")
                if i in(0,3):snap(g,f'fly{i}_etter')
                g.evaluate("for(let i=0;i<60*25;i++){pilot();step()}")
        if 'result' in pick:
            for i in range(2):
                print(g.evaluate("(()=>{const r=battle(640,{every:28,skill:%s});G.state='fly';const w=G.result;G.result=null;G.t=G.front.t;G.end(w.win,w.why);return JSON.stringify(r)})()"%['.9','.1'][i]));g.wait_for_timeout(300);g.evaluate("G.draw(.06)");snap(g,f'result{i}')
        b.close()
