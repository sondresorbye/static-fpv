from lib import *
import subprocess,os
src=open('play.py').read();exec(src.split('with sync_playwright')[0]);os.makedirs('/tmp/fin',exist_ok=True)
with sync_playwright() as p:
    b,g=page(p,1440,800,init=MOCK);g.evaluate(BOT);fs=[]
    def s(n): f=f'/tmp/fin/{n}.png';g.screenshot(path=f);fs.append(f)
    g.evaluate("G.set.danger=0;for(let i=0;i<30;i++)G.idle(.03);G.world.update(.02,G.cam.position);G.draw(.06);G.draw(.06);0");s('menu')
    g.evaluate("ui.brief('course')");s('brief')
    def fly(): g.evaluate("G.draw(.06);G.draw(.06);ui.tick(.3)")
    g.evaluate("G.start('storm');for(let i=0;i<1300;i++){G.q.p=[20,G.world.height(20,478)+1,478];G.q.v=[0,0,0];G.fly(1/60)};const e=G.all.filter(m=>m.alive&&!m.gone).sort((a,b)=>b.z-a.z)[1];G.q.reset(e.x+2,e.y+3.4,e.z+13,.1);G.q.armed=true;G.q.v=[0,0,-9];G.fly(.004);0");fly();s('storm')
    g.evaluate("G.start('free');G.q.reset(-444,G.world.height(-444,935)+7,940,.3);G.q.armed=true;G.q.v=[0,0,-6];G.fly(.004);G.t=3;0");fly();s('ruins1')
    g.evaluate("const h=G.world.ruinHides[3],m=G.units.man(h.x,h.z,{floor:h.y,room:h.r});G.q.reset(m.x+3.5,m.y+1.6,m.z+.3,1.45);G.q.armed=true;G.q.v=[-3,0,0];G.fly(.004);0");fly();s('ruins2')
    g.evaluate("G.start('free');for(let i=0;i<60*6;i++){G.q.p=[585,G.world.height(585,330)+3,330];G.q.v=[0,0,0];G.link.v=1;G.fly(1/60)};0");fly();s('forest')
    b.close()
subprocess.run(['montage',*fs,'-tile','2x','-geometry','1100x+4+4','-quality','88','/tmp/fin/all.jpg'])
