from lib import *
import json,os
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
with sync_playwright() as p:
    b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT);g.set_viewport_size({'width':1280,'height':800})
    for m in ['storm','forest']:
        g.evaluate(f"G.toMenu();ui.brief('{m}')");g.wait_for_timeout(200);g.screenshot(path=f'/tmp/n_{m}_b.png')
        g.evaluate(f"G.set.danger=1;G.start('{m}');window.sh=0;window.D=[];"+"""window.nb=()=>{const p=G.q.p,e=(G.mid==='storm'?G.all.filter(m=>m.alive&&!m.gone).sort((a,b)=>b.z-a.z).slice(0,1):G.all.filter(m=>m.alive).sort((a,b)=>Math.hypot(a.x-p[0],a.z-p[2])-Math.hypot(b.x-p[0],b.z-p[2])))[0];if(!e)return bot([20,G.world.height(20,230)+12,230],{hold:60,agl:12});if(G.mid==='forest'){const q=G.q,w=G.world,dx=e.x-p[0],dz=e.z-p[2],D=Math.hypot(dx,dz),h0=Math.atan2(dx,-dz);let best=null;for(let a=-.9;a<=.9;a+=.09){let c=Math.abs(a)*9;for(let s=2;s<Math.min(D-1,32);s+=1.2){const x=p[0]+Math.sin(h0+a)*s,z=p[2]-Math.cos(h0+a)*s;for(const t of w.trunks.get(x,z)||[]){if(t.h<1)continue;const d=Math.hypot(t.x-x,t.z-z);if(d<1.3+t.r)c+=(34-s)*(1.6-d);}}if(!best||c<best.c)best={c,a};}const s=Math.min(D,30);const near=D<13;return bot(near?[e.x,e.y+1,e.z]:[p[0]+Math.sin(h0+best.a)*s,e.y+1,p[2]-Math.cos(h0+best.a)*s],{v:17,agl:2.8,dive:near?14:.01,vt:15});}
bot([e.x,e.y+1,e.z],{v:22,agl:G.mid==='storm'?12:3.2,dive:G.mid==='storm'?45:14,vt:18})};0""")
        out=0
        for i in range(400):
            g.evaluate("(()=>{for(let i=0;i<120&&G.state==='fly';i++){nb();step();const p=G.q.p;const d=Math.min(999,...G.all.filter(m=>m.alive&&!m.gone).map(m=>Math.hypot(m.x-p[0],m.z-p[2])));if(!sh&&!G.q.dead&&G.t>9&&d<(G.mid==='storm'?42:32)){sh=1;return}if(G.lost&&!G.lost.seen){G.lost.seen=1;D.push(G.lost.why+(G.lost.boom?'*':''))}}})()")
            k=g.evaluate("sh")
            if k==1: shot(g,'n');os.rename('/tmp/p_n.png',f'/tmp/n_{m}_a.png');g.evaluate("sh=2;0")
            s=g.evaluate("stat()")
            if i%10==0 or s['state']!='fly':print(m,s['state'],s['res'],'t',s['t'],'droner',s['sent'],'treff',s['hits'],g.evaluate("G.obj.map(o=>o[1]()).join(' / ')+' menn '+G.men+' egne '+G.ownLost"),D if (D:=g.evaluate("D.join()")) else '')
            if s['state']!='fly':break
    # inside the forest
    g.evaluate("G.start('forest');for(let i=0;i<900&&!(G.q.p[2]<350&&G.q.p[2]>200);i++){nb();step();if(G.lost)G.lost.t=9}");shot(g,'n');os.rename('/tmp/p_n.png','/tmp/n_in.png')
    # climbing above the trees
    g.evaluate("G.start('forest');G.q.p=[600,G.world.height(600,250)+22,250];0");print('høyt:',g.evaluate("(()=>{let n=0;P.axes=[0,0,-.45,0,0,0,0,0];G.set.mode='assist';P.axes[2]=.1;while(!G.lost&&n<900){step();n++;if(n===80){G.draw(.06);}}return (n/60).toFixed(1)+' s '+(G.lost&&G.lost.why)+' egl '+G.agl.toFixed(0)})()"))
    b.close()
