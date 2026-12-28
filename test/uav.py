import simlib,sys
if 'pics' not in sys.argv: simlib.nodraw()
else: sys.argv.remove('pics')
from lib import *
# The search drone: dots stand still, fade, and the soldiers' marker only moves at a sweep. python3 uav.py [storm forest] [pics]: with pictures at set times after a sweep, in /tmp/uav
src=open('new.py').read();P0=open('play.py').read();exec(P0.split('with sync_playwright')[0])
nb='window.nb='+src.split('window.nb=')[1].split('"""')[0]
D='/tmp/uav/';os.makedirs(D,exist_ok=True)
ok=lambda n,c,x='':print(('OK   ' if c else 'FEIL ')+n,x)
def pic(g,n):g.evaluate("G.draw(.06);G.draw(.06);ui.tick(.3);0");g.screenshot(path=D+n+'.png')
# steps until s seconds after the start of a sweep
g_to="""window.live=()=>{if(G.lost){G.lost.t=9}nb();step()};window.at=(s)=>{const u=G.uav;let n=0;const age=()=>u.every-u.next;while(n++<900&&!(Math.abs(age()-s)<.011&&!G.lost))live();return +age().toFixed(2)};0"""
with sync_playwright() as p:
    b,g=page(p,1280,800,init=MOCK);g.evaluate(BOT);g.evaluate(nb);g.evaluate(g_to)
    only=sys.argv[1:] or ['storm','forest']
    for m in only:
        g.evaluate(f"G.toMenu();ui.brief('{m}');0");g.wait_for_timeout(200);g.screenshot(path=D+m+'_brief.png')
        g.evaluate(f"G.set.danger=0;G.start('{m}');0");early=g.evaluate("G.uav.pings.length+(G.uav.main?1:0)");pic(g,m+'_start')
        g.evaluate("for(let i=0;i<300&&!(G.uav.told&&G.uav.next<3.55);i++)live();0");pic(g,m+'_first')
        g.evaluate("window.cam0=G.camera;G.camera=()=>{};0");g.evaluate("(()=>{const c=G.cam,p=G.uav.model.position;G.uav.lamp.visible=true;c.position.set(G.base.x,G.world.height(G.base.x,G.base.z)+3,G.base.z);c.lookAt(p.x,p.y-25,p.z);})()");pic(g,m+'_up');g.evaluate("G.camera=cam0;0")
        r=g.evaluate("""(()=>{let bad=0,moved=0,sweeps=0,maxAge=0,last=null,lm=null;const pos=new Map();
          for(let i=0;i<60*24&&G.state==='fly';i++){live();const u=G.uav;if(u.r===-1&&last>=0)sweeps++;last=u.r;
            for(const e of u.pings){maxAge=Math.max(maxAge,e.t);const k=pos.get(e);if(k&&(k[0]!==e.x||k[1]!==e.z))moved++;pos.set(e,[e.x,e.z]);}
            const a=u.main&&u.main.x+','+u.main.z;if(lm&&a&&a!==lm.a&&u.r<0&&last<0&&lm.r<0&&lm.men.some(q=>q.alive&&!q.gone))bad++;lm=a?{a,r:u.r,men:u.main.men}:null;}
          return {bad,moved,sweeps,maxAge:+maxAge.toFixed(2),main:!!G.uav.main}})()""")
        ok(m,not r['bad'] and not r['moved'] and not early and r['sweeps']>=5 and r['maxAge']<3.2,r)
        for s in [.45,.9,2.1,3.9]: print(m,s,g.evaluate(f"at({s})"),g.evaluate("[G.uav.pings.length,G.uav.main&&G.uav.main.label,G.m.targets(G).length].join()"));pic(g,f'{m}_{s}')
        g.evaluate("G.set.nav=0;0");pic(g,m+'_off');g.evaluate("G.set.nav=1;0")
    # the other missions: the main vehicle steady, the rest by sweep
    if len(sys.argv)<2:
        for m,p0 in [('convoy',[-10,-700]),('free',[20,420])]:
            g.evaluate(f"G.start('{m}');0");g.evaluate("p0=>{G.world.wind=[0,0,0];for(let i=0;i<150;i++){P.axes=[0,0,-.4,0,0,0,0,0];step();G.q.p=[p0[0],G.world.height(...p0)+30,p0[1]];G.q.v=[0,0,0];G.q.w=[0,0,0]}}",p0);pic(g,m)
            print(m,g.evaluate("JSON.stringify([G.state,G.lost&&G.lost.why,G.uav.pings.length,G.m.targets(G).map(t=>t.label)])"))
    b.close()
