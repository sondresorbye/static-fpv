from lib import *
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
import json
with sync_playwright() as p:
    b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT)
    g.evaluate("G.start('storm');G.set.danger=1;window.hunt=()=>{const a=G.all.filter(m=>m.alive&&!m.gone).sort((a,b)=>b.z-a.z)[0],b=a||{x:20,y:G.world.height(20,230)+11,z:230};bot([b.x,b.y+1,b.z],a?{v:22,agl:12,dive:45}:{hold:60,agl:12})};for(let i=0;i<20000&&G.state==='fly';i++){hunt();step()};0");print('storm, normal enemy:',g.evaluate("JSON.stringify(stat())"))
    g.wait_for_timeout(100);g.screenshot(path='/tmp/s_debrief.png');g.click('#d-menu')
    # views
    g.evaluate("G.start('free','five');G.set.danger=0;const y=G.world.height(-200,730);G.q.p=[-196,y+5.6,726];G.q.v=[-6,0,-8];G.q.q=[.93,-.1,.3,.05];G.fly(.002);G.set.video=1;0");shot(g,'x');g.evaluate("0");import os;os.rename('/tmp/p_x.png','/tmp/s_digital.png')
    g.evaluate("G.chase=true;G.fly(.002);0");shot(g,'x');os.rename('/tmp/p_x.png','/tmp/s_chase.png');g.evaluate("G.chase=false;G.link.v=.22;G.link.t=9;const L=G.link.update;G.link.update=()=>{};G.camera(.01);0");shot(g,'x');os.rename('/tmp/p_x.png','/tmp/s_digbad.png')
    g.evaluate("G.set.video=0;G.link.v=.4;G.world.weather('gold');0");shot(g,'x');os.rename('/tmp/p_x.png','/tmp/s_gold.png')
    g.evaluate("G.pause();G.set.weather='gray';G.world.weather('gray')");g.click('#pause [data-go=settings]');g.evaluate("G.draw(.06)");g.screenshot(path='/tmp/s_set.png')
    g.fill("#s-rb tr:nth-child(1) td:nth-child(3) input","800");g.select_option("[data-set=weather]","fog");print('lagret:',g.evaluate("localStorage.getItem('frontlinje.set')")[:300]);g.click('#settings [data-go=back]');print('tilbake til',g.evaluate("ui.cur"));g.click('#p-resume');print(g.evaluate("G.state+' roll maks '+G.q.rates.roll[1]"))
    g.reload();g.wait_for_function('window.ready');print('etter omlasting:',g.evaluate("G.set.rates.five.roll+' '+G.set.weather+' best '+localStorage.getItem('frontlinje.rapport.storm')"));g.evaluate("localStorage.clear()");b.close()
    # the real loop, keyboard only, no stand-ins
    b,g=page(p,900,560,test=False);g.click("[data-id=free]");g.click('#b-start');g.keyboard.down('w');g.wait_for_timeout(5000);g.keyboard.up('w');a=g.evaluate("[G.state,G.mode,G.q.armed,G.q.p[1]-G.world.height(G.q.p[0],G.q.p[2]),G.q.eff,G.link.v,G.t,G.fpsA]");print('tastatur',json.dumps(a));g.keyboard.down('ArrowUp');g.wait_for_timeout(4000);g.keyboard.up('ArrowUp');print('fart',g.evaluate("G.q.speed+' '+G.q.p+' lyd '+G.snd.x.state"));g.keyboard.press('Escape');g.wait_for_timeout(1500);print(g.evaluate("G.state+' '+ui.cur"));g.keyboard.press('Escape');g.wait_for_timeout(1500);print(g.evaluate("G.state"));b.close()
