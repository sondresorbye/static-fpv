from lib import *
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
import subprocess,os
os.makedirs('/tmp/noise',exist_ok=True)
with sync_playwright() as p:
    b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT);fs=[]
    def views(tag,an):
        g.evaluate(f"G.set.noise={an};0");g.evaluate("G.draw(.06);G.draw(.06);ui.tick(.3)");f=f'/tmp/noise/{tag}_{an}.png';g.screenshot(path=f);fs.append(f)
    g.evaluate("G.start('free');G.set.danger=0;const m=G.units.man(585,300);m.s='aim';m.t=9;G.q.p=[m.x+1,m.y+2.2,m.z+9];G.q.v=[0,0,-6];G.q.armed=true;G.flown=5;G.fly(.004);0")
    for a in [0.3,1,1.7]:views('forest',a)
    g.evaluate("G.start('storm');G.set.danger=0;for(let i=0;i<900;i++){G.t+=1/60;G.m.tick(G,1/60);G.units.update(1/60,{active:false,p:[0,0,0],v:[0,0,0]})}const e=G.all[0];G.q.p=[e.x+3,e.y+9,e.z+26];G.q.v=[0,0,-14];G.q.armed=true;G.flown=5;G.fly(.004);0")
    for a in [0.3,1,1.7]:views('storm',a)
    b.close()
subprocess.run(['montage',*fs,'-tile','3x','-geometry','1000x+4+4','/tmp/noise/all.jpg'])
