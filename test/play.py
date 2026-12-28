from lib import *
import sys,json
exec(open('radio.py').read().split('ok=lambda')[0].split('from lib import *')[1])
BOT="""
G.set.mode='angle';G.snd.start=()=>{};P.on=true;P.axes=[0,0,-1,0,0,0,0,0];G.input.poll();
const cl=(v,a,b)=>v<a?a:v>b?b:v;window.IT=0;window.trace=[];
// Flies like a person: stick values only, through the simulated radio.
window.bot=(tg,o={})=>{const q=G.q,w=G.world;const dx=tg[0]-q.p[0],dz=tg[2]-q.p[2],d=Math.hypot(dx,dz);const f=q.rotate(0,0,-1,[]);const hd=Math.atan2(f[0],-f[2]),want=Math.atan2(dx,-dz);let e=Math.atan2(Math.sin(want-hd),Math.cos(want-hd));
 const ahead=Math.max(...[0,15,30,50,75].map(s=>w.height(q.p[0]+Math.sin(hd)*s,q.p[2]-Math.cos(hd)*s)));const agl=o.agl||22;const term=d<(o.dive||38);const ty=term?tg[1]:Math.max(ahead+agl,0);const vf=q.v[0]*Math.sin(hd)-q.v[2]*Math.cos(hd),vs=q.v[0]*Math.cos(hd)+q.v[2]*Math.sin(hd);const ws=o.hold&&d<o.hold?0:term&&!o.hold?17:Math.min(o.v||24,6+d*.4);
 const pit=cl((ws-vf)*.09+(ws>5?.25:0),-.7,.8),rol=cl(-vs*.11,-.6,.6);const tilt=q.rotate(0,1,0,[])[1];const vy=term&&!o.hold?(tg[1]-q.p[1])/Math.max(.3,d/Math.max(6,vf)):cl((ty-q.p[1])*.8,-9,9);window.vi=cl((window.vi||0)+(vy-q.v[1])*.0006,-.2,.25);const t=cl((q.hover/Math.max(.5,tilt))+(vy-q.v[1])*.05+window.vi,0,1);
 P.axes=[rol,pit,(!q.armed&&!q.dead&&!G.link.failsafe?0:t)*2-1,cl(e*1.1,-.6,.6),0,0,0,0];};
window.step=()=>{G.input.poll();G.fly(1/60);G.world.time+=1/60;G.fx.update(1/60,G.cam.position)};
window.stat=()=>({state:G.state,res:G.result,t:Math.round(G.t),sent:G.sent,hits:G.hits,left:G.left,score:G.score,p:G.q.p.map(Math.round),lq:+G.link.c.toFixed(2),v:+G.link.v.toFixed(2),mah:Math.round(G.q.used*1000),why:G.lost&&G.lost.why});0
"""
def shot(g,n): g.evaluate("G.draw(.06);G.draw(.06);ui.tick(.3)");g.screenshot(path=f'/tmp/p_{n}.png')
with sync_playwright() as p:
    T0=time.time();b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT)
    # recon
    g.evaluate("G.start('recon');G.set.danger=.5")
    g.evaluate("""window.go=(n,fn)=>{for(let i=0;i<n&&G.state==='fly';i++){fn();step();}};
    window.recon=()=>{const m=G.marks.filter(m=>!m.marked).sort((a,b)=>Math.hypot(a.x-G.q.p[0],a.z-G.q.p[2])-Math.hypot(b.x-G.q.p[0],b.z-G.q.p[2]))[0];if(m){bot([m.x,m.y+18,m.z],{hold:75,agl:42,v:26,dive:80})}else bot([G.base.x,G.world.height(G.base.x,G.base.z)+9,G.base.z],{hold:30,dive:40,v:26})};0""")
    for i in range(12):
        g.evaluate("go(1200,recon)");s=g.evaluate("stat()");print(round(time.time()-T0),'recon',json.dumps(s),g.evaluate("G.marks.map(m=>+!!m.marked).join('')"))
        if i==1: shot(g,'recon')
        if s['state']!='fly':break
    # convoy
    g.evaluate("G.start('convoy');G.set.danger=.5;0")
    g.evaluate("window.conv=()=>{const a=G.trucks.filter(t=>t.alive).sort((a,b)=>b.z-a.z)[0];if(a)bot([a.x+Math.sin(a.yaw)*a.v*(Math.hypot(a.x-G.q.p[0],a.z-G.q.p[2])/20),a.y+1.6,a.z+Math.cos(a.yaw)*a.v*(Math.hypot(a.x-G.q.p[0],a.z-G.q.p[2])/20)],{v:25,agl:16,dive:55})};0")
    did=False
    for i in range(80):
        g.evaluate("go(120,()=>{if(!window.near&&!G.q.dead){const t=G.trucks.find(t=>t.alive);const d=Math.min(...G.trucks.filter(t=>t.alive).map(t=>Math.hypot(t.x-G.q.p[0],t.z-G.q.p[2])));if(d<30){window.near=1;G.draw(.06);}}conv()})") if False else g.evaluate("(()=>{for(let i=0;i<120&&G.state==='fly';i++){conv();step();const d=Math.min(999,...G.trucks.filter(t=>t.alive).map(t=>Math.hypot(t.x-G.q.p[0],t.z-G.q.p[2])));if(!window.sh1&&d<26&&!G.q.dead){window.sh1=1;return}if(window.sh1===1&&G.obsOn&&G.lost.t>1){window.sh1=2;return}}})()")
        k=g.evaluate("window.sh1||0")
        if k==1 and did is False: shot(g,'dive');did=1
        if k==2 and did==1: shot(g,'obs');did=2
        s=g.evaluate("stat()")
        if i%8==0 or s['state']!='fly':print(round(time.time()-T0),'konvoi',json.dumps(s),g.evaluate("G.obj.map(o=>o[1]()).join(' / ')"))
        if s['state']!='fly':break
    # jammer
    g.evaluate("G.start('jammer');G.set.danger=.5;window.sh1=0;window.jm=()=>{const u=G.jam.alive?G.jam:G.tank;bot([u.x,u.y+(u===G.tank?2.2:2),u.z],{v:25,agl:12,dive:50,vt:26})};0");did=False
    for i in range(80):
        g.evaluate("(()=>{for(let i=0;i<120&&G.state==='fly';i++){jm();step();if(!window.sh1&&G.jam.alive&&Math.hypot(G.jam.x-G.q.p[0],G.jam.z-G.q.p[2])<120&&!G.q.dead){window.sh1=1;return}}})()")
        if g.evaluate("window.sh1") and not did: shot(g,'jam');did=1
        s=g.evaluate("stat()")
        if i%6==0 or s['state']!='fly':print(round(time.time()-T0),'jammer',json.dumps(s))
        if s['state']!='fly':break
    g.wait_for_timeout(200);g.screenshot(path='/tmp/p_debrief.png');b.close()
