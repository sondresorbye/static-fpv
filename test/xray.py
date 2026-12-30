# The clips from the observer drone in Block 9, and the window that is lit in every part (src/story/clip.js, xray.js, block9plan.js).
# python3 xray.py [look [seconds ...]] [clips] [parts] [rules] [film]   -> /tmp/play-xray
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
OUT='/tmp/play-xray/';os.makedirs(OUT+'f',exist_ok=True)
# one picture as the game makes it, dt seconds later
FRAME="window.frame=(dt)=>{G.input.poll();for(let i=0;i<2;i++)G.fly(dt/2);G.world.update(dt,G.cam.position);G.fx.update(dt,G.cam.position);G.osd.k=0;G.draw(dt);ui.tick(dt)};0"
ok=lambda n,c,x='':print(('OK   ' if c else 'FAIL ')+n,x,flush=True)
def look(p,ts):
    b,g=boot(p,960,540);g.evaluate(FRAME);g.evaluate("G.start('blokk');G.fly(1/60);0");t=0
    for x in ts:
        g.evaluate("(n)=>{while(G.story.film&&G.story.film.t<n-.1)G.fly(1/30);for(let i=0;i<3;i++)frame(1/30)}",x)
        g.screenshot(path=OUT+f'f/look{x:g}.png');print(x,g.evaluate("[G.story.film&&G.story.film.t,G.t,G.story.t]"),flush=True)
    b.close()
PARTS=['fourth','stairs','third','gun','open','cross']
# the first picture of every part, from its checkpoint, when the picture has settled. at: seconds of flight
def parts(p,at=.9,pr=PARTS,name='parts'):
    b,g=boot(p,960,540);g.evaluate(FRAME);l=[]
    for x in pr:
        g.evaluate("(b)=>{G.camp.from={id:'blokk',beat:b,m:{lost:{},hurt:{},own:0,tank:0}};G.start('blokk');G.set.mode='acro';P.axes=[0,0,-1,0,0,0,0,0];while(G.story.film)G.fly(1/30);G.ops.launch.air=9}",x)
        g.evaluate("(n)=>{let i=0;while(G.t<n-.1&&i++<200)G.fly(1/60);for(i=0;i<3;i++)frame(1/30)}",at)
        f=OUT+f'f/{name}_{x}.png';g.screenshot(path=f);l.append(f);print(x,g.evaluate("[G.t,G.q.p.map(v=>+v.toFixed(1)),G.q.dead,G.story.cue&&G.story.cue.t]"),flush=True)
    b.close();sheet(l,name)
# two pictures of the clip of every part. go: starts at the part, as if he had just come to it
CLIP="(b)=>{G.camp.from=b==='fourth'?null:{id:'blokk',beat:b,m:{lost:{},hurt:{},own:0,tank:0}};G.start('blokk');G.set.mode='acro';P.axes=[0,0,-1,0,0,0,0,0];for(let i=0;i<70;i++){G.ops.launch.air=9;G.fly(1/60)}if(b!=='fourth'){G.story.due=b;G.story.offer()}}"
def clips(p,pr=PARTS[1:],ts=(1.4,3)):
    b,g=boot(p,960,540);g.evaluate(FRAME);l=[]
    for x in pr:
        g.evaluate(CLIP,x)
        for t in ts:
            g.evaluate("(n)=>{while(G.story.film&&G.story.film.t<n-.1)G.fly(1/30);for(let i=0;i<3;i++)frame(1/30)}",t)
            f=OUT+f'f/clip_{x}_{t:g}.png';g.screenshot(path=f);l.append(f)
        print(x,g.evaluate("[G.story.film&&G.story.film.t,G.t]"),flush=True)
    # the small one in the corner, while he flies
    g.evaluate("(b)=>{G.camp.from={id:'blokk',beat:b,m:{lost:{},hurt:{},own:0,tank:0}};G.start('blokk');G.set.mode='acro';for(let i=0;i<40;i++){G.ops.launch.air=9;G.fly(1/60)}}","third")
    g.evaluate("G.story.show(G.story.def.corner(G.story));for(let i=0;i<8;i++)frame(1/15);0");f=OUT+'f/clip_corner.png';g.screenshot(path=f);l+=[f]
    b.close();sheet(l,'clips')
# every clip of another mission, some pictures of each: xray.py mission tur
GO="""window.hov=()=>{P.axes=[0,0,G.q.dead?-1:Math.min(1,G.q.hover/Math.max(.6,G.q.rotate(0,1,0,[])[1]))*2-1,0,0,0,0,0]};
window.one=()=>{if(window.park&&!G.q.dead){G.q.p=park.slice();G.q.v=[0,0,-1]}hov();G.input.poll();G.fly(1/60)};
window.cur=()=>G.reel&&(G.reel.film||G.reel.side);
window.till2=(f,n)=>{while(n-->0&&!f())one();return !!f()};0"""
def mission(p,m,ts=(1,2.4,-1)):
    b,g=boot(p,960,540);g.evaluate(FRAME);g.evaluate(GO);l=[]
    g.evaluate("(m)=>{G.camp.from=null;G.start(m);G.set.mode='acro'}",m)
    if m=='bro':ts=(1.5,3.25,-1)
    todo=['start',2,3,4,5,6] if m=='front' else g.evaluate("Object.keys(G.story.def.clips)")
    for n,x in enumerate(todo):
        if m=='front' and n: g.evaluate("([n,k])=>{const d=G.front;G.q.dead||G.lose('reset');G.threats.update=()=>{};G.front.req.length=0;d.part=n;d.k=k;d.done=d.act+1;window.park=[20,G.world.height(20,470)+6,470];d.req.length=0;d.reel.end()}",[x,[0,0,94,194,298,406,508][x]+.1])
        elif n: g.evaluate("(x)=>{const S=G.story,b=S.def.beats.find(b=>b.id===x);if(b.cp)G.camp.skip();else{S.col&&(S.col.l.forEach((c,i)=>{c.d.at+=90;c.v.y=undefined;c.d.move(0)}));S.begin(x);S.m.over=-50}}",x)
        r=g.evaluate("till2(cur,60*60)")
        if not r:print('NOT SHOWN',x,g.evaluate("[G.t,G.story&&G.story.beat.id]"));continue
        L=g.evaluate("cur().len")
        for t in ts:
            t=L-.3 if t<0 else t
            g.evaluate("(n)=>{const c=cur();if(!c)return;let k=0;while(cur()===c&&c.t<n-.1&&k++<900)one();hov();for(let i=0;i<3;i++)frame(1/30)}",t)
            f=OUT+f'f/{m}_{x}_{t:.1f}.png';g.screenshot(path=f);l.append(f)
        print(m,x,g.evaluate("cur()&&cur().t"),flush=True)
        g.evaluate("(()=>{const c=cur();if(c)c.end()})()")
    b.close();sheet(l,'clips_'+m,3)
def sheet(l,name,c=2):
    import subprocess
    a=[];[a.extend(['-i',f]) for f in l]
    subprocess.run(['ffmpeg','-loglevel','error','-y',*a,'-filter_complex',f"xstack=inputs={len(l)}:layout="+'|'.join(f'{i%c*960}_{i//c*540}' for i in range(len(l))),'-frames:v','1',OUT+name+'.png'],check=True)
def rules(p):
    b,g=boot(p,960,540);g.evaluate(FRAME)
    # what is drawn, and a picture of the house from outside, with the men held still
    g.evaluate('''window.calls=()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(1/30);const i=G.r.info.render;G.r.info.autoReset=true;return [i.calls,i.triangles]};
     window.mats=()=>{const S=G.story,s=G.units.soldiers;return JSON.stringify([...S.h.meshes.map(m=>[m.material.uuid,m.visible]),...S.stage.g.children.map(m=>[m.material&&m.material.uuid,m.visible]),...s.mesh.map(m=>[m.material.uuid,m.material.transparent,m.renderOrder]),s.U.uPlan.value,G.scene.children.length])};
     window.still=()=>{const S=G.story,c=G.cam,a=S.h.w(-42,22,50),b=S.h.w(-3,8.4,0),R=Math.random,rnd=G.post.u;G.units.soldiers.dt=0;c.position.set(...a);c.lookAt(...b);c.updateMatrixWorld();c.fov=60;c.updateProjectionMatrix();G.world.update(0,c.position);rnd.time.value=1;for(let i=0;i<8;i++)G.post.render(G.scene,c,.5,0);const gl=G.r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,d=new Uint8Array(w*h*4);G.post.render(G.scene,c,.5,0);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,d);return d};
     window.diff=(a,b)=>{let s=0,n=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));s+=d;if(d>24)n++}return [+(s/(a.length/4)).toFixed(2),+(n/(a.length/4)*100).toFixed(2)]};0''')
    film="[!!G.story.film,G.story.beat.id,G.state]"
    # the reference: the same mission without the look at all
    g.evaluate("window.go0=()=>{G.start('blokk');G.fly(1/60)};G.start('blokk');0");before=g.evaluate("(()=>{window.m0=mats();G.fly(1/30);window.m1=mats();G.fly(1/30);G.fly(1/30);while(G.story.film)G.fly(1/30);window.m2=mats();return [m0===m2,m0!==m1,m0===m2?'':m0+' > '+m2]})()")
    ok('materials: changed while it lasts, and the same ones afterwards',before[0] and before[1],before[2][-900:])
    g.evaluate("G.camp.mem.d.at={id:'blokk',beat:'fourth',m:{lost:{},hurt:{},own:0,tank:0},left:6};G.camp.play('blokk',true);0")
    ok('not shown when he continues from the checkpoint',g.evaluate(film)==[False,'fourth','fly'],g.evaluate(film))
    g.evaluate("for(let i=0;i<5;i++)frame(1/60);G.ops.tv.reset();G.post.u.air.value.set(0,0,0,0);window.p0=still();G.draw(0);window.c0=calls();go0();0")
    r=g.evaluate("(()=>{const s=G.story,q=G.q.p.slice(),y=s.stage.actors.map(a=>[a.m.x,a.m.y,a.m.z].join()).join(),h=s.hold,B=G.q.soc,w=[];let n=0,c=0;while(s.film&&n<900){G.fly(1/60);n++;if(n===240){for(let i=0;i<2;i++)frame(1/60);n+=2;c=calls()}}return [n/60,G.t,s.t,q.join()===G.q.p.join(),y===s.stage.actors.map(a=>[a.m.x,a.m.y,a.m.z].join()).join(),h===s.hold,B===G.q.soc,G.left,s.log.filter(l=>/shot|hit|lost/.test(l[2])).length,c,G.q.armed,G.q.dead]})()")
    ok('it lasts 6 to 8.5 seconds',6<=r[0]<=8.5,r[0]);ok('the clock, the men, the hold and the drone stand still',r[1]<.02 and r[2]<.02 and all(r[3:7]) and r[8]==0 and r[10] and not r[11],r)
    k=g.evaluate("(()=>{for(let i=0;i<5;i++)frame(1/60);G.ops.tv.reset();G.post.u.air.value.set(0,0,0,0);const p=still();const o=diff(p0,p),again=diff(p,still());G.draw(0);return [o,again,c0,calls(),G.r.info.memory.geometries,G.r.info.programs.length]})()")
    ok('the same picture afterwards',k[0][1]<=k[1][1]+.4,k[:2]);ok('and the same number of draw calls',abs(k[2][0]-k[3][0])<=2,(k[2],k[3]));print('     while it lasts:',r[9],'calls, triangles')
    # skipped, in every way there is
    for n,j in (('Enter',"dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}))"),('Space',"dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))"),('a button on the radio',"P.buttons=P.buttons.map((b,i)=>i===2?{pressed:true,value:1}:b)"),('throttle down, roll right',"P.axes=[.95,0,-1,0,0,0,0,0]")):
        r=g.evaluate("(j)=>{P.axes=[0,0,-1,0,0,0,0,0];go0();const s=G.story,B=P.buttons;const st=()=>{G.input.poll();G.fly(1/60)};for(let i=0;i<60;i++)st();const a=!!s.film;(0,eval)(j);let n=0;while(s.film&&!s.film.skipped&&n<200){st();n++}while(s.film)st();P.buttons=B;P.axes=[0,0,-1,0,0,0,0,0];const m=mats();for(let i=0;i<20;i++)st();return [a,n,G.q.armed,s.t>.1,s.log.length>0,m===m]}",j)
        ok('skipped with '+n,r[0] and r[1]<=(22 if 'roll' in n else 2) and r[2] and r[3],r)
    r=g.evaluate("(()=>{go0();const s=G.story;const st=()=>{G.input.poll();G.fly(1/60)};P.axes=[.95,0,-1,0,0,0,0,0];for(let i=0;i<60;i++)st();const a=!!s.film;P.axes=[0,0,-1,0,0,0,0,0];return a})()");ok('a stick that is held from before does not skip it',r)
    # not again
    r=g.evaluate("(()=>{const s=G.story;while(s.film)G.fly(1/30);for(let i=0;i<120;i++)G.fly(1/60);s.cue.t=99;s.retry();for(let i=0;i<70;i++)G.fly(1/60);return [!!s.film,s.tries,s.beat.id,s.cue&&s.cue.t<2]})()");ok('not shown when the part is flown again, but the window is',r==[False,1,'fourth',True],r)
    r=g.evaluate("(()=>{go0();G.fly(1/30);G.fly(1/30);const s=G.story,m=s.h.meshes[0],a=m.material===G.world.ruinMat;G.toMenu();return [a,m.material===G.world.ruinMat,!!G.story,G.units.soldiers.U.uPlan.value]})()");ok('left in the middle of it: everything is put back',r==[False,True,False,0],r)
    r=g.evaluate("(()=>{go0();G.fly(1/30);const s=G.story,t=s.film.t;G.pause();for(let i=0;i<30;i++)G.frameStep(1/60);const a=s.film&&s.film.t===t;G.resume();G.fly(1/30);return [a,s.film.t>t]})()");ok('waits while the game is paused',r==[True,True],r)
    # in the middle of the flight: everything waits, and the drone goes on as it was
    g.evaluate("(b)=>{G.camp.from={id:'blokk',beat:b,m:{lost:{},hurt:{},own:0,tank:0}};G.start('blokk');G.set.mode='acro';P.axes=[.2,.1,-.3,.1,0,0,0,0];for(let i=0;i<50;i++){G.ops.launch.air=9;G.input.poll();G.fly(1/60)}}","stairs")
    r=g.evaluate('''(()=>{const s=G.story,S=()=>JSON.stringify([G.t,s.t,G.q.p,G.q.v,G.q.q,G.q.w,G.q.soc,G.units.men.map(m=>[m.x,m.y,m.z,m.yaw,m.pose,m.alive]),G.left]);const a=S();s.due='stairs';s.offer();const on=!!s.film;let n=0,lead=0,obs=0;P.axes=[0,0,-.3,0,0,0,0,0];
      while(s.film&&n<600){G.input.poll();G.fly(1/60);n++;if(s.film&&s.film.lead!==undefined){lead++;if(G.obsOn)obs++}}const same=a===S(),v=G.q.v.slice(),p=G.q.p.slice();G.input.poll();G.fly(1/60);return [on,+(n/60).toFixed(2),+(lead/60).toFixed(2),obs,same,+Math.hypot(...G.q.v.map((x,i)=>x-v[i])).toFixed(3),+Math.hypot(...G.q.p.map((x,i)=>x-p[i])).toFixed(3),+Math.hypot(...v).toFixed(1),G.q.dead]})()''')
    ok('a part: it all stands still, his own picture for the last 0.9 s, and the drone goes on with the same speed',r[0] and 3.5<r[1]<5 and .8<r[2]<1 and r[3]==0 and r[4] and r[5]<.5 and not r[8],r)
    r=g.evaluate("(()=>{const s=G.story;s.due='third';G.q.dead=true;G.lost={why:'crash',t:0,p:G.q.p.slice(),dir:[0,0,0]};s.offer();const a=!!s.film;G.q.dead=false;G.lost=null;s.offer();const b=!!s.film;G.fly(1/30);s.film.end();return [a,b]})()");ok('waits until he has a drone',r==[False,True],r)
    r=g.evaluate("(()=>{const s=G.story,t=G.t;s.show(s.def.corner(s));let n=0;while(s.side&&n<400){G.ops.launch.air=9;G.input.poll();G.fly(1/60);G.ops.cut.draw(1/60,false);n++}return [n/60,G.t-t,!!s.film,G.ops.cut.t]})()");ok('in the corner: nothing stops, and it goes away',3<r[0]<4.2 and abs(r[0]-r[1])<.1 and not r[2] and r[3]==-1,r)
    # ten times over: nothing is left behind
    r=g.evaluate("(()=>{const o=[];for(let i=0;i<6;i++){go0();for(let k=0;k<4;k++)frame(1/30);G.story.film.end();frame(1/30);G.toMenu();o.push([G.r.info.memory.geometries,G.r.info.programs.length,G.scene.children.length])}return o})()");ok('nothing piles up',r[2]==r[5],r)
    # every part has its opening, and a new one only when the way in is another
    for x in PARTS:
        r=g.evaluate("(b)=>{G.camp.from={id:'blokk',beat:b,m:{lost:{},hurt:{},own:0,tank:0}};G.start('blokk');const s=G.story;let n=0,seen=0,back=0;for(let i=0;i<60*4.5;i++){G.ops.launch.air=9;G.fly(1/60);if(s.cue&&s.cue.o&&s.cue.t<2.8)n++}const o=s.cue&&s.cue.o;if(!o)return null;const w=s.h.w(o.x,o.y,o.z),f=G.ops.launch.from,d=[w[0]-f.x,w[2]-f.z],L=Math.hypot(...d);return [o.id,o.name||'Your way in',+(n/60).toFixed(1),+(Math.acos((-Math.sin(f.yaw)*d[0]-Math.cos(f.yaw)*d[1])/L)*57.3).toFixed(0),Math.round(L)]}",x)
        ok(f'{x}: lit for two to three seconds, and in front of him',r and 2<=r[2]<=3 and r[3]<40,r)
    b.close()
# the look and the first seconds of the flight, with the game's own sound: made in an OfflineAudioContext that is stopped at every picture
AUDIO="""window.LEN=16;const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};"""
NEXT="""window.FR=0;window.next=async()=>{for(let i=0;i<2;i++){G.input.poll();if(G.story.film||G.t<1.3)P.axes=[0,0,-1,0,0,0,0,0];else pilot();G.fly(1/60)}G.world.update(1/30,G.cam.position);G.fx.update(1/30,G.cam.position);G.draw(1/30);ui.tick(1/30);FR++;const p=AC.suspend(FR/30);if(FR===1)window.DONE=AC.startRendering();else AC.realResume();await p};
window.wav=async()=>{AC.realResume();const b=await DONE,n=Math.round(FR/30*48000),o=new Int16Array(n*2);for(const c of [0,1]){const d=b.getChannelData(c);for(let i=0;i<n;i++)o[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};0"""
def film(p,sec=11.5,name='intro'):
    import base64,subprocess,shutil
    D=OUT+name+'/';shutil.rmtree(D,ignore_errors=True);os.makedirs(D)
    b,g=page(p,960,540,init=MOCK+AUDIO);g.evaluate(BOT);g.evaluate(PILOT);g.evaluate(NEXT);g.evaluate(skill('blokk','good')+";window.step=()=>{};window.pilot=go1;0")
    g.evaluate("const st=G.snd.start;G.snd.start=()=>{};G.start('blokk');delete G.snd.start;G.set.mode='acro';G.snd.start();0")
    n=round(sec*30)
    for i in range(n):g.evaluate("next()");g.screenshot(path=f'{D}{i:04}.png')
    open(D+'s.pcm','wb').write(base64.b64decode(g.evaluate("wav()")));print(n,'pictures',g.evaluate("[G.t,G.q.dead,G.lost&&G.lost.why,G.q.p]"));b.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',D+'%04d.png','-f','s16le','-ar','48000','-ac','2','-i',D+'s.pcm','-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',OUT+name+'.mp4'],check=True)
if __name__=='__main__':
    a=sys.argv[1:] or ['rules']
    with sync_playwright() as p:
        if 'look' in a:look(p,[float(x) for x in a if x.replace('.','').isdigit()] or [.3,1,2.3,3.4,4.4,5.4,6.6,7.4])
        if 'parts' in a:parts(p)
        if 'clips' in a:clips(p)
        if 'rules' in a:rules(p)
        if 'film' in a:film(p)
        if 'mission' in a:[mission(p,m) for m in a[a.index('mission')+1:]]
