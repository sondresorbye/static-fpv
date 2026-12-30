# Close-ups of the soldiers. python3 soldier_look.py [poses|run|walk|fall|far|lod|trench ...] -> /tmp/soldier/*.png
from lib import *
import sys,os
OUT='/tmp/soldier/';os.makedirs(OUT,exist_ok=True)
JS="""document.querySelector('#ui').hidden=true;G.state='x';G.world.weather('wind');if(G.world.grassMesh)G.world.grassMesh.visible=false;
window.S=G.units.soldiers;window.C0=[%s];window.men=[];window.FAR={active:true,p:[C0[0]+3,G.world.height(C0[0],C0[1])+22,C0[1]+30],v:[0,0,0]};
window.mk=(x,z,o={})=>{const m={x:C0[0]+x,z:C0[1]+z,yaw:o.yaw||0,alive:true,own:o.own||0,s:o.s||'idle',pose:o.s||'idle',burst:0,trench:o.trench,v:o.v||0};m.y=G.world.height(m.x,m.z);men.push(m);S.men=men;S.init(m);Object.assign(m.A,o.A||{});return m};
window.adv=(t,dt=1/60)=>{for(let i=0;i<Math.round(t/dt);i++){for(const m of men)if(m.v&&m.alive){m.x+=Math.sin(m.yaw)*m.v*dt;m.z+=Math.cos(m.yaw)*m.v*dt;m.y=G.world.height(m.x,m.z);}S.update(men,dt,FAR);S.draw(G.cam);}};
window.clr=()=>{men=[];S.men=men;S.boom=null};
window.look=(a,b,f=0.3)=>{const c=G.cam,w=G.world,h=(x,z)=>w.height(C0[0]+x,C0[1]+z);c.position.set(C0[0]+a[0],h(b[0],b[2])+a[1],C0[1]+a[2]);c.lookAt(C0[0]+b[0],h(b[0],b[2])+b[1],C0[1]+b[2]);w.update(.02,c.position);const u=G.post.u;u.expo.value=w.exposure;u.mode.value=2;u.q.value=1;u.hit.value=0;u.osdA.value=0;u.dark.value=0;G.post.size(innerWidth,innerHeight);G.post.render(G.scene,c,f,0);};
S.all=true;0"""
SPOT=os.environ.get('SPOT','6,622')
def sheet(fs,out,tile): subprocess.run(['montage',*fs,'-tile',tile,'-geometry','+3+3',out])
import subprocess
pick=sys.argv[1:] or ['poses','run','walk','fall','far','lod']
with sync_playwright() as p:
    b,g=page(p,1200,700);g.evaluate(JS%SPOT)
    def snap(n,cam): g.evaluate(f"look({cam});0");g.screenshot(path=OUT+n+'.png');return OUT+n+'.png'
    if 'poses' in pick:
        g.evaluate("clr();['idle','idle','aim','prone','run','run'].forEach((s,i)=>mk(-3.5+i*1.4,0,{s,own:i%2,A:{k1:[.2,.8,.3,.3,.8,.3][i],k3:i==5?.9:.1,opt:[1|4,2|8,1|8|16,1,2|32,1|16][i],look:0}}));men[4].v=men[5].v=.0;adv(.6);0")
        g.evaluate("men[4].v=4.2;men[5].v=5.4;men[4].z-=4.2;men[5].z-=5.4;for(const m of men.slice(4)){m.A.x=m.x;m.A.z=m.z;m.A.v=m.v}adv(1);0")
        snap('p_front',"[0,1.5,6.4],[0,.9,0],.62");snap('p_side',"[-7.5,1.5,3.2],[-.5,.9,0],.5");snap('p_drone',"[1.5,5.2,5.5],[0,.7,0],.6");snap('p_back',"[0.8,1.9,-6],[0,.9,0],.62")
    if 'close' in pick:
        for i,(s,o) in enumerate([('idle',{}),('aim',{}),('prone',{}),('cower',{})]):
            g.evaluate(f"clr();mk(0,0,{{s:'{s}',own:{i%2},A:{{k1:.3,k3:.1,opt:{[5,10,17,1][i]},h:1}}}});adv(.8);0")
            y=.95 if i<2 else .35
            sheet([snap(f'c{i}{k}',f"{c},[0,{y},0],{f}") for k,(c,f) in enumerate([("[0.8,1.5,3.4]",.42),("[3.5,1.4,.3]",.42),("[-2.4,1.6,-2.4]",.42),("[1.2,3.4,2.4]",.36)])],OUT+f'close_{s}.jpg','2x')
        g.evaluate("clr();mk(0,0,{A:{k1:.3,opt:4,h:1,seed:.9,look:0,lookT:99,lookW:0}});mk(1,0,{own:1,A:{k1:.8,opt:8|32,h:1,seed:.21,look:0,lookT:99,lookW:0}});adv(.5);0")
        snap('face',"[.45,1.75,1.9],[.5,1.5,0],.42");snap('boots',"[.9,.8,1.9],[.5,.35,0],.42")
    if 'reload' in pick: # five moments of it, from in front and from the side
        fs=[]
        for c in ["[1.0,1.3,2.6],[0,.8,0],.33","[2.7,1.2,.6],[0,.8,0],.33"]:
            for i in range(5): g.evaluate(f"clr();mk(0,0,{{s:'reload',A:{{k1:0,k3:.1,opt:5,h:1}}}});adv({1.2+i*.235});0");fs.append(snap(f'r{len(fs)}',c))
        sheet(fs,OUT+'reload.jpg','5x')
    for nm,v,k3 in [('run',4.0,.1),('sprint',5.6,.9),('walk',1.3,.1)]:
        if nm in pick:
            n=8
            g.evaluate(f"clr();for(let i=0;i<{n};i++)mk((i-3.5)*1.15,0,{{s:'run',v:{v},own:i%2,A:{{k1:.3,k2:.3,k3:{k3},g:0,v:{v},h:1,opt:1,look:0,lookT:99,lookW:0}}}});adv(.5);for(const m of men){{m.A.g=men.indexOf(m)/8;m.x=C0[0]+0;m.z=C0[1]+(men.indexOf(m)-3.5)*1.55;m.y=G.world.height(m.x,m.z);m.A.x=m.x;m.A.z=m.z;m.A.v={v}}}S.update(men,0,FAR);0")
            snap(nm+'_side',"[-14,1.2,0],[0,.8,0],.45")
            g.evaluate("for(const m of men){const i=men.indexOf(m);m.x=C0[0]+(i-3.5)*1.2;m.z=C0[1];m.y=G.world.height(m.x,m.z);m.A.x=m.x;m.A.z=m.z}S.update(men,0,FAR);0")
            snap(nm+'_front',"[0,1.6,10],[0,.8,0],.47")
    if 'fall' in pick:
        for d in range(4):
            g.evaluate(f"clr();[0,.08,.17,.3,.42,.54,.64,1.7].forEach((t,i)=>{{const m=mk((i-3.5)*1.5,0,{{s:'idle',own:i%2,A:{{k1:.3+.05*i,k2:.6,h:1,opt:i%2?1:2}}}});m.T=t}});adv(.4);S.fall=(m,A)=>{{A.die={d};A.px=0;A.pz=0;A.dt=0;A.S.set(A.P);A.turnTo=0}};const K=men;for(const m of K){{m.alive=false;men=[m];adv(m.T,m.T<.1?.02:.01)}}men=K;S.update(men,0,FAR);0")
            snap(f'fall{d}',"[-2.5,2.6,9],[0,.5,0],.5")
        sheet([OUT+f'fall{d}.png' for d in range(4)],OUT+'fall.jpg','2x')
    if 'blend' in pick:
        # run to prone, prone to run, run to aim: one man at eight moments
        for n,a,z in [('down','run','prone'),('up','prone','run'),('aim','run','aim')]:
            g.evaluate(f"clr();[0,.07,.14,.21,.28,.35,.42,.6].forEach((t,i)=>{{const m=mk(0,0,{{s:'{a}',v:'{a}'=='run'?4:0,own:i%2,A:{{k1:.3,k2:.5,k3:.1,h:1,g:.1,opt:1}}}});m.T=t}});adv(.7);const K=men;for(const m of K){{men=[m];m.s=m.pose='{z}';m.v='{z}'=='run'?4:0;adv(m.T,.01)}}men=K;men.forEach((m,i)=>{{m.x=C0[0]+(i-3.5)*1.5;m.z=C0[1];m.y=G.world.height(m.x,m.z);m.A.x=m.x;m.A.z=m.z}});S.update(men,0,FAR);0")
            snap('blend_'+n,"[-3.5,2.2,9.5],[0,.6,0],.5")
        g.evaluate("clr();FAR.p=[C0[0],G.world.height(C0[0],C0[1])+14,C0[1]+4];[0,.8,1.6].forEach((x,i)=>mk(x*1.6-2,0,{s:'aim',own:i%2,A:{k1:.3,opt:2,h:1}}));adv(1);0")
        snap('aim_up',"[3.6,1.6,3.6],[-.4,1,0],.42")
    if 'lod' in pick:
        g.evaluate("clr();for(let i=0;i<6;i++)mk((i-2.5)*1.3,0,{s:i<3?'idle':'aim',own:i%2,A:{k1:.3,opt:1|4}});adv(.5);0")
        fs=[]
        for l in range(3): g.evaluate(f"S.lod={l};0");fs.append(snap(f'lod{l}',"[1,2,7],[0,.9,0],.5"))
        g.evaluate("S.lod=undefined;0");sheet(fs,OUT+'lod.jpg','1x')
        print('trekanter per LOD',g.evaluate("S.mesh.map(m=>m.geometry.index.count/3)"),'punkter',g.evaluate("S.mesh.map(m=>m.geometry.attributes.position.count)"))
    if 'far' in pick:
        # the real video picture, analogue, from 40 and 70 m
        g.evaluate("if(G.world.grassMesh)G.world.grassMesh.visible=true;clr();for(let i=0;i<14;i++)mk((i%7-3)*2.6+(i>6?1:0),i>6?-4:0,{s:i%3?'run':'aim',v:i%3?4:0,own:i>6?1:0,yaw:i>6?3.14:0});adv(.6);0")
        for d,h in [(20,8),(40,16),(70,24)]:
            g.evaluate(f"{{const c=G.cam,w=G.world,x=C0[0],z=C0[1];c.position.set(x+4,w.height(x,z)+{h},z+{d});c.lookAt(x,w.height(x,z)+1,z);w.update(.02,c.position);const u=G.post.u;u.expo.value=w.exposure;u.mode.value=0;u.q.value=.95;u.osdA.value=0;G.post.size(innerWidth,innerHeight);G.post.render(G.scene,c,1.22,1);}}0")
            g.screenshot(path=OUT+f'far{d}.png')
        print('tegnekall/trekanter',g.evaluate("[S.mesh.map(m=>m.count)]"))
    b.close()
