# The Front Line is lost: the camera in the trench, MISSION FAILED, and the way back in. python3 trench.py [film] => /tmp/p-stakes/trench.mp4
import sys;ARG=sys.argv[1:];sys.argv=['x']
from lib import *
import all as W,glob,os,subprocess
D='/tmp/p-stakes/trench/';os.makedirs(D,exist_ok=True)
for f in glob.glob(D+'*'):os.remove(f)
FILM='film' in ARG
with sync_playwright() as p:
    b,g=W.ready(p,danger=1);g.set_viewport_size({'width':1280,'height':744})
    g.evaluate("G.ops.stake.film=true;G.start('front');G.input.poll=()=>{};for(let i=0;i<60*20;i++)G.fly(1/60);G.ops.stake.finish('You failed to hold the trench.');for(let i=0;i<200&&!G.ops.stake.seq;i++)G.fly(1/60);0")
    N=int(5.2*30)
    for i in range(N):
        g.evaluate("(()=>{const d=1/30;G.fly(d);const k=d*G.ops.stake.rate;G.world.update(k,G.cam.position);G.fx.update(k,G.cam.position);G.osd.k=0;G.draw(d);ui.tick(d)})()")
        if FILM or i%9==0:g.screenshot(path=f'{D}{i:03}.jpg',type='jpeg',quality=88)
    print('calls',g.evaluate("G.r.info.render.calls"),'text',g.evaluate("document.querySelector('#fail').innerText"))
    g.evaluate("G.ops.stake.seq.go=true;for(let i=0;i<30;i++)G.fly(1/60);0")
    print('again:',g.evaluate("[G.state,G.mid,G.t.toFixed(1),!!G.ops.stake.fin,!!G.ops.stake.seq,document.querySelector('#hud').hidden,document.querySelector('#fail').hidden,G.front.k.toFixed(1)].join(' ')"));b.close()
if FILM:subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',D+'%03d.jpg','-pix_fmt','yuv420p','-crf','20','/tmp/p-stakes/trench.mp4'],check=True)
