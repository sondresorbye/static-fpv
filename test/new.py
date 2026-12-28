from lib import *
import json,os
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
with sync_playwright() as p:
    b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT);g.set_viewport_size({'width':1280,'height':800})
    for m in ['storm']:
        g.evaluate(f"G.toMenu();ui.brief('{m}')");g.wait_for_timeout(200);g.screenshot(path=f'/tmp/n_{m}_b.png')
        g.evaluate(f"G.set.danger=1;G.start('{m}');window.sh=0;window.D=[];"+"""window.nb=()=>{const p=G.q.p,e=G.all.filter(m=>m.alive&&!m.gone).sort((a,b)=>b.z-a.z)[0];if(!e)return bot([20,G.world.height(20,230)+12,230],{hold:60,agl:12});
bot([e.x,e.y+1,e.z],{v:22,agl:12,dive:45,vt:18})};0""")
        out=0
        for i in range(400):
            g.evaluate("(()=>{for(let i=0;i<120&&G.state==='fly';i++){nb();step();const p=G.q.p;const d=Math.min(999,...G.all.filter(m=>m.alive&&!m.gone).map(m=>Math.hypot(m.x-p[0],m.z-p[2])));if(!sh&&!G.q.dead&&G.t>9&&d<42){sh=1;return}if(G.lost&&!G.lost.seen){G.lost.seen=1;D.push(G.lost.why+(G.lost.boom?'*':''))}}})()")
            k=g.evaluate("sh")
            if k==1: shot(g,'n');os.rename('/tmp/p_n.png',f'/tmp/n_{m}_a.png');g.evaluate("sh=2;0")
            s=g.evaluate("stat()")
            if i%10==0 or s['state']!='fly':print(m,s['state'],s['res'],'t',s['t'],'droner',s['sent'],'treff',s['hits'],g.evaluate("G.obj.map(o=>o[1]()).join(' / ')+' menn '+G.men+' egne '+G.ownLost"),D if (D:=g.evaluate("D.join()")) else '')
            if s['state']!='fly':break
    b.close()
