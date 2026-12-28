from lib import *
import subprocess,sys
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
from PIL import Image
with sync_playwright() as p:
    b,g=page(p,1280,720,init=MOCK);g.evaluate(BOT);fs=['/mnt/user-data/uploads/a591a816-image.jpg']
    def s(n,js):
        g.evaluate("G.set.danger=0;"+js+";G.q.armed=true;G.flown=5;G.fly(.004);G.fx.update(.02,G.cam.position);G.world.update(.02,G.cam.position);G.draw(.06);G.draw(.06);ui.tick(.3);0");f=f'/tmp/fin/r_{n}.png';g.screenshot(path=f);fs.append(f)
    pit="G.q.q=[Math.cos({0}/2),Math.sin({0}/2),0,0]"
    s('field',"G.start('storm');G.q.reset(120,G.world.height(120,470)+14,470,.25);{const a=-.62,c=Math.cos(a/2),d=Math.sin(a/2),e=Math.cos(.12),f=Math.sin(.12);G.q.q=[c*e,d*e,c*f,-d*f]}")
    s('recon',"G.start('recon');G.q.reset(-60,G.world.height(-60,560)+38,560,-.2);G.q.q=[Math.cos(-.35),Math.sin(-.35),0,0]")
    s('forest',"G.start('forest');G.q.reset(590,G.world.height(590,330)+3,330,0);G.q.q=[Math.cos(-.25),Math.sin(-.25),0,0]")
    s('village',"G.start('convoy');G.q.reset(60,G.world.height(60,-230)+14,-230,.3);G.q.q=[Math.cos(-.3),Math.sin(-.3),0,0]")
    s('ruins',"G.start('ruins');G.q.reset(-330,G.world.height(-330,930)+13,930,1.4)")
    s('men',"G.start('storm');for(let i=0;i<900;i++){G.q.p=[20,G.world.height(20,478)+1,478];G.q.v=[0,0,0];G.link.v=1;G.fly(1/60)};const e=G.all.filter(m=>m.alive)[1];G.q.reset(e.x+1.5,e.y+2.6,e.z+8,.15);G.q.q=[Math.cos(-.34),Math.sin(-.34),0,0]")
    g.evaluate("G.set.weather='gold';G.world.weather('gold');0");s('gold',"G.start('recon');G.q.reset(-60,G.world.height(-60,560)+38,560,-.2);G.q.q=[Math.cos(-.35),Math.sin(-.35),0,0]")
    b.close()
subprocess.run(['montage',*fs,'-tile','2x','-geometry','1000x562+4+4','/tmp/fin/ref.jpg'])
