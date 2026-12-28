from lib import *
import sys
SH={ 'village':"[60,16,-250],[0,4,-350]", 'trench':"[-20,4,-22],[10,0,-46]",'bando':"[-190,14,738],[-230,8,700]",'gates':"[180,6,790],[260,2,740]",'silo':"[340,14,-370],[390,9,-430]",'wood':"[-560,3,-300],[-610,6,-400]",'depot':"[400,8,-810],[430,2,-840]",'base':"[44,4,880],[30,1,860]"}
pick=sys.argv[1:] or list(SH)
with sync_playwright() as p:
    b,g=page(p,1100,640)
    g.evaluate("document.querySelector('#ui').hidden=true;window.look=(a,b,f=0.6)=>{const c=G.cam,w=G.world;G.state='x';c.position.set(a[0],w.height(a[0],a[2])+a[1],a[2]);c.lookAt(b[0],w.height(b[0],b[2])+b[1],b[2]);w.update(.02,c.position);G.fx.update(.02,c.position);G.m=null;G.post.u.expo.value=w.exposure;G.draw=G.draw;const s=G.state;G.state='menu2';const u=G.post.u;u.mode.value=2;u.osdA.value=0;G.post.size(innerWidth,innerHeight);G.post.render(G.scene,c,f,0);};0")
    for k in pick:
        g.evaluate(f"look({SH[k]})");g.screenshot(path=f'/tmp/l_{k}.png')
    b.close()
import subprocess
fs=[f'/tmp/l_{k}.png' for k in pick];subprocess.run(['montage',*fs,'-tile','2x','-geometry','880x+4+4','/tmp/look.jpg'])
