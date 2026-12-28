# The grenade drone: how close the drops land to the mark, and whole rounds flown by the bot. python3 bomber.py [rules] [mark] [storm] [supply] [convoy] [forest]
# RUNS=5 flies more rounds, WEAVE=1 lets the pilot weave on the way in and home and break away from missiles, as a player under fire would
from lib import *
import json,os,sys
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
BOT=BOT.replace('Math.max(ahead+agl,0)','(ahead+agl)') # the forest's launch point lies below zero
what=sys.argv[1:] or ['rules','mark','storm','supply']
os.makedirs('/tmp/bo',exist_ok=True)
def sh(g,n):
    g.evaluate("G.draw(.06);G.draw(.06);ui.tick(.3)");g.screenshot(path=f'/tmp/bo/{n}.png')
# puts the drone in level flight, yaw as in the game (0 is towards the enemy)
PUT="""window.put=(x,z,h,v,yaw=0,vy=0)=>{const q=G.q;q.p=[x,G.world.height(x,z)+h,z];q.v=[-Math.sin(yaw)*v,vy,-Math.cos(yaw)*v];const a=-v*.018,c=Math.cos(a/2),s=Math.sin(a/2),C=Math.cos(yaw/2),S=Math.sin(yaw/2);q.q=[C*c,C*s,S*c,-S*s];q.w=[0,0,0];q.armed=true;G.bomb.vS=q.v.slice()};0"""
PILOT="""
// Flies like a careful player: towards the target at a steady speed, lets go when the mark is on it, home when empty or hurt.
window.pilot=(pick,o={})=>{const B=G.bomb,q=G.q,p=q.p;window.S=window.S||{};if(q.dead){S.go=null;return bot([p[0],p[1],p[2]],{hold:50})}
 const a=B.near(),need=!B.n||(G.threats.hits>=4&&a.d<250)||q.vbat/q.f.cells<3.5;if(need)S.home=1;if(B.n===4&&!B.worn)S.home=0;
 if(S.home){S.far=a.d>60;return bot([a.x,a.y+3,a.z],{hold:3,v:a.d<70?Math.min(13,Math.max(3,a.d*.3)):28,agl:a.d<60?3.2:9,dive:.01})}
 const t=pick();if(!t)return bot([a.x,a.y+14,a.z-60],{hold:40,agl:14});
 const h=B.hit&&B.hit.p,T=B.hit?B.hit.t:2,x=t.x+(t.vx||0)*T,z=t.z+(t.vz||0)*T,D=Math.hypot(x-p[0],z-p[2]);
 S.cd=(S.cd||0)-1/60;
 if(h&&S.cd<0&&Math.hypot(h[0]-x,h[2]-z)<(t.r||2.2)){G.input.edge.KeyE=1;S.cd=t.wait||.5;S.n=(S.n||0)+1}
 if(!S.go||D>26||S.t!==t.id){S.go=[(x-p[0])/D,(z-p[2])/D];S.t=t.id}
 else if(D<8&&((x-p[0])*S.go[0]+(z-p[2])*S.go[1])<0)S.out=1.6;
 if((S.out=(S.out||0)-1/60)>0)return bot([p[0]+S.go[0]*90,0,p[2]+S.go[1]*90],{v:o.v||14,agl:o.agl||15,dive:.01});
 const far=D>70;S.far=D>30;bot([x+S.go[0]*60,0,z+S.go[1]*60],{v:far?24:o.v||13,agl:o.agl||15,dive:.01})};
window.V=m=>({vx:m.pose==='run'?Math.sin(m.yaw)*m.sp:0,vz:m.pose==='run'?Math.cos(m.yaw)*m.sp:0});
window.aims={
 storm:()=>{const A=G.all.filter(m=>m.alive&&!m.gone&&m.z<405);let b=null,bs=-1;for(const m of A){const n=A.filter(q=>Math.hypot(q.x-m.x,q.z-m.z)<4.5),s=n.length*22+m.z-Math.hypot(m.x-G.q.p[0],m.z-G.q.p[2])*.25;if(s>bs){bs=s;b=[m,n]}}if(!b)return null;const n=b[1].length;return {id:b[0].g,x:b[1].reduce((s,m)=>s+m.x,0)/n,z:b[1].reduce((s,m)=>s+m.z,0)/n,...V(b[0]),r:3,wait:.9}},
 supply:()=>{const v=G.goals.filter(v=>v.alive).sort((a,b)=>Math.hypot(a.x-G.q.p[0],a.z-G.q.p[2])-Math.hypot(b.x-G.q.p[0],b.z-G.q.p[2]))[0];if(!v)return null;if(v.roof){const S=G.store;return {id:v.tag,x:S.x,z:S.z,r:1.5,wait:2.2}}return {id:v.tag+v.x,x:v.x,z:v.z,r:1.8,wait:2.2}},
 convoy:()=>{const v=G.trucks.filter(v=>v.alive).sort((a,b)=>b.z-a.z)[0];return v&&{id:v.z>0?1:2,x:v.x,z:v.z,vx:Math.sin(v.yaw)*v.v,vz:Math.cos(v.yaw)*v.v,r:1.6,wait:.35}},
 forest:()=>{const p=G.q.p,m=G.all.filter(m=>m.alive).sort((a,b)=>Math.hypot(a.x-p[0],a.z-p[2])-Math.hypot(b.x-p[0],b.z-p[2]))[0];return m&&{id:1,x:m.x,z:m.z,...V(m),r:2.4,wait:.6}}};0"""
with sync_playwright() as p:
    b,g=page(p,1440,800,init=MOCK);g.evaluate(BOT);g.evaluate(PUT);g.evaluate(PILOT)
    g.evaluate("""{const S={x:95,z:-112,yaw:.25,hole:[-.6,.3]},c=Math.cos(S.yaw),s=Math.sin(S.yaw);G.store={x:S.x+S.hole[0]*c+S.hole[1]*s,z:S.z-S.hole[0]*s+S.hole[1]*c}};0""")
    if 'rules' in what:
        ok=lambda n,c,x='':print(('OK   ' if c else 'FEIL ')+n,x)
        g.evaluate("window.f=(n=1)=>{for(let i=0;i<n;i++)step()};window.fresh=(x=100,z=260,h=20)=>{G.start('supply');G.set.danger=0;f(3);put(x,z,h,0);f(12)};G.set.mode='assist';P.on=false;G.input.poll();0")
        g.evaluate("fresh()");g.keyboard.press('e');g.evaluate("f(14)");a=g.evaluate("G.bomb.n");g.mouse.click(700,300);g.evaluate("f(2)");ok('E og museknapp slipper én hver',a==3 and g.evaluate("G.bomb.n")==2)
        ok('vekten synker',abs(g.evaluate("G.q.f.mass")-1.25)<.001,g.evaluate("G.q.f.mass"))
        for mom,want in [(False,2),(True,3)]:
            r=g.evaluate("(mom)=>{P.on=true;P.axes=[0,0,-1,0,0,0,0,0];P.buttons.fill(0);G.input.poll();G.input.cal={...G.input.cal,drop:{k:'b',i:6,on:1,off:0,mom}};fresh();P.buttons[6]=1;f(14);P.buttons[6]=0;f(14);return G.bomb.n}",mom);ok('bryter på og av, '+('fjærende' if mom else 'to stillinger'),r==want,r)
        ok('gammel kalibrering uten slipp-bryter',g.evaluate("(()=>{const c=G.input.cal;delete c.drop;fresh();f(20);return G.bomb.n===4&&G.input.read(.01).drop===null})()"))
        g.evaluate("P.on=false;G.input.poll();G.set.mode='assist';0")
        ok('sperret over ladeplassen',g.evaluate("(()=>{fresh(66,152,5);G.input.edge.KeyE=1;f(3);return G.bomb.n===4})()"))
        # home again: grenades, motors, battery and the event
        print('hjem:',g.evaluate("(()=>{fresh();let h=0;G.bus.on('home',()=>h++);G.bomb.load(0);G.q.eff[1]=.5;G.q.used=1.2;G.threats.hits=2;const m=G.bomb.targets(G.m.targets(G)).filter(t=>t.main).map(t=>t.label).join();put(64,153,3,1);const t=G.t;while(!h&&G.t-t<9)f();return JSON.stringify({merke:m,n:G.bomb.n,eff:G.q.eff,brukt:+G.q.used.toFixed(3),truffet:G.threats.hits,hendelser:h,sekunder:+(G.t-t).toFixed(2)})})()"))
        # straight down on things: what a trench and a roof mean
        R="(()=>{fresh(100,-300);G.units.clear();G.bomb.live=[];const e=[];G.bus.h={};G.bus.on('kill',k=>e.push(k));%s;f(1);const o=%s;G.bomb.bang([o[0],o[1],o[2]],null,{o:G.bomb.pool[0],v:[0,-9,0]});return JSON.stringify(e.map(k=>[k.what,k.n,k.points,k.window,k.trench]))})()"
        TR="const L=G.world.enemyLine[20],M=G.world.enemyLine[21],Y=(x,z)=>G.world.height(x,z)+.1;for(let i=0;i<3;i++)G.units.man(L[0]+(M[0]-L[0])*i*.2,L[1]+(M[1]-L[1])*i*.2,{trench:1})"
        print('i graven:',g.evaluate(R%(TR,"[L[0],Y(L[0],L[1]),L[1]]")),' ved siden av:',g.evaluate(R%(TR,"[L[0]+2,Y(L[0]+2,L[1]+4),L[1]+4]")))
        ST="const S=G.store,H=G.world.height(S.x,S.z);for(let i=0;i<3;i++)G.units.man(S.x+i*.8-.8,S.z+.5,{floor:H-.04,room:1})"
        print('gjennom hullet:',g.evaluate(R%(ST,"[S.x,H+.1,S.z]")),' på taket:',g.evaluate(R%(ST,"[S.x+3.6,H+3.4,S.z]")))
        print('treff rett på til det er ødelagt:',g.evaluate("(()=>{const o={};for(const t of ['crates','flatbed','mortar','truck','uaz','ifv','tank']){fresh(100,-300);G.units.clear();const u=G.units.vehicle(t,-20,-230,0);let n=0;while(u.alive&&n<20){n++;G.bomb.bang([u.x,u.y+u.d.size[1],u.z],{u,h:9},{o:G.bomb.pool[0],v:[0,-9,0]})}o[t]=n}return JSON.stringify(o)})()"))
        r=g.evaluate("(()=>{G.start('storm','bomber');G.start(G.mid,G.frame);const a=G.frame+G.left;G.start('storm');const b=G.frame+G.left+' '+G.bomb.n;G.start('recon','bomber');return a+' '+b+' '+G.frame})()");ok('fly igjen med samme drone',r=='bomber5 strike22 0 five',r)
    if 'mark' in what:
        print('avstand fra merket til nedslaget, 6 slipp hver, meter (snitt / størst)')
        g.evaluate("P.on=false;G.input.poll();G.start('supply');G.set.danger=0;G.set.mode='assist';G.input.keys={};0")
        r=g.evaluate("""(()=>{const o=[];for(const how of ['jevn fart','i sving og oppbremsing'])for(const v of [5,15,25])for(const h of [8,15,30]){let s=0,m=0;for(let i=0;i<6;i++){G.bomb.load(4);G.bomb.cool=0;
          put(-60+i*25,250,h,v,i*.5);if(how[0]==='i'){G.input.keys={ArrowDown:1,ArrowRight:1};for(let k=0;k<24;k++)step()}else for(let k=0;k<4;k++)step();
          const a=G.bomb.hit.p.slice();G.input.edge.KeyE=1;step();const L=G.bomb.live.at(-1);G.input.keys={};for(let k=0;k<600&&L.o.visible;k++)step();const e=G.bomb.see.p,d=Math.hypot(e[0]-a[0],e[2]-a[2]);s+=d/6;m=Math.max(m,d)}
          o.push(how+'  '+v+' m/s  '+h+' m:  '+s.toFixed(1)+' / '+m.toFixed(1))}return o})()""")
        print('\n'.join(r))
        # a toss: diving, then letting go while pulling up
        print('kast fra stup:',g.evaluate("""(()=>{G.bomb.load(4);G.bomb.cool=0;put(0,150,30,18,0,-9);const z0=G.q.p[2];G.q.v[1]=6;for(let i=0;i<3;i++)step();G.input.edge.KeyE=1;step();const L=G.bomb.live.at(-1);for(let k=0;k<600&&L.o.visible;k++)step();return 'traff '+(z0-G.bomb.see.p[2]).toFixed(0)+' m foran slippstedet'})()"""))
    for m in [w for w in what if w not in ('mark','rules')]:
        for run in range(int(os.environ.get('RUNS','1'))):
            g.evaluate(f"P.on=true;P.axes=[0,0,-1,0,0,0,0,0];G.input.poll();G.set.mode='angle';G.start('{m}','bomber');G.set.danger=1;window.S={{}};window.L=[];window.trip=[];window.O={'{v:13,agl:15}' if m=='forest' else '{v:11,agl:13}' if m=='storm' else '{}'};G.bus.h={{}};window.T0=0;G.bus.on('home',()=>{{trip.push(Math.round(G.t-T0));}});G.bus.on('kill',e=>L.push(e.what+e.n));0")
            g.evaluate(f"window.lastN=4;window.WV={os.environ.get('WEAVE','0')};0")
            for i in range(200):
                g.evaluate(f"(()=>{{for(let i=0;i<240&&G.state==='fly';i++){{pilot(aims['{m}'],O);if(WV&&!G.q.dead&&S.far)P.axes[0]=Math.max(-1,Math.min(1,P.axes[0]+.7*(Math.floor(G.t/.7)%2?1:-1)));{{const A=G.threats.air.m;if(WV&&A&&A.d<48&&!G.q.dead)P.axes[0]=1}}step();if(lastN&&!G.bomb.n)T0=G.t;lastN=G.bomb.n;if(G.lost&&!G.lost.seen){{G.lost.seen=1;L.push('TAPT:'+G.lost.why+' '+Math.round(G.t)+'s')}}}}}})()")
                if g.evaluate("G.state")!='fly' or g.evaluate("G.t>900"):break
            print('\n'+m,json.dumps(g.evaluate("stat()"),ensure_ascii=False));print('  ',g.evaluate("G.obj.map(o=>o[0]+': '+o[1]()).join(', ')"),'| slipp',g.evaluate("G.bomb.stats.drop"),'turer',g.evaluate("G.bomb.stats.trips"),'missiltreff',g.evaluate("G.threats.stat.mhit||0"),'rammet',g.evaluate("G.threats.stat.ram||0"),'menn',g.evaluate("G.men"),'egne',g.evaluate("G.ownLost"),'| tom til ladet, s:',g.evaluate("trip.join(' ')"));print('  ',g.evaluate("L.join(' ')"))
            g.wait_for_timeout(100)
    if len(what)>1: g.screenshot(path='/tmp/bo/debrief.png')
    b.close()
