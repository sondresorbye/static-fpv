import simlib;simlib.parts(logic='play starts support arm real',pictures='layout sound cost again',extra='pics views')
from lib import *
import json,os
# The operation layer: events, support, respawn times, protected starts, layout, report. python3 feel.py [part ...] [all] [pics]
P0=open('play.py').read();exec(P0.split('with sync_playwright')[0])
nb='window.nb='+open('new.py').read().split('window.nb=')[1].split('"""')[0]
D='/tmp/feel/';os.makedirs(D,exist_ok=True)
bad=0
def ok(n,c,x=''):
    global bad
    bad+=not c;print(('OK   ' if c else 'FEIL ')+n,x,flush=True)
def pic(g,n):g.evaluate("draw0.call(G,.06);draw0.call(G,.001);ui.tick(.3);0");g.screenshot(path=D+n+'.png')
# st(): one whole frame through the real frame step, without drawing. Everything on the bus is written down.
SET=BOT+nb+""";
window.draw0=G.draw;G.draw=function(dt){const c=this.ops.cut;if(c.t>=0){c.t+=dt;c.k=0}};window.EV=[];window.F=0;
for(const n of ['start','spawn','boom','kill','ownkill','lost','reward','end','nearmiss','dodged','hurt','home'])G.bus.on(n,d=>EV.push({...d,ev:n,f:F,who:undefined,p:undefined}));
window.st=(fn)=>{F++;fn&&fn();G.frameStep(1/60)};
window.nb2=()=>{if(G.mid==='storm'||G.mid==='forest')return nb();if(G.mid==='convoy'){const a=G.trucks.filter(t=>t.alive).sort((a,b)=>b.z-a.z)[0];if(a){const k=a.v*(Math.hypot(a.x-G.q.p[0],a.z-G.q.p[2])/20);bot([a.x+Math.sin(a.yaw)*k,a.y+1.6,a.z+Math.cos(a.yaw)*k],{v:25,agl:16,dive:55})}}else if(G.mid==='jammer'){const u=G.jam.alive?G.jam:G.tank;bot([u.x,u.y+2,u.z],{v:25,agl:12,dive:50})}else{const t=G.m.targets(G)[0];t&&bot([t.x,t.y,t.z],{v:12,agl:9,dive:20})}};
G.set.voice='off';0"""
CAM="""window.until=(c,f,n=1500)=>{while(!c()&&n-->0)st(f);if(n<0)console.log("stopp: "+c+" "+G.state+" "+JSON.stringify(G.lost)+" "+G.q.p.map(Math.round))};
window.strike=(m)=>{st();G.q.p=[m.x+.4,m.y+1.2,m.z+1];G.q.v=[0,-3,-14];G.loadLive=true;G.lose("crash");st()};window.look=(x,z,h,yaw,v=6)=>{const q=G.q;q.reset(x,G.world.height(x,z)+h,z,yaw);q.armed=true;const o=Math.sqrt(q.f.mass*9.81/4/q.f.kT);q.om=[o,o,o,o];q.v=[-Math.sin(yaw)*v,0,-Math.cos(yaw)*v];G.ops.launch.t=9;G.ops.launch.hold='';G.link.reset();G.lost=null;P.axes=[0,0,-.55,0,0,0,0,0]};
// a group of n at a place, standing still
window.group=(x,z,n)=>{const l=[];for(let i=0;i<n;i++){const m=G.units.man(x+(i%2?1.3:-1.2)*(i?1:0),z-i*1.1,{goal:[x,z+300],g:77});m.dive=99;G.all.push(m);l.push(m)}return l};0"""
def go(g,m,**k):
    s=''.join(f"G.set.{a}={json.dumps(v)};" for a,v in k.items())
    g.evaluate(s+f"EV.length=0;G.start('{m}');0")
def play(p):
    b,g=page(p,1280,720,init=MOCK);g.evaluate(SET)
    for m in ['storm','forest','ruins','convoy']:
        go(g,m,danger=1,tempo='high')
        r=g.evaluate("""(()=>{let n=0,ctl=null,wait=[],gap=[],lost=0,act=[],born=0,err=0;const sup=[];
          while(G.state==='fly'&&n++<60*420){
            const s=G.ops.support;for(const [k,c] of [['watch','Digit1'],['swarm','Digit2'],['arty','Digit3']])if(s.stock[k]&&!s.busy&&!(k==='watch'&&G.uav.live>0)&&!G.q.dead&&!G.input.keys.Digit3){G.input.edge[c]=1;if(k==='arty')G.input.keys.Digit3=1;sup.push(k)}
            if(G.input.keys.Digit3&&s.aim&&s.aim.ok&&n%8===0){G.input.keys.Digit3=0;sup.push('ild')}
            const L=G.lost;st(nb2);
            if(!L&&G.lost)lost=F,act.push(+((F-born)/60).toFixed(1)),gap.why=G.lost.why;
            if(L&&!G.lost&&G.state==='fly'){born=F;wait.push(+((F-lost)/60).toFixed(2));if(!(G.q.armed&&!G.ops.launch.hold))err++}
            if(!isFinite(G.q.p[0]))return 'NaN';
          }
          const c={};EV.forEach(e=>c[e.ev]=(c[e.ev]||0)+1);
          return {state:G.state,res:G.result,t:G.t|0,sent:G.sent,c,wait:[Math.min(...wait),Math.max(...wait)],notReady:err,life:act.sort((a,b)=>a-b),sup:sup.join(' '),own:G.ownLost,best:G.ops.st.best,why:EV.filter(e=>e.ev==='lost').map(e=>e.why+(e.hit?'*':'')).join(' '),sheet:G.sheet,log:G.msgs.map(m=>m.s)}})()""")
        ok(m,isinstance(r,dict) and r['state']!='fly' and r['notReady']==0,json.dumps(r,ensure_ascii=False)[:1500])
        if isinstance(r,dict):
            lim=1.85 # the result and the static, see strike.py
            ok(m+' neste drone',r['wait'][1]<=lim,r['wait'])
            if r['sheet']:ok(m+' poengsum',sum(x[2] for x in r['sheet']['rows'])==r['sheet']['score'],r['sheet']['score'])
    b.close()
def starts(p):
    b,g=page(p,1280,720,init=MOCK);g.evaluate(SET)
    for m in ['storm','forest','ruins','convoy']:
        for near in ['near','base']:
            go(g,m,danger=1,tempo='high',launch={m:near})
            # 30 starts from places where a drone could have been lost, sticks centred and throttle at the bottom for the first half second
            r=g.evaluate("""(()=>{const L=G.ops.launch,o={early:[],low:9,fell:0,moved:[],d:[],fail:0,hurt:0,v:[]};G.left=99;G.uav.next=99;
              for(let i=0;i<30;i++){for(let k=0;k<90;k++)G.units.update(1/30,{active:false,p:[0,0,0],v:[0,0,0]});
                const t0=L.goal();L.last=[t0.x+(Math.random()-.5)*300,0,t0.z+(Math.random()-.5)*300];
                const a=G.sent;G.lost=null;G.spawn();L.hold='';const s=L.from,q=G.q,eff=q.eff.join();if(s.v===8)o.fail++;
                const t=L.goal();o.d.push(Math.round(Math.hypot(t.x-s.x,t.z-s.z)));const y0=q.p[1];let dead=0;
                P.axes=[0,0,-1,0,0,0,0,0];
                for(let k=0;k<30;k++){st();if(G.lost){dead=k;break}o.low=Math.min(o.low,q.p[1]-G.world.height(q.p[0],q.p[2]))}
                o.fell=Math.max(o.fell,y0-q.p[1]);
                for(let k=30;k<92&&!dead;k++){st(()=>{P.axes=[0,0,2*(q.hover*1.02+(y0-q.p[1])*.05-q.v[1]*.05)-1+.12,0,0,0,0,0]});if(G.lost){dead=k}}
                if(dead)o.early.push(G.lost.why+'@'+(dead/60).toFixed(1)+' '+[s.x,s.y,s.z].map(Math.round));if(q.eff.join()!==eff)o.hurt++;o.v.push(q.speed|0)}
              o.low=+o.low.toFixed(1);o.fell=+o.fell.toFixed(2);o.d=[Math.min(...o.d),Math.max(...o.d)];o.v=[Math.min(...o.v),Math.max(...o.v)];delete o.moved;return o})()""")
            ok(f'{m} {near}: 30 starter',not r['early'] and r['fell']<1 and not r['fail'],json.dumps(r))
    b.close()
def pics(p,w=1440,h=800,tag=''):
    b,g=page(p,w,h,init=MOCK);g.evaluate(SET);g.evaluate(CAM)
    def P(n):pic(g,tag+n)
    for m in ['storm','ruins']:
        g.evaluate(f"ui.brief('{m}');0");g.wait_for_timeout(150);g.screenshot(path=D+tag+'brief_'+m+'.png')
    go(g,'storm',danger=0,tempo='high');g.evaluate("P.axes=[0,0,-1,0,0,0,0,0];for(let i=0;i<30;i++)st();0");P('hold')
    g.evaluate("G.next=99;G.sq=1;for(let i=0;i<60*4;i++)st(nb2);0")
    # one man taken
    g.evaluate("window.L=group(0,250,1);look(1.2,257,2.4,.12,11);G.uav.next=9;st();0");P('one_0');g.evaluate("strike(L[0]);0");P('one_1')
    g.evaluate("for(let i=0;i<20&&G.lost;i++)st();0");P('one_2');g.evaluate("until(()=>!(G.lost));for(let i=0;i<14;i++)st();0");P('one_3')
    # three at once
    g.evaluate("for(let i=0;i<200;i++)st(()=>{G.q.p[1]=60;G.q.v=[0,0,0]});L=group(30,240,4);look(31,248,2.6,.1,11);strike(L[1]);for(let i=0;i<7;i++)st();0");P('three_1')
    g.evaluate("for(let i=0;i<20;i++)st();0");P('three_2');g.evaluate("for(let i=0;i<22;i++)st();0");P('three_3');g.evaluate("until(()=>!(G.lost));for(let i=0;i<5;i++)st();0");P('three_4')
    # support
    g.evaluate("G.ops.support.stock={watch:1,swarm:1,arty:1};group(-20,235,4);group(14,215,3);look(0,300,9,.05,8);G.input.edge.Digit1=1;for(let i=0;i<25;i++)st();0");P('watch')
    g.evaluate("look(0,300,6,.05,10);G.input.edge.Digit2=1;for(let i=0;i<34;i++)st();0");P('swarm_1')
    g.evaluate("for(let i=0;i<90&&G.ops.support.drones.every(d=>!d.gone)&&G.ops.support.drones.length==3;i++)st(()=>{G.q.p=[0,G.world.height(0,290)+9,290];G.q.v=[0,0,0];G.q.w=[0,0,0]});st();st();0");P('swarm_2')
    g.evaluate("group(0,215,4);look(0,295,14,.02,6);G.q.q=[Math.cos(-.35),Math.sin(-.35),0,0];G.input.edge.Digit3=1;G.input.keys.Digit3=1;G.fly(.001);G.fly(.001);0");P('arty_1')
    hov="()=>{G.q.p=[0,G.world.height(0,295)+14,295];G.q.v=[0,0,0];G.q.w=[0,0,0];G.q.q=[Math.cos(-.35),Math.sin(-.35),0,0]}"
    g.evaluate(f"G.input.keys.Digit3=0;for(let i=0;i<100;i++)st({hov});0");P('arty_2');g.evaluate(f"until(()=>!(G.ops.support.salvo&&G.ops.support.salvo.n<5),{hov});0");P('arty_3')
    # a near miss and an own loss in the log, then the report
    g.evaluate("until(()=>!(G.ops.support.busy));G.bus.emit('nearmiss',{kind:'bullet'});G.bus.emit('dodged',{kind:'missile'});L=group(0,250,1);look(9,262,3,.05,12);G.loadLive=true;G.lose('crash');st();for(let i=0;i<28;i++)st();0");P('miss');print(g.evaluate("G.msgs.map(m=>m.s).join(' | ')"))
    g.evaluate("until(()=>!(G.lost));for(const m of G.units.enemies())if(m.goal)m.alive=false;G.sq=7;L=group(-10,260,3);look(-9,268,2.6,.1,11);strike(L[1]);until(()=>!(G.state==='fly'));G.t=132;0");P('final');g.evaluate('draw0.call(G,.06);0');g.wait_for_timeout(300);g.screenshot(path=D+tag+'report.png')
    g.evaluate("ui.show('settings');0");g.screenshot(path=D+tag+'settings.png')
    b.close()
# Every piece of text on the picture with its box, from all layers.
BOXES="""window.TB=[];{const o=CanvasRenderingContext2D.prototype.strokeText;CanvasRenderingContext2D.prototype.strokeText=function(s,x,y){const c=this.canvas,m=this.measureText(s),t=this.getTransform(),k=c===G.osd.c?innerHeight/500:c.id==='ops'?1:c.id==='nav'?1:0;
 if(k)TB.push({l:c===G.osd.c?'osd':c.id,s,x0:(x-m.actualBoundingBoxLeft)*k,x1:(x+m.actualBoundingBoxRight)*k,y0:(y-m.actualBoundingBoxAscent)*k,y1:(y+m.actualBoundingBoxDescent)*k,a:this.globalAlpha});return o.apply(this,arguments)}}
// what lies over the picture is drawn, the picture itself is not: it takes nearly all the time and has no text in it
window.flat=(f)=>{const R=G.post.render,Z=G.r.render;G.post.render=G.r.render=()=>{};try{f()}finally{G.post.render=R;G.r.render=Z}};
window.boxes=()=>{TB.length=0;G.osd.k=0;G.ops.hud.was='';flat(()=>draw0.call(G,.06));ui.ht=0;ui.tick(.3);const b=TB.slice();
 for(const e of document.querySelectorAll('#h-top,#map,#log p,#h-obs')){const r=e.getBoundingClientRect();if(!r.width)continue;let x0=r.left,x1=r.right;b.push({l:'dom',s:e.id||e.textContent,x0,x1,y0:r.top+2,y1:r.bottom-2})}
 const c=G.ops.cut;if(c.on&&!G.obsOn){const r=c.rect(innerWidth,innerHeight);b.push({l:'inset',s:'inset',x0:r.x,x1:r.x+r.w,y0:r.y,y1:r.y+r.h})}
 const bad=[];b.forEach((p,i)=>b.slice(i+1).forEach(q=>{if(p.x0<q.x1&&q.x0<p.x1&&p.y0<q.y1&&q.y0<p.y1&&!(p.l==='ops'&&q.l==='inset'&&(p.s==='OBSERVER DRONE'||p.s==='DROP CAM'))&&!(p.l==='osd'&&q.l==='osd'))bad.push(p.l+':'+p.s+' x '+q.l+':'+q.s)}));
 for(const p of b)if(p.x0<0||p.x1>innerWidth||p.y0<0||p.y1>innerHeight)bad.push('utenfor '+p.s);return bad};0"""
LM=['storm','forest','ruins','convoy']
def layout(p):
    # the tightest size of window, or with all: both
    b,g=page(p,1280,720,init=MOCK);g.evaluate(SET);g.evaluate(CAM);g.evaluate(BOXES)
    for w,h in [(1280,720),(1440,800)] if 'all' in sys.argv else [(1280,720)]:
        size(g,w,h)
        for m in LM:
            go(g,m,danger=0,tempo='high')
            r=g.evaluate("""(()=>{const S=G.ops.support,out=new Set();for(let i=0;i<200;i++)st(nb2);
              const full=()=>{S.stock={watch:2,swarm:1,arty:1};S.row=7;G.ops.log=[];for(const s of ['12 soldiers','2 Armored carrier','Machine gun nest','14 of ours'])G.ops.note(s,0,'');G.ops.radio.say('sup.watch',{wait:0});st();G.ops.radio.say(['hit.2','veh.tank.2','down.all'],{wait:0});st()};
              full();boxes().forEach(s=>out.add('fri '+s));G.thr=1;G.q.amps=120;G.osd.k=0;boxes().forEach(s=>out.add('full gass '+s));
              G.input.edge.Digit1=1;G.input.edge.Digit2=1;st();boxes().forEach(s=>out.add('ute '+s));
              if(!G.lost){G.loadLive=true;G.ops.launch.t=9;G.lose('crash')}for(let i=0;i<12;i++)st();boxes().forEach(s=>out.add('tapt '+s));for(let i=0;i<120&&G.lost;i++)st();full();boxes().forEach(s=>out.add('ny '+s));
              G.lost={why:'crash',boom:true,t:.4,p:G.q.p.slice(),dir:[0,0,-1]};G.lost.at=G.ops.cut.stand(G.lost.p,G.base,false);G.ops.tv.V={L:G.lost,p:G.lost.p,hit:'kill',title:'MACHINE GUN NEST DESTROYED',sub:'12 DOWN',phase:'watch',read:.3,t:.4,veh:[],who:[]};G.camera(.01);boxes().forEach(s=>out.add('observatør '+s));return [...out]})()""")
            r2=g.evaluate("(()=>{const n=boxes(),l={};TB.forEach(b=>l[b.l]=(l[b.l]||0)+1);const t=G.ops.hud.text;G.ops.hud.text=function(s,x,y,...a){return t.call(this,s,x,s==='Artillery'?innerHeight*.93:y,...a)};const o=G.ops.hud.state;G.obsOn=false;G.lost=null;G.ops.hud.state=function(S,W,H){this.text('PRØVE',66,innerHeight*.51,'20px Arial','#fff')};const c=boxes();G.ops.hud.state=o;G.ops.hud.text=t;return {l,c}})()")
            ok('  måleren virker',any('PRØVE' in x for x in r2['c']) and r2['l'].get('osd',0)+r2['l'].get('ops',0)>5,r2)
            ok(f'{w}x{h} {m}: ingen tekst over annen',not r,r[:12])
            if m=='convoy' and 'pics' in sys.argv:g.evaluate('draw0.call(G,.001);0');g.screenshot(path=f'{D}layout_{w}.png')
    b.close()
def support(p):
    b,g=page(p,1280,720,init=MOCK);g.evaluate(SET);g.evaluate(CAM)
    # earning: 3, 5, 8, then again every 8, and a wasted drone resets the row but not the stock
    go(g,'storm',danger=0,tempo='high')
    r=g.evaluate("""(()=>{const S=G.ops.support,o=[];for(let i=0;i<20;i++)st();EV.length=0;for(let i=1;i<=16;i++){S.add(1);const e=EV.filter(e=>e.ev==='reward');if(e.length)o.push(i+':'+e.map(e=>e.id).join('+'));EV.length=0}S.row=2;const k=JSON.stringify(S.stock);G.bus.emit('lost',{why:'crash',hit:false});return [o.join(' '),S.row,k===JSON.stringify(S.stock)]})()""")if False else g.evaluate("""(()=>{const S=G.ops.support,o=[];for(let i=0;i<20;i++)st();EV.length=0;for(let i=1;i<=16;i++){S.add(1);const e=EV.filter(e=>e.ev==='reward');if(e.length)o.push(i+':'+e.map(e=>e.id).join('+'));EV.length=0}const k=JSON.stringify(S.stock);G.ops.launch.t=9;G.ops.launch.hold='';G.loadLive=false;G.lose('crash');st();return [o.join(' '),S.row,k===JSON.stringify(S.stock)]})()""")
    ok('opptjening',r==['3:watch 5:swarm 8:arty 11:watch 13:swarm 16:arty',0,True],r)
    r=g.evaluate("""(()=>{until(()=>!G.lost);G.ops.launch.t=9;G.bus.emit('home');const S=G.ops.support;S.row=2;const l=group(0,250,1);strike(l[0]);const a=S.row;until(()=>!G.lost);return [a,G.ops.st.row]})()""");ok('treff holder rekken',r[0]==3,r)
    # overwatch: live for 20 s, then ordinary sweeps again
    r=g.evaluate("""(()=>{G.ops.support.stock.watch=1;G.input.edge.Digit1=1;let on=0,off=0,err=0,n=0;const hov=()=>{G.q.p=[0,60,330];G.q.v=[0,0,0]};st(hov);while(G.uav.live>0&&n++<2000){st(hov);on++;for(const e of G.uav.pings)err=Math.max(err,Math.hypot(e.x-e.m.x,e.z-e.m.z))}for(let i=0;i<120;i++)st(hov);return [on/60,+err.toFixed(2),G.uav.pings.length>0,G.uav.next>0]})()""");ok('overvåking',19.5<r[0]<20.5 and r[1]<.3 and r[2],r)
    # swarm and artillery from many places, in every mission: takes, time, own losses, walls
    for m in ['storm','forest','ruins','convoy']:
        go(g,m,danger=0,tempo='high')
        r=g.evaluate("""(()=>{const o={swarm:[],arty:[],own:0,refused:0,time:0,through:0};
          for(let k=0;k<8;k++){for(let i=0;i<60*3;i++)G.units.update(1/60,{active:false,p:[0,0,0],v:[0,0,0]});
            G.lost=null;G.spawn();G.ops.launch.hold='';G.ops.launch.t=9;const s=G.ops.launch.from,q=G.q,S=G.ops.support,all=()=>G.units.enemies().length+G.units.vehicles.filter(v=>v.alive).length;
            const hov=()=>{q.p=[s.x,s.y+4,s.z];q.v=[0,0,0];q.w=[0,0,0]};
            for(const w of ['swarm','arty']){G.all=G.all||[];if(G.mid!=='ruins'&&G.mid!=='forest')for(const e of [-14,14]){const f=[-Math.sin(s.yaw),-Math.cos(s.yaw)];for(let i=0;i<4;i++){const x=s.x+f[0]*120-f[1]*e+i*1.4,z=s.z+f[1]*120+f[0]*e;if(S.clear(x,z,40)){const m=G.units.man(x,z,{goal:[x,z+300]});G.all.push(m)}}}if(all()<3)break;const near=S.target({p:q.p});if(!near)continue;S.stock[w]=1;const key=w==='arty'?'Digit3':'Digit2';G.input.edge[key]=1;if(w==='arty')G.input.keys.Digit3=1;
              st(hov);if(w==='arty'){let n=0;while(n++<200&&S.aim&&!S.aim.ok)st(hov);G.input.keys.Digit3=0;st(hov);if(!S.salvo){o.refused++;continue}o.mot=(o.mot||[]);o.mot.push(G.units.enemies().filter(m=>m.floor===undefined&&Math.hypot(m.x-S.salvo.x,m.z-S.salvo.z)<12).length)}
              const f=F;let n=0;while(S.busy&&n++<60*25){const P=S.drones.map(d=>d.p.slice());st(hov);S.drones.forEach((d,i)=>{const e=P[i];if(P.length===S.drones.length&&Math.hypot(d.p[0]-e[0],d.p[1]-e[1],d.p[2]-e[2])<2&&!G.world.sees(e[0],e[1],e[2],d.p[0],d.p[1],d.p[2])&&G.world.base(d.p[0],d.p[2])<d.p[1])o.through++})}
              o.time=Math.max(o.time,(F-f)/60);o[w].push(EV.filter(e=>e.ev==='kill'&&e.how===w).reduce((s,e)=>s+e.n,0));EV.length=0}}
          o.own=G.ownLost;return o})()""")
        ok('støtte i '+m,len(r['swarm'])>0 and (m in('ruins','forest') or len(r['arty'])>0) and r['own']==0 and sum(r['swarm'])>=len(r['swarm']) and (m in('ruins','forest') or sum(r['arty'])>=.5*sum(1 for x in r.get('mot',[]) if x)) and r['through']<=2,json.dumps(r))
    # artillery next to our own trench is refused
    go(g,'storm',danger=0);r=g.evaluate("""(()=>{G.input.poll();st();const o=G.units.men.find(m=>m.own&&m.alive),S=G.ops.support;S.stock.arty=1;S.arty({x:o.x+15,z:o.z,ok:S.clear(o.x+15,o.z,27)});return [!!S.salvo,S.stock.arty,G.ops.radio.want.ids.join()]})()""");ok('ikke nær egne',not r[0] and r[1]==1,r)
    # the switch: up picks the heaviest that is ready, artillery fires when it goes back
    r=g.evaluate("""(()=>{const S=G.ops.support;until(()=>!G.lost);G.ops.launch.hold='';G.ops.launch.t=9;G.input.cal={...G.input.cal,reward:{k:'b',i:7,on:1,off:0}};S.stock={watch:1,swarm:1,arty:1};const o=[],hov=()=>{G.q.p=[0,G.world.height(0,320)+9,320];G.q.v=[0,0,0];G.q.w=[0,0,0]};P.buttons[7]=0;st(hov);P.buttons[7]=1;st(hov);st(hov);o.push(!!S.aim);P.buttons[7]=0;st(hov);o.push(!!S.salvo);P.buttons[7]=1;st(hov);o.push(S.drones.length);st(hov);P.buttons[7]=0;st(hov);P.buttons[7]=1;st(hov);o.push(G.uav.live>19);P.buttons[7]=0;st(hov);return o})()""");ok('bryter',r==[True,True,3,True],r)
    b.close()
def arm(p):
    b,g=page(p,1280,720,init=MOCK);g.evaluate(SET);g.evaluate(CAM)
    A="P.axes=[0,0,%s,0,%s,0,0,0]"
    g.evaluate("G.input.poll();G.input.cal={...G.input.cal,arm:{k:'a',i:4,on:1,off:-1}};0")
    for mode in ['acro','angle','assist']:
        go(g,'storm',danger=0,mode=mode)
        r=g.evaluate("""(()=>{const o={},ax=(t,a)=>{P.axes=[0,0,t,0,a,0,0,0]},n=k=>{for(let i=0;i<k;i++)st()},y=()=>+(G.q.p[1]-G.world.height(G.q.p[0],G.q.p[2])).toFixed(1);
          ax(-1,-1);n(60);o.off=[G.ops.launch.hold,G.q.armed,y()];ax(-1,1);n(60);o.idle=[G.ops.launch.hold,G.q.armed,y()];ax(-.6,1);n(30);o.gas=[G.ops.launch.hold,G.q.armed,+G.q.speed.toFixed(0),y()];
          // lost while flying with the switch on: the next one flies at once, even with the throttle at the bottom
          G.ops.launch.t=9;G.loadLive=false;G.lose('crash');const f=F;ax(-1,1);until(()=>!G.lost);o.gap=+((F-f)/60).toFixed(2);o.next=[G.ops.launch.hold,G.q.armed];const y0=G.q.p[1];n(36);o.drop=+(y0-G.q.p[1]).toFixed(2);
          // lost with the switch off: it waits in the air
          G.ops.launch.t=9;G.lose('crash');ax(-1,-1);until(()=>!G.lost);n(90);o.wait=[G.ops.launch.hold,G.q.armed,y()];ax(-1,1);n(30);o.go=[G.ops.launch.hold,G.q.armed,y()];
          ax(-.6,-1);n(3);o.disarm=G.q.armed;return o})()""")
        ok('arm-bryter, '+mode,r['off'][:2]==['arm',False] and r['idle'][1] and r['idle'][0]==('' if mode=='assist' else 'gas') and r['gas'][:2]==['',True] and r['gap']<=1.4 and r['next']==['',True] and r['drop']<.3 and r['wait'][:2]==['arm',False] and r['go'][:2]==['',True] and not r['disarm'],json.dumps(r))
    # protection: no shots, no crash, in the first 1.5 s
    r=g.evaluate("""(()=>{G.set.danger=1;G.set.mode='angle';P.axes=[0,0,-.5,0,1,0,0,0];until(()=>!G.lost);G.spawn();const a=[];for(let i=0;i<120;i++){st();const n=G.threats.hits;G.threats.hurtT=-9;G.threats.hurt({x:0,z:0});if(G.threats.hits>n||G.lost){a.push(i/60);break}}return a})()""");ok('vern',1.4<r[0]<1.6,r)
    b.close()
def real(p):
    b,g=page(p,1280,720,init=MOCK);g.evaluate(SET);g.evaluate(CAM)
    go(g,'storm',danger=0,tempo='real')
    r=g.evaluate("""(()=>{const o={};for(let i=0;i<10;i++)st(()=>{P.axes=[0,0,-1,0,0,0,0,0]});o.start=[+(G.q.p[1]-G.world.height(G.q.p[0],G.q.p[2])).toFixed(1),+G.q.speed.toFixed(1),G.q.armed,Math.round(G.home)];
      const l=group(0,250,3);G.ops.launch.t=99;strike(l[0]);const f=F;let cut=0;until(()=>{cut+=G.ops.cut.on;return !G.lost});o.wait=+((F-f)/60).toFixed(1);o.inset=cut;o.stock=JSON.stringify(G.ops.support.stock);o.bonus=Object.keys(G.ops.st.bonus).length;G.input.edge.Digit1=1;st();o.live=G.uav.live;o.zones=G.ops.hud.zones(1280,720).map(z=>z.n);o.log=G.msgs.map(m=>m.s);return o})()""")
    ok('realistisk',r['start'][0]<.3 and r['start'][3]<2 and r['wait']>2.5 and not r['inset'] and r['stock']=='{"watch":0,"swarm":0,"arty":0}' and not r['bonus'] and not r['live'] and 'support' not in r['zones'],json.dumps(r,ensure_ascii=False))
    for m in ['free','course']:
        go(g,m,danger=0,tempo='high');r=g.evaluate("(()=>{for(let i=0;i<30;i++)st(()=>{P.axes=[0,0,-1,0,0,0,0,0]});return [G.ops.fast,G.q.speed<.5,G.ops.hud.zones(1280,720).filter(z=>['strike log','support','observer'].includes(z.n)).length]})()");ok('rolig: '+m,r==[False,True,0],r)
    b.close()
def sound(p):
    b,g=page(p,900,600,init=MOCK+"""
      window.SPOKE=[];const ss=new EventTarget();Object.assign(ss,{speaking:false,getVoices:()=>[{name:'Nora',lang:'nb-NO'},{name:'Samantha',lang:'en-US'},{name:'Daniel (Enhanced)',lang:'en-GB'},{name:'Zarvox',lang:'en-US'}],cancel(){SPOKE.push('stopp')},speak(u){SPOKE.push(u.text+' ['+u.voice.name+']')}});Object.defineProperty(window,'speechSynthesis',{value:ss,configurable:true});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};""")
    g.evaluate(SET);g.evaluate(CAM)
    r=g.evaluate("""(async()=>{const S=await window.HS(),o={};for(const k of Object.keys(S)){const X=new OfflineAudioContext(1,44100*.7,44100);S[k](X,X.destination,.01,3);const d=(await X.startRendering()).getChannelData(0);let pk=0,e=0,z=0,end=0;for(let i=0;i<d.length;i++){pk=Math.max(pk,Math.abs(d[i]));e+=d[i]*d[i];if(i&&d[i]*d[i-1]<0)z++}for(let i=d.length-1;i>0;i--)if(Math.abs(d[i])>pk*.03){end=i;break}let at=0;while(Math.abs(d[at])<pk*.5)at++;o[k]={topp:+pk.toFixed(2),ms:Math.round(end/44.1-10),anslag:Math.round(at/44.1-10),rms:+Math.sqrt(e/d.length).toFixed(3),kryss:z}}return o})()""")
    for k,v in r.items():print('  ',k,v)
    ok('lyder',all(v['topp']<1.6 and v['ms']<420 for v in r.values()) and all(r[k]['anslag']<12 for k in ['man','vehicle','hurt']))
    go(g,'storm',danger=0,tempo='high',voice='synth')
    r=g.evaluate("(()=>{SPOKE.length=0;for(let i=0;i<20;i++)st();const l=group(0,250,3);strike(l[0]);for(let i=0;i<9;i++)st();G.ops.radio.say('done.none');for(let i=0;i<60;i++)st();const a=SPOKE.slice();G.set.voice='off';SPOKE.length=0;G.ops.radio.say('done.none');for(let i=0;i<60;i++)st();return [a,SPOKE]})()")
    ok('radiostemme',r==[['No effect. [Daniel (Enhanced)]'],[]] ,r)
    r=g.evaluate("(()=>{const R=G.ops.radio,o=[];let same=0;for(const k of ['hit','down.one','miss','far','veh.tank']){let l='';for(let i=0;i<60;i++){const s=R.pick(k);if(s===l)same++;l=s;o.includes(s)||o.push(s)}}return [same,o]})()");ok('ingen gjentakelse',r[0]==0,r[1])
    b.close()
def cost(p):
    b,g=page(p,1440,800,init=MOCK);g.evaluate(SET);g.evaluate(CAM)
    for m in ['storm','forest','ruins','convoy']:
        go(g,m,danger=0,tempo='high')
        r=g.evaluate("""(()=>{for(let i=0;i<120;i++)st(nb2);G.r.info.autoReset=false;const f=(k)=>{G.r.info.reset();G.ops.cut.k=k;draw0.call(G,.001);return [G.r.info.render.calls,Math.round(G.r.info.render.triangles/1000)]};G.ops.cut.stop();const a=f(9);const q=G.q.p;G.obs=G.ops.cut.stand(q,G.base,false);G.ops.cut.start(G.obs,q);const b=f(-1),c=f(9);
          const t=performance.now();for(let i=0;i<20;i++)G.ops.cut.stand(q,G.base,i%2);const s=(performance.now()-t)/20;const t2=performance.now();for(let i=0;i<20;i++)G.ops.launch.place();G.r.info.autoReset=true;return {vanlig:a,medBilde:b,mellom:c,standMs:+s.toFixed(1),startMs:+((performance.now()-t2)/20).toFixed(1)}})()""")
        ok('kostnad '+m,r['medBilde'][0]-r['vanlig'][0]<160 and r['standMs']<12 and r['startMs']<16,r)
    b.close()
def again(p):
    # the ordinary game loop, keyboard only: start, fly, lose one, next one, report, Enter
    b,g=page(p,480,300,test=False);g.click('#m-ms');g.click('#missions summary');g.click("[data-id=forest]");g.click('#b-start');g.wait_for_function("G.state==='fly'&&G.t>1")
    g.evaluate("G.ops.launch.t=9;const m=G.units.man(G.q.p[0],G.q.p[2]-9,{goal:[20,430]});G.all.push(m);G.q.p[1]=m.y+1;G.loadLive=true;G.q.p[2]=m.z+1;G.lose('crash');0");g.wait_for_function("G.sent>=2",timeout=200000)
    r=g.evaluate("[G.state,G.sent,!!G.lost,G.q.armed,G.ops.launch.hold,G.ops.st.hit]");ok('vanlig løkke',r[1]>=2 and r[5]==1,r)
    g.evaluate("G.end(false,'Prøve.');0");g.wait_for_selector('#debrief:not([hidden])');n=g.evaluate("document.activeElement.id");g.keyboard.press('Enter');g.wait_for_function("G.state==='fly'")
    r=g.evaluate("[G.state,G.sent,ui.cur,G.score]");ok('Enter starter igjen',r[0]=='fly' and r[1]==1 and n=='d-again',r);b.close()
def views(p):
    b,g=page(p,1440,800,init=MOCK);g.evaluate(SET);g.evaluate(CAM)
    for m in ['forest','ruins','convoy']:
        go(g,m,danger=0,tempo='high',launch={'ruins':'near','convoy':'near'});g.evaluate("for(let i=0;i<150;i++)st(nb2);G.lost=null;G.spawn();for(let i=0;i<8;i++)st();0");pic(g,'start_'+m)
    g.evaluate("G.ops.cut.stop();G.ops.launch.t=9;const t=G.trucks[0];look(t.x+20,t.z+20,3,0);strike(t);G.lost.t=.3;for(let i=0;i<16;i++)st();0");pic(g,'truck')
    b.close()
PARTS={'play':play,'starts':starts,'pics':pics,'layout':layout,'support':support,'arm':arm,'real':real,'sound':sound,'cost':cost,'again':again,'views':views}
if __name__=='__main__':
    with sync_playwright() as p:
        for n in [a for a in sys.argv[1:] if a not in ('all','pics')] or PARTS:PARTS[n](p)
    print('feil:',bad)
