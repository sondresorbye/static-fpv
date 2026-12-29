# What happens from the bang to the next drone (src/strike.js), and the camera angle keys.
# python3 strike.py [ends choice skip grenade real story angle save look flash sound]   pictures: /tmp/p-hit
import simlib;simlib.parts(logic='ends choice skip grenade real story angle save',pictures='texts flash calm sound',extra='look')
from lib import *
import json,os
F0=open('feel.py').read().split("PARTS={")[0];exec(F0)
D=os.environ.get('PICS','/tmp/p-hit')+'/';os.makedirs(D,exist_ok=True)
SET2=SET+";\n"+CAM+r""";
G.bus.on('strike',d=>EV.push({...d,ev:'strike',f:F}));window.SAID=[];{const o=G.ops.radio.say;G.ops.radio.say=function(ids,q){const r=o.call(this,ids,q);SAID.push([].concat(ids).join('+'));return r}}
// an empty field, one mission without rules of its own, and no war in the background
window.arena=(o={})=>{G.start('storm',o.frame);G.units.clear();G.all=[];G.m={...G.m,check:()=>null,tick:null,targets:()=>[],...o.m};G.left=o.left??9;for(let i=0;i<3;i++)st();G.uav.next=1e9;G.artT=1e9;EV.length=SAID.length=0};
const X0=-250,Z0=640;window.X0=X0;window.Z0=Z0;
window.put=(x,z,h=1.2)=>{const q=G.q;look(x,z,h,0,14);q.p=[x,G.world.height(x,z)+h,z];G.loadLive=true;G.controls=G.controls};
// one strike, followed until the next drone. what is on the picture is written down every step: [seconds, phase, words]
window.run=(f,each,max=900)=>{EV.length=SAID.length=0;const m=G.men,s0=G.sent,f0=F,o={ph:[]};f();let n=0,last='';
 const see=()=>{const c=G.ops.tv.card,A=G.ops.tv.now,p=G.lost?(G.obsOn?(A.n>.6?'static':'observer'):A.s>.4||A.n>.4?'static':'own'):(A.n>.25?'tune':'fly'),k=p+'|'+(c?c.title+(c.sub?' / '+c.sub:''):'');if(k!==last){o.ph.push([+((F-f0)/60).toFixed(2),...k.split('|')]);last=k}};
 see();while(G.lost&&n++<max){each&&each((F-f0)/60);st();see()}o.wait=+((F-f0)/60).toFixed(2);o.guard=+G.ops.launch.guard.toFixed(2);let k=0;while(k++<30){st();see()}
 o.clear=o.ph[o.ph.length-1][0];o.men=G.men-m;o.ev=EV.filter(e=>e.ev==='strike').map(({hit,what,n,p,late,was})=>({hit,what,n,late,was}));o.kills=EV.filter(e=>e.ev==='kill').reduce((s,e)=>s+e.n,0);o.own=EV.filter(e=>e.ev==='ownkill').reduce((s,e)=>s+e.n,0);o.said=SAID.slice();o.gone=G.lost?'':'next';return o};
window.man=(x,z,o={})=>{const m=G.units.man(x,z,{goal:[x,z+300],...o});m.dive=99;return m};0"""
def boot(p,w=1280,h=720,cal=True):
    b,g=page(p,w,h,init=MOCK);g.evaluate(SET2);g.evaluate("G.set.danger=0;G.set.tempo='high';0");return b,g
KILL="const p=[X0,G.world.height(X0,Z0)+1,Z0];"
# name: what to set up and how it ends, hit, what, words on the picture, something the radio must have said, and must not
ENDS=[
 ('one man',"man(X0,Z0-1);put(X0,Z0)","G.lose('crash')",'kill','man','1 DOWN','down.one'),
 ('three men',"for(let i=0;i<3;i++)man(X0-1+i,Z0-1);put(X0,Z0)","G.lose('crash')",'kill','man','3 DOWN','down.n3'),
 ('a jeep',"T=G.units.vehicle('uaz',X0,Z0-2,0);put(X0,Z0)","G.lose('crash',{u:T})",'kill','uaz','JEEP DESTROYED','veh.uaz'),
 ('a jeep and two men',"T=G.units.vehicle('uaz',X0,Z0-2,0);man(X0+2,Z0);man(X0-2,Z0);put(X0,Z0)","G.lose('crash',{u:T})",'kill','uaz','JEEP DESTROYED / 2 DOWN','down.n2'),
 ('two jeeps',"T=G.units.vehicle('uaz',X0-1.5,Z0-2,0);G.units.vehicle('uaz',X0+1.5,Z0-2,0);put(X0,Z0)","G.lose('crash',{u:T})",'kill','uaz','2 VEHICLES DESTROYED','veh.n2'),
 ('a tank, front, standing',"T=G.units.vehicle('tank',X0,Z0-3.6,0);put(X0,Z0,1)","G.lose('crash',{u:T})",'hurt','tank','DAMAGED, NOT DESTROYED / TANK','hurt.'),
 ('a tank, driving',"T=G.units.vehicle('tank',X0,Z0-3.6,0);T.v=5;T.update=()=>{T.z+=5/60;T.box.z=T.z;T.o.position.z=T.z};put(X0,Z0,1)","G.lose('crash',{u:T})",'hurt','tank','DAMAGED, STILL MOVING / TANK','hurt.'),
 ('beside a carrier, badly hurt',"T=G.units.vehicle('ifv',X0,Z0,0);put(X0+2.1,Z0,1)","G.lose('crash')",'hurt','ifv','DAMAGED, NOT DESTROYED / ARMORED CARRIER','hurt.'),
 ('short',"man(X0,Z0-9);put(X0,Z0)","G.lose('crash')",'miss','man','MISS, 10 M SHORT','miss'),
 ('left',"man(X0+7,Z0);put(X0,Z0)","G.lose('crash')",'miss','man','MISS, 7 M LEFT','miss'),
 ('long',"man(X0,Z0+20);put(X0,Z0)","G.lose('crash')",'miss','man','MISS, 20 M LONG','off.long.m20'),
 ('short of a tank',"T=G.units.vehicle('tank',X0,Z0-8.4,0);put(X0,Z0,1)","G.lose('crash')",'miss','tank','MISS, 5 M SHORT','off.short.m5'),
 ('our own',"man(X0,Z0-2,{own:1});put(X0,Z0)","G.lose('crash')",'own','man','OUR OWN / 1 OF OURS','own.'),
 ('our own and one of theirs',"man(X0,Z0-2,{own:1});man(X0,Z0-3);put(X0,Z0)","G.lose('crash')",'own','man','OUR OWN / 1 OF OURS, ENEMY: 1 DOWN','own.'),
 ('nobody there',"put(X0,Z0)","G.lose('crash')",'lost','crash','CRASHED','crash'),
 ('shot down, payload live',"man(X0,Z0-25);put(X0,Z0,12)","G.lose('shot')",'lost','shot','SHOT DOWN','shot'),
 ('shot down, payload safe',"put(X0,Z0,12);G.loadLive=false","G.lose('shot')",'lost','shot','SHOT DOWN','shot'),
 ('into a tree',"put(X0,Z0,5)","G.lose('tree')",'lost','tree','CRASHED / HIT A TREE','tree'),
 ('link lost, jammed',"put(X0,Z0,9);G.link.goneBy='jam'","G.lose('link')",'lost','link','LINK LOST / JAMMED','link'),
 ('falls without a link',"man(X0,Z0-12);put(X0,Z0,1);G.link.goneBy='hill';G.link.fs=2","G.lose('crash')",'lost','link','LINK LOST / HIGH GROUND IN THE WAY','link'),
 ('battery',"put(X0,Z0,1);G.loadLive=false","G.lose('batt')",'lost','batt','BATTERY EMPTY','batt'),
 ('gives it up',"put(X0,Z0,9)","G.lose('reset')",'lost','reset','NEW DRONE','reset'),
]
def ends(p):
    b,g=boot(p)
    for n,a,f,hit,what,words,said in ENDS:
        g.evaluate("arena();0")
        r=g.evaluate("(()=>{let T;"+a+";st;return run(()=>{"+f+"})})()")
        e=r['ev'];ph=r['ph'];seq=[x[1] for x in ph];w=[x for x in ph if x[2]]
        g1=len(e)==1 and e[0]['hit']==hit and e[0]['what']==what
        g2=bool(w) and w[0][2]==words and all(x[2]==words for x in w)
        # agrees with what the game counted
        g3=(hit=='kill')==(r['kills']>0 and r['own']==0) and (hit!='kill' or e[0]['n']==r['kills']) and (hit!='own' or e[0]['n']==r['own'])
        order=[s for i,s in enumerate(seq) if i==0 or s!=seq[i-1]]
        want=['static','tune','fly'] if hit=='lost' else ['static','observer','static','tune','fly']
        g4=order==want
        hi=2.1;g5=(w[0][0]<=.5) and r['clear']<=hi and (r['clear']>=1.2 or what=='reset')
        g6=any(said in s for s in r['said']) and (hit!='miss' or not any('hit' in s or 'down' in s for s in r['said'])) and (hit=='miss' or not any('miss' in s or 'far' in s for s in r['said']))
        ok(n,g1 and g2 and g3 and g4 and g5 and g6 and r['guard']>1,('' if all((g1,g2,g3,g4,g5,g6)) else [g1,g2,g3,g4,g5,g6,r]) or f"{words!r} from {w[0][0]} s, next drone {r['wait']} s, clear {r['clear']} s, {r['said']}")
    # it burns, and is gone half a second later
    g.evaluate("arena();0")
    r=g.evaluate("(()=>{const T=G.units.vehicle('tank',X0,Z0-3.6,0);put(X0,Z0,1);let d=0;return run(()=>G.lose('crash',{u:T}),t=>{if(t>.6&&!d){d=1;T.damage(999,[T.x,T.y,T.z])}})})()")
    ok('dies a moment later',[x['hit'] for x in r['ev']]==['hurt','kill'] and r['ev'][1].get('late') and 'TANK DESTROYED' in [x[2] for x in r['ph']],r['ph'])
    # the last drone: the result stays on until the mission ends
    g.evaluate("arena({left:1});G.left=0;0")
    r=g.evaluate("(()=>{man(X0,Z0-1);put(X0,Z0);const o=[];G.lose('crash');let n=0;while(G.state==='fly'&&n++<600){st();if(n>12)o.push(G.obsOn&&!!G.ops.tv.card)}return [n/60,o.every(Boolean),G.result]})()")
    # a mission with something at stake shows how it ends for 4.6 s more
    ok('the last drone',2<r[0]<8 and r[1],r)
    # the mission is won by the strike
    g.evaluate("arena();G.m.check=()=>G.units.enemies().length?null:'win';0")
    r=g.evaluate("(()=>{man(X0,Z0-1);put(X0,Z0);const o=[];G.lose('crash');let n=0;while(G.state==='fly'&&n++<600){st();if(n>12)o.push(G.obsOn&&!!G.ops.tv.card)}return [n/60,o.every(Boolean),G.result]})()")
    ok('the strike that wins',1.9<r[0]<7 and r[1] and r[2]['win'],r)
    b.close()
def skip(p):
    b,g=boot(p)
    def one(n,each,lo,hi,setup="man(X0,Z0-1);put(X0,Z0)",lose="G.lose('crash')",ar=''):
        g.evaluate(f"arena({ar});P.buttons.fill(0);P.axes=[0,0,-.4,0,0,0,0,0];G.input.poll();0")
        r=g.evaluate("(()=>{"+setup+";return run(()=>{"+lose+"},"+each+")})()")
        obs=[x[0] for x in r['ph'] if x[2]];t0=obs[0] if obs else 0
        ok('skip: '+n,lo<=r['wait']<=hi and r['guard']>1,[r['wait'],r['ph']]);g.evaluate("P.axes=[0,0,-.4,0,0,0,0,0];P.buttons.fill(0);0");return r
    k="t=>{if(t>%s&&!window.z){window.z=1;dispatchEvent(new KeyboardEvent('keydown',{code:'%s'}));dispatchEvent(new KeyboardEvent('keyup',{code:'%s'}))}}"
    g.evaluate("window.z=0;0");one('nothing pressed',"()=>{}",1.4,1.6)
    g.evaluate("window.z=0;0");one('a key too early does nothing',k%('.2','Space','Space'),1.4,1.6)
    g.evaluate("window.z=0;0");r=one('Space',k%('.65','Space','Space'),.7,1.0);ok('  and it does not disarm the next one',g.evaluate("(()=>{for(let i=0;i<5;i++)st();return G.q.armed})()"))
    g.evaluate("window.z=0;0");one('a key with another use',k%('.65','KeyT','KeyT'),1.4,1.6)
    g.evaluate("window.z=0;0");one('R counts early too, but not before the words are read',k%('.15','KeyR','KeyR'),.7,.95)
    one('a button on the radio',"t=>{P.buttons[5]=t>.65?1:0}",.7,1.0)
    one('a flick',"t=>{P.axes[1]=t>.7?1:0}",.7,1.05)
    one('a stick held all the time is no flick',"t=>{P.axes[1]=1}",1.4,1.6)
    one('letting go of a stick is no flick',"t=>{P.axes[1]=t<.7?1:0}",1.4,1.6)
    one('lost drone',"t=>{P.buttons[5]=t>.6?1:0}",.55,.8,"put(X0,Z0,9);G.loadLive=false","G.lose('shot')")
    b.close()
def grenade(p):
    b,g=boot(p)
    for n,a,hit,words in [('a hit',"man(X0,Z0);man(X0+1,Z0)",'kill','2 DOWN'),('a miss',"man(X0,Z0-12)",'miss','MISS, 10 M SHORT'),('nobody',"",'miss','MISS, NOBODY THERE'),('our own',"man(X0,Z0,{own:1})",'own','OUR OWN'),('a tank',"T=G.units.vehicle('tank',X0,Z0,0)",'hurt','DAMAGED, NOT DESTROYED')]:
        g.evaluate("arena({frame:'bomber'});0")
        r=g.evaluate("""(()=>{let T;"""+a+""";const h=G.world.height(X0,Z0),hov=()=>{G.q.p=[X0,h+22,Z0+30];G.q.v=[0,0,0];G.q.w=[0,0,0]};look(X0,Z0,22,0,0);hov();EV.length=SAID.length=0;
          const s=G.sent;G.bomb.bang([X0,(T?T.box.y1:h)+.1,Z0],T?{u:T}:null,{o:{},v:[0,-20,-3]});const N=G.ops.tv.note;let n=0,seen=0;while(n++<200){st(hov);seen+=!!G.ops.tv.note}return [EV.filter(e=>e.ev==='strike').map(e=>e.hit),N.V.title,+(seen/60).toFixed(1),!!G.lost,G.sent-s,SAID,G.ops.tv.now.n]})()""")
        ok('grenade: '+n,r[0]==[hit] and r[1]==words and 1.2<r[2]<1.8 and not r[3] and not r[4] and r[6]==0,r)
    b.close()
def real(p):
    b,g=boot(p);g.evaluate("G.set.tempo='real';0")
    for n,f,lo,hi in [('hit',"man(X0,Z0-1);put(X0,Z0);return run(()=>G.lose('crash'))",2.4,5.6),('shot down',"put(X0,Z0,9);G.loadLive=false;return run(()=>G.lose('shot'))",1.3,3)]:
        g.evaluate("arena();0");r=g.evaluate("(()=>{"+f+"})()");ok('realistic: '+n,lo<=r['wait']<=hi and any(x[2] for x in r['ph']),[r['wait'],r['ph']])
    b.close()
def story(p):
    b,g=boot(p)
    g.evaluate("G.camp.from={id:'tur',beat:'kvern',m:{line:1,lost:{},krok:0,barn:1,fled:0}};G.start('tur');for(let i=0;i<20;i++)st();0")
    r=g.evaluate("run(()=>{G.ops.launch.t=99;G.ops.launch.hold='';G.loadLive=false;G.lose('shot')})");ok('a loss in a story',r['ph'][0][2]=='SHOT DOWN' and r['clear']<2.1,r['ph'])
    # the strike that lights the fuel: the result first, then the story's own picture, which waits for it
    r=g.evaluate("""(()=>{for(let i=0;i<30&&G.lost;i++)st();const S=G.story,k=S.k.tanks[0];G.ops.launch.t=99;G.ops.launch.hold='';G.q.p=[k.x,k.y+1,k.z];G.loadLive=true;EV.length=0;G.lose('crash');const o=[];let last='';for(let i=0;i<150;i++){st();const T=G.ops.tv,s=(T.view?'story':G.obsOn?'observer':'own')+'|'+(T.card?T.card.title:'')+'|'+(T.now.n>.3?'static':'');if(s!==last)o.push([+(i/60).toFixed(2),s]);last=s}return [EV.filter(e=>e.ev==='strike').map(e=>e.hit+' '+e.what),S.k.lit,o]})()""")
    ok('the fuel tank',r[0]==['kill Fuel tank'] and any('observer|FUEL TANK HIT' in x[1] for x in r[2]) and any(x[1].startswith('story||') for x in r[2]),r)
    # out of drones: MISSION FAILED, no new drone behind it, and back to the checkpoint through static when he asks for it
    g.evaluate("G.camp.from={id:'tur',beat:'veien',m:{line:1,lost:{},krok:0,barn:1,fled:0}};G.start('tur');for(let i=0;i<20;i++)st();0")
    r=g.evaluate("(()=>{G.left=0;let up=0,f=0;const o=run(()=>{G.ops.launch.t=99;G.ops.launch.hold='';G.loadLive=false;G.lose('shot')},()=>{const F=G.story.failed;if(F){f++;up+=!G.q.dead;if(f>240)F.go=true}},1500);return [f,up,o.wait,!!G.story.failed,G.story.beat.id,G.q.dead,G.left]})()");ok('out of drones: failed, then back to the checkpoint',r[0]>=240 and r[1]==0 and not r[3] and r[4]=='veien' and not r[5] and r[6]>0,r)
    b.close()
def angle(p):
    b,g=boot(p)
    H="const key=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c})),n=(k,f)=>{for(let i=0;i<k;i++)st(f)},tap=c=>{key(c,1);n(2);key(c,0);n(2)};const hov=()=>{G.q.p=[X0,60,Z0];G.q.v=[0,0,0];G.q.w=[0,0,0]};"
    g.evaluate("arena();G.set.tiltfive=30;look(X0,Z0,20,0,8);G.ops.launch.hold='';0")
    r=g.evaluate("(()=>{"+H+"const o=[G.tilt()];tap('ArrowUp');o.push(G.tilt(),G.camT.s);tap('ArrowDown');tap('ArrowDown');o.push(G.tilt());key('ArrowUp',1);n(60);key('ArrowUp',0);const a=G.tilt();n(30);o.push(a,G.tilt());tap('PageUp');o.push(G.tilt());o.push(JSON.parse(localStorage['frontlinje.set']).tiltfive,G.set.tiltseven);n(140);o.push(G.camT);return o})()")
    ok('radio, arrows',r[0]==30 and r[1]==31 and r[2]=='CAM 31°' and r[3]==29 and 36<=r[4]<=42 and r[5]==r[4] and r[6]==r[5]+1 and r[7]==r[6] and r[8]==30 and r[9] is None,r)
    r=g.evaluate("(()=>{"+H+"G.set.tiltfive=59;tap('PageUp');tap('PageUp');const a=[G.tilt(),G.camT.s];G.set.tiltfive=1;tap('PageDown');tap('PageDown');a.push(G.tilt(),G.camT.s);G.set.tiltfive=30;return a})()");ok('the ends',r==[60,'CAM 60°, MAX',0,'CAM 0°'],r)
    # a mission with a limit under his own angle: it stops, says why, and the saved angle stays as it was
    r=g.evaluate("(()=>{"+H+"G.m.tilt=15;const o=[G.tilt()];tap('ArrowUp');o.push(G.tilt(),G.camT.s);tap('ArrowDown');o.push(G.tilt(),G.set.tiltfive);G.m.tilt=undefined;o.push(G.tilt());return o})()");ok('a mission with a limit',r==[15,15,'CAM 15°, MISSION MAX',14,30,30],r)
    r=g.evaluate("(()=>{"+H+"G.set.tiltfive=14;G.m.tilt=15;tap('ArrowUp');tap('ArrowUp');const o=[G.tilt(),G.set.tiltfive,G.camT.s];G.m.tilt=undefined;G.set.tiltfive=30;return o})()");ok('from below up to the limit',r==[15,15,'CAM 15°, MISSION MAX'],r)
    g.evaluate("arena({frame:'bomber'});look(X0,Z0,20,0,0);0");r=g.evaluate("(()=>{"+H+"const a=G.tilt();tap('ArrowUp');return [a,G.tilt(),G.set.tiltbomber,G.set.tiltfive]})()");ok('the grenade drone has its own',r==[12,13,13,30],r)
    # without a radio the arrows are pitch
    g.evaluate("P.on=false;G.input.onlost=null;G.input.poll();arena();look(X0,Z0,20,0,8);0")
    r=g.evaluate("(()=>{"+H+"const o=[G.input.hasRadio,G.tilt()];key('ArrowUp',1);n(20);o.push(G.tilt(),G.rc.p>.3);key('ArrowUp',0);n(20);tap('PageUp');o.push(G.tilt());tap('PageDown');tap('PageDown');o.push(G.tilt());return o})()");ok('keyboard',r==[False,30,30,True,31,29],r)
    ok('on the Keys page','Page Up' in g.evaluate("document.querySelector('#keys').textContent"));b.close()
def save(p):
    for old,want in [('{"look":4,"feel":2,"tiltfive":28,"tiltseven":22,"tiltbomber":12}',[30,30,12]),('{"look":4,"feel":2,"tiltfive":35,"tiltseven":18,"tiltbomber":20}',[35,18,20]),('{"look":4,"feel":2,"cam":1,"tiltfive":28,"tiltseven":22,"tiltbomber":12}',[28,22,12]),(None,[30,30,12])]:
        b,g=page(p,640,400,init=f"localStorage.setItem('frontlinje.set',{json.dumps(old)});" if old else None);r=g.evaluate("[G.set.tiltfive,G.set.tiltseven,G.set.tiltbomber]");ok('saved angles '+str(old)[22:],r==want,r);b.close()
# a drawn frame, without time moving
def snap(g,n,dt=.001):
    g.evaluate(f"draw0.call(G,{dt});ui.ht=0;ui.tick(.3);0");g.screenshot(path=D+n+'.png')
LOOK={'hit':("T=G.units.vehicle('truck',X0,Z0-3,.9);T.v=6;put(X0+1.4,Z0-1.4,1)","G.lose('crash',{u:T})"),
 'men':("for(let i=0;i<3;i++)man(X0-1.6+i*1.5,Z0-1-i*.4);put(X0,Z0,1)","G.lose('crash')"),
 'miss':("T=G.units.vehicle('truck',X0-3,Z0-13,.9);T.v=6;put(X0,Z0,.6)","G.lose('crash')"),
 'hurt':("T=G.units.vehicle('tank',X0,Z0-3.6,0);put(X0,Z0,1.4)","G.lose('crash',{u:T})"),
 'own':("man(X0,Z0-2,{own:1});man(X0+1,Z0-3,{own:1});put(X0,Z0,1)","G.lose('crash')"),
 'shot':("put(X0,Z0,12)","G.lose('shot')"),
 'link':("put(X0,Z0,12);G.link.goneBy='jam';G.link.v=G.link.c=.02;G.link.fs=2;G.link.update=()=>{};{const o=G.link.reset;G.link.reset=function(){delete this.update;delete this.reset;o.call(this)}}","G.lose('link')")}
def look(p):
    only=[a for a in sys.argv[2:] if a in LOOK] or LOOK
    b,g=boot(p,1280,720)
    for n in only:
        a,f=LOOK[n]
        g.evaluate("arena({m:{base:{x:-250,z:700,yaw:0}}});G.input.poll();delete G.link.update;0");g.evaluate("let T;"+a+";G.ops.launch.hold='';for(let i=0;i<3;i++){G.world.update(.02,G.cam.position);draw0.call(G,.05)};"+f+";0")
        k=0
        for t in ([.05,.3,.7,1.0,1.15,1.35,1.5,1.62,1.75,2.1] if n not in('shot','link') else [.05,.3,.9,1.33,1.45,1.55,2.0]):
            g.evaluate(f"while(k_<{t}){{st();k_+=1/60;G.world.time+=0;if(k_>{t}-.1)G.post.u.time.value+=1/60}};0") if k else g.evaluate(f"window.k_=0;while(k_<{t}){{st();k_+=1/60}};0")
            k+=1;snap(g,f'{n}_{k:02d}_{int(t*100):03d}',.034);print(n,t,g.evaluate("[G.obsOn,G.ops.tv.card&&G.ops.tv.card.title,+G.ops.tv.now.n.toFixed(2),+G.ops.tv.now.s.toFixed(2)]"),flush=True)
    b.close()
# how often the brightness turns by a tenth or more: half of that is the number of flashes
def turns(v):
    o=[];ext=v[0];d=0
    for i,x in enumerate(v):
        if d and (x-ext)*d>0:ext=x
        elif abs(x-ext)>=.1:d=1 if x>ext else -1;ext=x;o.append(i)
    return o
# The picture as a whole must not flash: looked at whole and in four quarters, 30 pictures a second
def flash(p,calms=(False,)):
    for calm in calms:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);c=b.new_context(viewport={'width':480,'height':270},reduced_motion='reduce' if calm else 'no-preference');g=c.new_page();g.set_default_timeout(280000);g.on('pageerror',lambda e:print('ERR',e));g.add_init_script(MOCK);g.goto(URL+'#test');g.wait_for_function('window.ready');g.evaluate(open(ROOT+'/test/legacy.js').read());g.evaluate(SET2);g.evaluate("G.set.danger=0;G.set.tempo='high';0")
        g.evaluate("window.lc=document.createElement('canvas');lc.width=32;lc.height=18;window.lx=lc.getContext('2d',{willReadFrequently:true});window.lum=()=>{lx.drawImage(G.r.domElement,0,0,32,18);const d=lx.getImageData(0,0,32,18).data,o=[0,0,0,0,0],f=v=>(v/255)**2.2;for(let y=0;y<18;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,l=.2126*f(d[i])+.7152*f(d[i+1])+.0722*f(d[i+2]);o[0]+=l/576;o[1+(x>15)+2*(y>8)]+=l/144}return o};0")
        for n in ('hit','miss','shot'):
            a,f=LOOK[n]
            g.evaluate("arena({m:{base:{x:-250,z:700,yaw:0}}});let T;"+a+";G.ops.launch.hold='';G.camera(.01);for(let i=0;i<6;i++)draw0.call(G,.1);window.LUM=[lum()];"+f+";0")
            for i in range(12):g.evaluate("for(let i=0;i<5;i++){st();st();draw0.call(G,1/30);LUM.push(lum())};0")
            r=g.evaluate("LUM");T=[turns([x[q] for x in r]) for q in range(5)]
            worst=max(max([sum(1 for t in l if i<=t<i+30) for i in l] or [0])/2 for l in T)
            ok(f"no strobing: {n}{', reduced motion' if calm else ''}",worst<3,f'flashes in the worst second {worst}, turns {[len(l) for l in T]}, brightness {[round(x[0],2) for x in r[::3]]}')
        b.close()
def calm(p): flash(p,(True,))
def sound(p):
    b,g=page(p,480,300,init=MOCK)
    r=g.evaluate("['jam','hill','wood','far'].map(k=>{const L=G.link;L.goneBy=k;const s=new Set();for(let i=0;i<60;i++)s.add(G.ops.link());return [k,[...s].sort().join()]})");ok('the radio blames the range only when it was the range',all(('link.3' in v)==(k=='far') and 'link.1' in v for k,v in r),r)
    r=g.evaluate("""(async()=>{const S=await window.HS(),o={};for(const k of ['man','vehicle','hurt','miss','own','lost']){const X=new OfflineAudioContext(1,44100*.7,44100);S[k](X,X.destination,.01,3);const d=(await X.startRendering()).getChannelData(0);let pk=0,e=0,hi=0;for(let i=1;i<d.length;i++){pk=Math.max(pk,Math.abs(d[i]));e+=d[i]*d[i];hi+=(d[i]-d[i-1])**2}o[k]=[+pk.toFixed(2),+Math.sqrt(e/d.length).toFixed(3),+(hi/e).toFixed(3)]}return o})()""")
    ok('own sounds: peak, rms, brightness',all(.1<v[0]<1.6 for v in r.values()),r);b.close()
# The Front Line: roll chooses the next drone and never skips, everything else skips and never chooses
def choice(p):
    b,g=boot(p,640,360)
    def one(n,each,pick,lo,hi,radio=True):
        g.evaluate("P.on=true;P.buttons.fill(0);P.axes=[0,0,-.4,0,0,0,0,0];G.start('front');G.front.reel.next=null;window.z=0;for(let i=0;i<5;i++)st();G.front.stock.strike=9;G.front.stock.seven=9;G.front.pick='strike';G.units.enemies().length;"+("" if radio else "P.on=false;G.input.onlost=null;")+"G.input.poll();0")
        r=g.evaluate("(()=>{const q=G.q;G.ops.launch.hold='';q.p=[300,G.world.height(300,560)+1.2,560];q.v=[0,0,0];const e=G.units.man(300,559,{});G.loadLive=true;const o=run(()=>G.lose('crash'),"+each+");return [o.wait,G.front.pick,G.frame,o.ph.map(x=>x.slice(0,2)),G.input.hasRadio]})()")
        ok('choice: '+n,r[1]==pick and lo<=r[0]<=hi and r[2]==g.evaluate("G.front.pick") and r[4]==radio,r);return r[0]
    K="t=>{if(t>.7&&!window.z){window.z=1;dispatchEvent(new KeyboardEvent('keydown',{code:'%s'}))}if(t>1.1&&window.z===1){window.z=2;dispatchEvent(new KeyboardEvent('keyup',{code:'%s'}))}}"
    base=one('nothing',"()=>{}",'strike',1.3,2.2)
    one('a roll flick chooses, and does not skip',"t=>{P.axes[0]=t>.7&&t<.85?1:0}",'seven',base-.02,3)
    one('a flick into the corner chooses only',"t=>{const k=t>.7&&t<.85?1:0;P.axes[0]=k;P.axes[1]=k}",'seven',base-.02,3)
    one('a pitch flick skips and changes nothing',"t=>{P.axes[1]=t>.7&&t<.85?1:0}",'strike',.8,base-.4)
    one('a button skips and changes nothing',"t=>{P.buttons[5]=t>.65?1:0}",'strike',.8,base-.4)
    one('roll first, then a button',"t=>{P.axes[0]=t>.3&&t<.45?1:0;P.buttons[5]=t>.65?1:0}",'seven',.8,base-.4)
    one('arrow key chooses, and does not skip',K%('ArrowRight','ArrowRight'),'seven',base-.02,3,False)
    one('number key chooses, and does not skip',K%('Digit2','Digit2'),'seven',base-.02,3,False)
    b.close()
# At the size of his window, right after the start and with the radio talking: nothing about taking off while there is no picture, and no
# message over the words that say how it went.
def texts(p):
    b,g=boot(p,1280,745)
    g.evaluate("""G.post.render=()=>{};window.over=()=>{const c=G.ops.tv.card,H=innerHeight,L=[...document.querySelectorAll('#log p')].map(e=>[e.textContent,e.getBoundingClientRect()]).filter(l=>l[1].width);const y=c&&(c.hit==='lost'?[216,292]:[347,c.sub?417:390]).map(v=>v/500*H);
      return [L.filter(l=>/Ready for takeoff|Follow the arrow/.test(l[0])).length,c?L.filter(l=>l[1].top<y[1]&&l[1].bottom>y[0]).map(l=>l[0]).join(' | '):'',c?c.title:'']};0""")
    for n,f in (('missed',"G.link.fs=0;G.link.fell=false;G.link.v=G.link.c=1;G.loadLive=true;man(X0,Z0-9);G.lose('crash')"),('crashed',"G.loadLive=false;G.lose('crash')"),('shot down',"G.lose('shot')"),('link lost',"G.link.fs=2;G.link.fell=true;G.link.goneBy='jam';G.lose('crash')")):
        for when,sec in (('at once',3),('the radio talks',9)):
            r=g.evaluate("""([f,sec,talk])=>{window.X0=-250;window.Z0=640;arena();G.ops.launch.hold='';for(let i=0;i<sec*60;i++){const q=G.q;q.p=[-250,G.world.height(-250,640)+30,640];q.v=[0,0,0];st()}put(-250,640);
              if(talk){G.ops.radio.tell('th.mg');G.ops.radio.tell('gap.only.1');G.ops.radio.tell('gap.only.2');for(let i=0;i<20;i++)st();put(-250,640)}
              (0,eval)(f);let ready=0,bad=new Set(),t=new Set(),n=0;while(G.lost&&n++<900){st();draw0.call(G,1/60);const o=over();ready+=o[0];o[1]&&bad.add(o[2]+': '+o[1]);o[2]&&t.add(o[2])}
              let back=0;for(let i=0;i<90;i++){st();draw0.call(G,1/60);back+=over()[0]}return [ready,[...bad],[...t],+(n/60).toFixed(1),back]}""",[f,sec,when!='at once'])
            ok(f'words: {n}, {when}',r[0]==0 and not r[1] and r[2] and ('MISS' in r[2][0] if n=='missed' else 1) and (r[4]>0 or when!='at once'),r)
    b.close()
PARTS={'texts':texts,'ends':ends,'choice':choice,'skip':skip,'grenade':grenade,'real':real,'story':story,'angle':angle,'save':save,'flash':flash,'calm':calm,'sound':sound,'look':look}
if __name__=='__main__':
    a=sys.argv[1:]
    with sync_playwright() as p:
        for n in [x for x in a if x in PARTS] or [x for x in PARTS if x!='look']:PARTS[n](p)
    print('failed:',bad);sys.exit(bad>0)
