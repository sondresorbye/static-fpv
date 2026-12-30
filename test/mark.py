# The kinds of marks and the pulse: only enemies are red, only the mission has the mission colour, the pulse marks where he stood, never
# follows, fades, and is off where it is meant to be off. python3 mark.py
from simlib import nodraw;nodraw() # no picture is looked at: it runs in Node
exec(open('marklook.py').read().split("if __name__=='__main__':\n    W=")[0])
bad=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FAIL ')+n,x,flush=True)
    if not c: bad.append(n)
SPY="""
// every colour that is stroked or filled on the marker canvas in one picture, without the dark edges
window.inks=(f)=>{const g=G.nav.c.getContext('2d'),S=new Set(),P=CanvasRenderingContext2D.prototype;for(const k of ['stroke','fill','fillText'])g[k]=function(...a){S.add(String(k==='stroke'?this.strokeStyle:this.fillStyle).toLowerCase());return P[k].apply(this,a)};f();for(const k of ['stroke','fill','fillText'])delete g[k];return [...S]};
window.fake=(x,y,z,o={})=>({x,y,z,alive:true,...o});
0"""
COL={k:re.search("  "+k+r": '(#\w+)'",open(ROOT+'/src/brand.js').read())[1] for k in('goal','own','foe')}
RUN="""(()=>{for(let i=0;i<60*%d&&G.state==='fly';i++){go1();const S=G.story;if(!S)break;const id=S.beat.id,q=Q[id]=Q[id]||{t:0,ring:0,scan:{},out:[],K:{}};q.t+=1/60;if(G.uav.r>=0)q.ring++;q.scan[S.scan]=1;
                  if(i%%30===0){const a=audit(G);for(const k in a[0])q.K[k]=1;for(const o of a[1])if(!q.out.includes(o))q.out.push(o)}}return G.state})()"""
if __name__=='__main__':
    with sync_playwright() as p:
        b,g=page(p,960,540,init=MOCK);g.evaluate(BOT);g.evaluate(PILOT);g.evaluate(open('pilots.js').read());g.evaluate(open('chasepilot.js').read());g.evaluate(HARD);g.evaluate(HANG);g.evaluate('window.COL='+json.dumps(COL)+';0');g.evaluate(SPY);g.evaluate("G.snd.start=()=>{};0")
        # ---- one kind at a time ----
        g.evaluate("G.start('storm');G.world.weather('summer');o_quiet=true;hang([20,14,500],[20,0,455]);hold(.2);window.TT=G.m.targets;0")
        r=g.evaluate("""()=>{const c=COL,h=G.world.height(20,470),o={},p=(e)=>({x:14,y:h+2,z:465,...e});
         for(const [k,t,e] of [['place',p({label:'x',main:true})],['goal',p({label:'x',main:true,u:fake(14,h+1,465)})],['foe',p({u:fake(14,h+1,465)})],['own',p({label:'x',own:true})],['pulse',null,1]]){G.uav.pings=e?[{m:fake(14,h+1,465),x:14,y:h+1,z:465,t:.6,v:false,b:null,room:null,weak:false}]:[];
          const s=inks(()=>G.nav.draw(.02,t?[t]:[]));o[k]=[s.includes(c.goal),s.includes(c.foe),s.includes(c.own)].map(Number).join('')}
         G.uav.pings=[];return o}""")
        ok('colours (mission, enemy, ours)',r==dict(place='100',goal='110',foe='000',own='001',pulse='010'),r)
        # ---- the pulse, over the real front ----
        g.evaluate("""G.start('storm');G.world.weather('summer');G.set.danger=0;hang([20,30,430],[20,0,300]);hold(1);
          window.R={n:0,times:[],moved:0,follow:0,old:0,at:0,ahead:0,far:0};{const S=new Map();let r=-1,t=0;for(let i=0;i<60*21;i++){hold(1/60);t+=1/60;const u=G.uav;if(u.r>=0&&r<0)R.times.push(+t.toFixed(2));
           for(const e of u.pings){const k=S.get(e);if(!k){R.n++;S.set(e,[e.x,e.z]);if(Math.hypot(e.x-e.m.x,e.z-e.m.z)>1.5)R.at++;if(u.r>=0&&Math.hypot(e.x-u.ox,e.z-u.oz)>u.r+2)R.ahead++}else{if(k[0]!==e.x||k[1]!==e.z)R.moved++;R.follow=Math.max(R.follow,Math.hypot(e.m.x-e.x,e.m.z-e.z))}R.old=Math.max(R.old,e.t)}r=u.r}}0""")
        # and one who is moved six metres while his mark is there
        g.evaluate("""for(let i=0;i<900&&!G.uav.pings.some(e=>e.t<.1);i++)hold(1/60);{const e=G.uav.pings.find(e=>e.t<.1),x=e.x,z=e.z;e.m.x+=6;hold(1/30);R.away=Math.hypot(e.m.x-e.x,e.m.z-e.z);R.moved+=e.x!==x||e.z!==z||!G.uav.pings.includes(e)}0""")
        r=g.evaluate("R");gaps=[round(y-x,2) for x,y in zip(r['times'],r['times'][1:])]
        ok('the pulse goes every five seconds',len(gaps)>=2 and all(abs(x-5)<.1 for x in gaps),gaps)
        ok('marks him where he stood, when the ring is there',r['n']>10 and not r['at'] and not r['ahead'],[r['n'],r['at'],r['ahead']])
        ok('does not follow him',not r['moved'] and r['away']>5.9,r['away'])
        ok('and is gone after a while',r['old']<4.4,r['old'])
        r=g.evaluate("(()=>{const a=[0,.5,1.5,2.5,3.5,4.2].map(t=>+G.nav.age(t).toFixed(2));return a})()");ok('fades evenly',r[1]==1 and all(x>=y for x,y in zip(r,r[1:])) and r[-1]<.1,r)
        r=g.evaluate("(()=>{const n=document.createElement('canvas');G.uav.wipe();const m=G.units.enemies()[0];hang([m.x,20,m.z+40],[m.x,0,m.z]);G.uav.shot(m);const a=G.uav.pings.length;G.uav.shot(m);G.uav.shot(m);return [a,G.uav.pings.length,G.uav.pings[0].m===m]})()");ok('who fires at the drone is marked at once, one time',r==[1,1,True],r)
        r=g.evaluate("(()=>{G.uav.wipe();G.lost={t:0,why:'x'};let n=0;for(let i=0;i<60*8;i++){G.uav.update(1/60);if(G.uav.r>=0)n++}G.lost=null;return n})()");ok('no pulse without a picture',r==0,r)
        # ---- in the real missions: what is red and what is not ----
        # a weapon of theirs is an enemy also while nobody is at it, as long as it is whole: the gun in Block 9 waits for the next man, and breaking it is
        # the deed. It counts only when the thing that can be hit has the same name and stands right there
        g.evaluate("""window.thing=(G,t)=>!!G.story&&G.story.stage.props.some(p=>p.live&&p.name&&p.name===t.label&&Math.hypot(p.x-t.x,p.z-t.z)<1.5);0""")
        g.evaluate("""window.audit=(G)=>{const out=[],K={};for(const t of G.m.targets(G)){const k=kind(t);K[k]=(K[k]||0)+1;const u=t.u,enemy=u?!u.own&&!t.own:G.units.enemies().some(m=>m.alive&&Math.hypot(m.x-t.x,m.z-t.z)<6)||thing(G,t);if((k==='goal'||k==='foe')&&!enemy)out.push(t.label+' is '+k+' but not an enemy');if(k==='own'&&u&&!u.own&&u.side!==1&&G.units.enemies().includes(u))out.push(t.label+' is ours but an enemy')}return [K,out]};
          window.kind=(t)=>t.kind||(t.gap?'gap':t.own?'own':t.u?(t.main||t.label?'goal':'foe'):'place');0""")
        for m in ['free','course']:
            g.evaluate(f"G.start('{m}');o_quiet=true;hang([G.base.x,20,G.base.z-60],[G.base.x,0,G.base.z-160]);hold(3);0");k,o=g.evaluate("audit(G)");ok('kinds '+m,not o,[k,o])
        # ---- the stories: on where the table says, off everywhere else ----
        WANT={'tur':['kvern'],'daggry':['lettingen','siste'],'kroner':['road','bridge'],'blokk':['fourth','stairs','gun','open','cross'],'tower':['floors','drop','fall'],'bro':['banks','marks','ring'],'train':['hunt','last'],'lastbus':[],'nightdrive':[],'snow':[]}
        g.evaluate("fly.train=fly.lastbus=fly.nightdrive=fly.snow=fly.tower=()=>{};0") # nobody flies here, every part is looked at from where the drone starts
        for m,w in WANT.items():
            g.evaluate(f"{skill(m,'good')};G.set.danger=.5;G.camp.mem.d.at=null;G.start('{m}');lastS=G.story;window.Q={{}};0")
            for i in range(14):
                r=g.evaluate(RUN%25)
                if r!='fly': break
            # the parts the pilot did not get to
            for k in g.evaluate("lastS.def.beats.filter(b=>!Q[b.id]).map(b=>b.id)"):
                g.evaluate(f"G.start('{m}');lastS=G.story;{{const S=G.story;S.cp={{...S.cp,id:'{k}',left:6}};S.rewind()}}0")
                g.evaluate(RUN%6)
            q=g.evaluate("Q");parts=g.evaluate("lastS.def.beats.map(b=>b.id)")
            for w1 in w: ok(f'{m}: part {w1} is in the story',w1 in parts)
            for k,v in q.items(): ok(f'{m} {k}',(bool(v['ring'])<=(k in w)) and not v['out'] and (k not in w or v['ring']>0 or v['t']<9),['%.0f s'%v['t'],'ring %.0f s'%(v['ring']/60),list(v['scan']),list(v['K']),v['out']])
        b.close()
    print('\n'+('ALL OK' if not bad else 'FAILED: '+', '.join(bad)));sys.exit(len(bad))
