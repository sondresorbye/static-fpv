# What the game costs, mission by mission, flown by the scripted pilots in Chrome with a picture for every 1/60 s at the size of a MacBook Air.
# There is no graphics card here, so nothing is painted (cost.js): draw calls, triangles, passes, uploads, compiled shaders, memory and the
# milliseconds of the game's own code are measured. How long the card needs is not.
# python3 cost.py [moments, with + between those that share a page: tur daggry kroner blokk tower blind wire bro fall fattack fdig fduel fwaits fhunt fend course free wiretest train tcut tlight tend lastbus gateroad gate blood slit out snow sfence shangar sworks, and intro: the opening film] [sec=200] [out=/tmp/cost] [prof: where the memory and the time go] [gc=1: how long the memory collections take] [jobs=3: 1 for honest milliseconds] [quality=med] [seed=1: another flight] [beat=hunter: from this checkpoint]
import sys,os,json,time,subprocess
A=[a for a in sys.argv[1:] if '=' not in a and a!='prof'];O=dict(a.split('=') for a in sys.argv[1:] if '=' in a);PROF='prof' in sys.argv
ALL=['intro','tur','daggry','kroner','blokk','tower','blind','wire','bro','fall','fattack','fdig','fduel','fwaits','fhunt','fend','course','free','wiretest','train','tcut','tlight','tend','lastbus','gateroad','gate','blood','slit','out','ship','lanes','engine','boat','deck','snow','sfence','shangar','sworks','night','neyes','nway','nhome','nlights'];NIGHT={'night':'passengers','neyes':'eyes','nway':'way','nhome':'home','nlights':'lights'};SNOW={'snow':'storm','sfence':'fence','shangar':'hangar','sworks':'works'};BUS={'gateroad':'hunter','gate':'gate'};OUTD=O.get('out','/tmp/cost');os.makedirs(OUTD,exist_ok=True)
if len(A)!=1:
    # one process for each, three at a time
    T=A or ALL;run=[];T=T[:];bad=0
    while T or run:
        while T and len(run)<int(O.get('jobs',3)):
            m=T.pop(0);run.append((m,subprocess.Popen([sys.executable,__file__,m,*[f'{k}={v}' for k,v in O.items()],*(['prof'] if PROF else [])],stdout=open(f'{OUTD}/{m}.txt','w'),stderr=subprocess.STDOUT)))
        for r in run[:]:
            if r[1].poll() is not None: bad+=r[1].returncode!=0;run.remove(r);print(open(f'{OUTD}/{r[0]}.txt').read(),flush=True)
        time.sleep(.5)
    sys.exit(bool(bad))
from lib import *
import lib,camp
from playwright.sync_api import sync_playwright as chrome
if PROF:
    # with the names of the functions
    subprocess.run(['node','build.mjs'],cwd=lib.ROOT,env={**os.environ,'PLAIN':'1','OUT':OUTD+'/plain'},check=True,stdout=subprocess.DEVNULL);lib.URL='file://'+OUTD+'/plain/static.html'
MS=A[0].split('+');SEC=float(O.get('sec',240));lib.ARGS+=['--enable-precise-memory-info','--js-flags=--max-semi-space-size=16','--disable-background-timer-throttling']
TRAIN={'train':'open','tcut':'cut','tlight':'light','tend':'engine'} # the parts of The Train, each from its checkpoint
SHIP={'lanes':'lanes','engine':'down','boat':'fast','deck':'home'}
FRONT={'fattack':'attack','fdig':'dig','fduel':'duel','fwaits':'waits','fhunt':'hunt','fend':'end'} # and of The Front Line
mid=lambda M:'ship' if M in SHIP else 'tur' if M=='intro' else 'blood' if M in('slit','out') else 'train' if M in TRAIN else 'lastbus' if M in BUS else 'snow' if M in SNOW else 'nightdrive' if M in NIGHT else 'front' if M in FRONT else 'bro' if M=='fall' else M
CAMP=mid(MS[0]) in('tur','daggry','kroner','blokk','tower','bro')
init=camp.MOCK+open('cost.js').read()+f";localStorage.setItem('frontlinje.set',JSON.stringify({{look:4,quality:'{O.get('quality','med')}'}}));Object.defineProperty(window,'devicePixelRatio',{{value:2}});"
def report(M,R,end,t0):
    q=lambda l,p:sorted(l)[min(len(l)-1,int(len(l)*p))] if l else 0
    D=[r for r in R if r[3]>0];ms=[r[1] for r in D];keys=['physics','AI and mission','effects','HUD','sound','poses and plants','drawing','other']
    for r in D:r[15]['other']=r[1]-sum(r[15].values())
    print(f"== {M}  {len(D)} frames, {time.time()-t0:.0f} s, end {end}")
    print(f"   calls {q([r[3] for r in D],.5):.0f} median, {max(r[3] for r in D)} most | triangles {q([r[4] for r in D],.5)/1e6:.2f} M, {max(r[4] for r in D)/1e6:.2f} M | shadow {q([r[5] for r in D],.5)} calls {q([r[6] for r in D],.5)/1e6:.2f} M | passes {q([r[7] for r in D],.5)}, {max(r[7] for r in D)} | full screen {q([r[8] for r in D],.5)} | gl calls {q([r[9] for r in D],.5)}, {max(r[9] for r in D)}")
    print(f"   ms {q(ms,.5):.2f} median, {q(ms,.99):.2f} at 99 %, {max(ms):.1f} worst | memory {sum(r[2] for r in D)/len(D)/1024:.0f} kB a frame, {sum(r[2] for r in D)/len(D)*60/1e6:.1f} MB/s, {sum(r[18] for r in D)} collections | uploads {sum(r[13]+r[14] for r in D)/len(D)/1024:.0f} kB a frame")
    print('   '+'  '.join(f"{k} {sum(r[15].get(k,0) for r in D)/len(D):.2f}/{q([r[15].get(k,0) for r in D],.99):.2f}" for k in keys))
    late=D[3:];print(f"   in the middle of play: {sum(r[10] for r in late)} shaders in {sum(r[10]>0 for r in late)} frames, {sum(r[11] for r in late)} new textures or targets, {sum(r[12] for r in late)} new buffers")
    B={}
    for r in D:B.setdefault(r[0],[]).append(r)
    for k,l in B.items():
        if len(l)>60:print(f"     {k:12s} {len(l):6d} frames  calls {q([r[3] for r in l],.5)}/{max(r[3] for r in l)}  tri {q([r[4] for r in l],.5)/1e6:.2f}/{max(r[4] for r in l)/1e6:.2f} M  ms {q([r[1] for r in l],.5):.2f}/{q([r[1] for r in l],.99):.2f}  {sum(r[2] for r in l)/len(l)/1024:.0f} kB")
    print('   first use: '+' | '.join(f"{r[17]} s {r[0]}: {r[10]} sh {r[11]} tex {r[12]} buf {(r[13]+r[14])/1e6:.1f} MB {r[1]:.0f} ms {r[20][:260]}" for r in late if r[10] or r[11] or r[12]>3)[:3500])
    print('   longest: '+' | '.join(f"{r[1]:.0f} ms at {r[17]} s {r[0]} ({max(r[15],key=r[15].get)} {max(r[15].values()):.0f}){' gc' if r[18] else ''} {r[20][:50]}" for r in sorted(late,key=lambda r:-r[1])[:12]))
STOPPED=0
with chrome() as c:
    b,g=page(c,1440,790,init=init,clock=int(O.get('seed',1)))
    g.evaluate("window.snd0=G.snd.start.bind(G.snd);0")
    if CAMP:
        g.evaluate(camp.BOT);g.evaluate(camp.PILOT);g.evaluate(open('pilots.js').read());g.evaluate(open('chasepilot.js').read());g.evaluate(camp.HARD);g.evaluate(camp.AGAIN)
    else:
        import all as W
        for s in W.PARTS: g.evaluate(s)
        g.evaluate(open('pilots.js').read())
    g.evaluate("G.set.danger=1;G.snd.start=snd0;G.set.voice='on';COST.watch(G);COST.listen(G);0")
    for M in MS:
        MID=mid(M);g.evaluate("G.state!=='menu'&&G.toMenu();COST.rows=[];COST.gc=0;0")
        if MID=='blind': g.evaluate(open('blind.js').read());g.evaluate("Object.assign(PI,{way:'know',late:.18,off:.7,v:30,turns:1});G.set.mode='acro';G.snd.start=snd0;window.brain0=()=>{pilot();step()};0")
        elif MID=='front': g.evaluate("window.PI={miss:.4,late:.12}");g.evaluate(open('frontpilot.js').read());g.evaluate("G.set.mode='acro';G.snd.start=snd0;window.brain0=()=>{pilot();step()};0")
        elif MID=='train':
            src=open('train.mjs').read()
            g.evaluate("()=>{"+src[src.index('  const cl = (v, a, b)'):src.index("  process.on('message'")]+"P.on=true;G.set.mode='angle';window.brain0=()=>{const S=G.story;if(S&&!G.q.dead)fly(S,'B');else P.axes=[0,0,-1,0,0,0,0,0];step();if(window.WRECK&&S.t>1.5){const T=S.train,p=T.world(T.engine,1.34,2.45,-3.1);WRECK=0;S.U.fx.blast(p[0],p[1],p[2],1,{})}}}")
        elif MID=='lastbus':
            g.evaluate(open('buspilot.js').read()+";G.set.mode='angle';G.snd.start=snd0;G.start('lastbus');window.BP=busPilot('B',5);G.toMenu();window.PAD=G.input.kind==='pad'?G.input.id:'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)';navigator.getGamepads=()=>[{id:PAD,index:0,connected:true,mapping:'',timestamp:performance.now(),axes:BP.P.axes.slice(),buttons:Array.from({length:24},()=>({pressed:false,value:0}))}];window.brain0=()=>{const S=G.story;if(S&&!S.wait&&!S.failed&&!S.film)BP.fly(S);step()};BP.fresh();0")
        elif MID in('wiretest','wire'):
            src=open('tower/pilot.mjs').read()
            g.evaluate("()=>{const skill='clean',seed=1;"+src[src.index('export const SKILL'):src.index('// ---- the four parts')].replace('export ','')+""+open('wire/hands.js').read()+(open('wire/whole.js').read()+";G.set.danger=0;window.mind=pilotAll" if MID=='wire' else ";window.mind=sticks")+";G.set.mode='acro';window.brain0=()=>{mind();window.step()}}")
        elif MID=='ship': # hands and lines from ship/
            import re
            cut=lambda f:re.sub(r'(?m)^(import .*$|export )','',open('ship/'+f).read())
            g.evaluate('{'+cut('hands.mjs')+cut('../../src/story/shipplan.js')+cut('pilot.mjs').split('if (typeof process')[0]+";delete G.input.read;window.SHIP=()=>pilot('clean',1);0}")
            g.evaluate("window.brain0=()=>{window.SP=window.SP||SHIP();SP.step(()=>{const t=SP.H.st;P.on=true;P.axes=[t.r,t.p,t.t*2-1,t.y,0,0,0,0];step()})};0")
        elif MID=='blood': # the pilot of blood/pilot.mjs, on the sticks of ACRO
            src=open('blood/pilot.mjs').read();g.evaluate('{const skill="knows",seed=1,opt={},A=[];'+(open('../src/story/bloodplan.js').read()+src[src.index('export const SKILL'):src.index('export { step, st }')]).replace('\nexport ','\n')+";G.set.mode='acro';delete G.input.read;window.brain0=()=>{const S=G.story;if(S&&!G.q.dead&&!G.ops.launch.hold)decide(S);else{st.r=st.p=st.y=0;st.t=G.q.hover}P.axes=[st.r,st.p,st.t*2-1,st.y,0,0,0,0];window.step()}}0")
        elif MID=='snow':
            # the pilot from test/snow/pilot.mjs, who knows the way
            src=open('snow/pilot.mjs').read();src=src[src.index('export const SKILL'):src.index('function step() {')].replace('export ','')
            g.evaluate("{const skill='knows',seed=4;"+src+";window.brain0=()=>{const S=G.story;if(S&&!G.q.dead&&!G.ops.launch.hold)decide(S),hands(),Object.assign(G.input,{});else(st.r=st.p=st.y=0),(st.t=G.q.hover);step()}}0")
        elif MID=='nightdrive': # the pilot from test/night.mjs
            g.evaluate(open('chasepilot.js').read().replace('G.input.poll();\n    G.fly(1 / 60);\n    G.world.time += 1 / 60;','window.step();')+';'+open('nightpilot.js').read()+";window.chaseAcro=true;chasePilot('knows',4001);window.brain0=chaseStep;0")
        elif CAMP: g.evaluate(camp.skill(MID,{'blokk':'B','bro':'B','kroner':'B'}.get(MID,'good'))+';window.brain0=go1;0')
        else: g.evaluate("G.set.mode=G.mid==='course'?G.set.mode:'angle';window.WV=1;window.SUP=1;window.TT=null;window.S={};WHO='B';window.one=window.one0||(window.one0=window.step);window.brain0=()=>{brain();wits();help();step()};0")
        ps=None
        if PROF:
            s=g.context.new_cdp_session(g);s.send('Profiler.enable');s.send('HeapProfiler.enable')
        g.evaluate(f"simSeed({4710+int(O.get('seed',1))});COST.skip=true;window.step=()=>COST.frame();0")
        # the bridge comes down: from its own checkpoint
        if M=='intro': g.evaluate("G.camp.watch=true;window.brain0=step;G.start('tur');window.lastS=G.story;0")
        elif M=='fall': g.evaluate("G.camp.from={id:'bro',beat:'fall',m:{line:1,lost:{},hurt:{},own:0}};G.start('bro');window.lastS=G.story;0")
        elif M in TRAIN and M!='train': g.evaluate(f"G.camp.from={{id:'train',beat:'{TRAIN[M]}',m:{{}}}};G.start('train');window.lastS=G.story;window.WRECK={int(M=='tend')};if(WRECK)G.story.train.s=3705;0")
        elif M in('slit','out'): g.evaluate("(b)=>{G.camp.from={id:'blood',beat:b,m:{deg:5.6}};G.start('blood');G.set.mode='acro';window.lastS=G.story}",M)
        elif M in SNOW: g.evaluate("(b)=>{G.camp.from={id:'snow',beat:b,m:{}};G.start('snow');G.set.mode='acro';window.lastS=G.story}",SNOW[M])
        elif M in NIGHT: g.evaluate("(b)=>{G.camp.from={id:'nightdrive',beat:b,m:{harm:0}};G.start('nightdrive');G.set.mode='acro';window.lastS=G.story}",NIGHT[M])
        elif M in BUS: g.evaluate("(b)=>{G.start('lastbus');const m={eve:0};G.story.def.skip({m},b);G.toMenu();G.camp.from={id:'lastbus',beat:b,m};G.start('lastbus');window.lastS=G.story}",BUS[M])
        elif MID=='ship': g.evaluate("(b)=>{G.camp.from=b?{id:'ship',beat:b,m:{}}:null;G.start('ship');window.lastS=G.story}",SHIP.get(M))
        elif M in FRONT: g.evaluate("(b)=>{G.camp.from={id:'front',beat:b,m:{}};G.start('front');window.lastS=G.story}",FRONT[M])
        elif 'beat' in O: g.evaluate("([id,beat])=>{G.camp.mem.d.facts.intro=1;G.camp.mem.d.at=null;G.camp.from=null;G.start(id);const D=G.story.def,m={};D.skip&&D.skip({m},beat);G.toMenu();if(id==='tur')Object.assign(m,{krok:0,harm:1,barn:0,fled:0,down:0});COST.rows=[];G.camp.from={id,beat,m};G.start(id);window.lastS=G.story}",[MID,O['beat']])
        else: g.evaluate(f"ui.brief('{MID}');COST.frame();document.querySelector('#b-start').click();window.lastS=G.story;0")
        if PROF: s.send('Profiler.setSamplingInterval',{'interval':200});s.send('Profiler.start');s.send('HeapProfiler.startSampling',{'samplingInterval':4096,'includeObjectsCollectedByMajorGC':True,'includeObjectsCollectedByMinorGC':True})
        if 'gc' in O: b.start_tracing(page=g,categories=['devtools.timeline','v8','disabled-by-default-v8.gc'])
        # how each part of Last Light was flown, for budget.py: seconds with the drone in the air, how close it came to those it is after, tries, and if the part was done
        if MID=='tur': g.evaluate("(()=>{const f=window.brain0,F=window.FLOWN={},B=G.story.def.beats.map(b=>b.id);let bad=null;window.brain0=()=>{f();const S=G.story;if(!S)return;const b=S.beat.id,q=G.q.p,o=F[b]||(F[b]={air:0,near:1e3,tries:1,done:false});for(const k in F)if(B.indexOf(k)<B.indexOf(b))F[k].done=true;if(S.failed&&S.failed!==bad)o.tries++;bad=S.failed;if(G.q.dead||G.ops.launch.hold||S.failed)return;o.air+=1/60;for(const t of b==='kvern'?[{x:100,z:742}]:(S.hunters||[]).filter(h=>h.v.alive).map(h=>h.v))o.near=Math.min(o.near,Math.hypot(t.x-q[0],t.z-q[2]))}})()")
        t0=time.time();n=0
        while n<(66 if M=='intro' else SEC)*60 and time.time()-t0<float(O.get('max',420)):
            r=g.evaluate("(()=>{let i=0;for(;i<120&&G.state==='fly';i++)brain0();return [G.state,i]})()");n+=120
            if r[0]!='fly':break
        g.evaluate("for(let i=0;i<30;i++)COST.frame();0")
        if 'gc' in O:
            E=[e for e in json.loads(b.stop_tracing())['traceEvents'] if e.get('ph')=='X'];sm=lambda l:f"{len(l)}, {sum(l)/max(1,len(l)):.2f} ms on average, {max(l,default=0):.1f} longest"
            print('collections: small',sm([e['dur']/1000 for e in E if e['name']=='MinorGC']),'| large',sm([e['dur']/1000 for e in E if e['name']=='MajorGC']))
        if PROF:
            h=s.send('HeapProfiler.stopSampling')['profile'];r=s.send('Profiler.stop')['profile'];N=max(1,g.evaluate('COST.rows.length'))
            d={}
            def walk(x):
                f=x['callFrame'];q=f"{f['functionName'] or 'anon'}:{f['lineNumber']}:{f['columnNumber']}";d[q]=d.get(q,0)+x['selfSize'];[walk(y) for y in x['children']]
            walk(h['head']);T=sum(d.values());print(f'memory {T/N/1024:.1f} kB a frame')
            for k,v in sorted(d.items(),key=lambda a:-a[1])[:40]:print(f'  {v/N/1024:7.2f} kB  {k}')
            d={};nn={x['id']:x for x in r['nodes']}
            for a,t in zip(r['samples'],r['timeDeltas']):f=nn[a]['callFrame'];q=f"{f['functionName'] or 'anon'}:{f['lineNumber']}:{f['columnNumber']}";d[q]=d.get(q,0)+t
            T=sum(d.values());print('time')
            for k,v in sorted(d.items(),key=lambda a:-a[1])[:40]:print(f'  {v/N/1000:7.3f} ms  {k}')
        R=g.evaluate("COST.rows");json.dump(R,open(f'{OUTD}/{M}.json','w'));end=g.evaluate("[G.state,G.t.toFixed(0),G.sent,G.story?G.story.beat.id:'']")
        report(M,R,end,t0)
        if end[0]=='pause': STOPPED=1;print('FAIL',M,'was paused, so it was not flown and not measured') # the radio fell out
        if MID=='tur': F=g.evaluate("FLOWN");json.dump(F,open(f'{OUTD}/{M}.flown.json','w'));print('   flown: '+'  '.join(f"{k} {f['air']:.0f} s in the air, {f['near']:.1f} m, tries {f['tries']}{'' if f['done'] else ', not done'}" for k,f in F.items() if f['near']<1e3 or k in('jordet','pair','bikes','farm','heavy','kvern')))
    b.close()
sys.exit(STOPPED)
