# Pictures of the marks and the pulse, to /tmp/play-mark. python3 marklook.py [front block wood tank kinds]
import re
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
OUT='/tmp/play-mark/';os.makedirs(OUT,exist_ok=True)
# hang(p, t): the drone stands still at p (height over the ground, or y with abs) and looks at t. hold(s) lets the world go on for s seconds
HANG="""
window.hang=(p,t,o={})=>{const w=G.world,y=o.abs?p[1]:w.height(p[0],p[2])+p[1],ty=o.abs?t[1]:w.height(t[0],t[2])+t[1],dx=t[0]-p[0],dz=t[2]-p[2],tilt=G.tilt()*Math.PI/180,yaw=Math.atan2(-dx,-dz),pit=Math.atan2(ty-y,Math.hypot(dx,dz))-tilt+(o.up||0);
 const a=Math.cos(yaw/2),b=Math.sin(yaw/2),c=Math.cos(pit/2),d=Math.sin(pit/2);window.HG={p:[p[0],y,p[2]],q:[a*c,a*d,b*c,-b*d]};pin();G.camera(.01)};
// a clip from the observer drone has its own camera, and is ended
window.pin=()=>{if(G.reel){G.reel.next=null;if(G.reel.film)G.reel.film.end()}const q=G.q;q.dead=false;q.armed=true;G.lost=null;G.obsOn=false;G.left=Math.max(5,G.left);G.ops.launch.hold='';q.p=HG.p.slice();q.q=HG.q.slice();q.v=[0,0,0];q.w=[0,0,0];q.soc=.9;G.link.jam=0;G.threats.quiet=o_quiet?G.threats.t+9:0;G.rc&&(G.rc.r=G.rc.p=G.rc.y=0)};
window.o_quiet=true;
window.hold=(s)=>{for(let i=0;i<s*60;i++){pin();G.input.poll();G.fly(1/60);G.world.time+=1/60;G.fx.update(1/60,G.cam.position)}pin();G.camera(.01)};
// to a moment of the pulse: s seconds after it started
window.pulse=(s)=>{for(let i=0;i<900&&G.uav.r<0;i++)hold(1/60);hold(s)};
0"""
def look(g,n):
    r=g.evaluate("(()=>{G.r.info.autoReset=false;G.draw(.03);G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;ui.tick(.3);return i.calls+' calls '+(i.triangles/1e6).toFixed(2)+' M, marks '+G.uav.pings.length+', r '+Math.round(G.uav.r)+' '+G.m.targets(G).map(t=>t.label).join(' | ')})()")
    g.screenshot(path=OUT+n+'.png');print(n,r,flush=True)
if __name__=='__main__':
    W=sys.argv[1:] or ['front','block','wood']
    with sync_playwright() as p:
        b,g=page(p,960,540,init=MOCK);g.evaluate(BOT);g.evaluate(HANG);g.evaluate("G.snd.start=()=>{};0")
        if 'front' in W:
            g.evaluate("G.start('front');hang([20,30,470],[20,0,300]);hold(20);const e=G.units.enemies().filter(m=>!m.trench);const s=e[0]||G.units.enemies()[0];hang([s.x+10,7,s.z+60],[s.x,1,s.z]);0")
            for s in [.5,.35,.3,.35,1.6]:
                g.evaluate(f"{'pulse' if s==.5 else 'hold'}({s});0");look(g,f'front_{s}_{int(time.time()*10)%1000}')
        if 'block' in W:
            g.evaluate("G.camp.mem.d.at=null;G.start('blokk');{const h=G.story.h,a=h.w(-7,12,34),b=h.w(-7,11.5,0);hang(a,b,{abs:1})};hold(3);pulse(.8);0");look(g,'block1');g.evaluate("hold(.8)");look(g,'block2')
        if 'wood' in W:
            g.evaluate("G.camp.mem.d.at=null;G.start('kroner');hold(0)") if False else None
            g.evaluate("G.camp.mem.d.at=null;G.start('kroner');{const r=G.story.r.v;hang([r.x,3,r.z+1],[r.x,3,r.z-30]);const f=()=>{const v=G.story.r.v,y=v.yaw;hang([v.x-Math.sin(y)*24,3.2,v.z-Math.cos(y)*24],[v.x,1.4,v.z])};for(let i=0;i<240;i++){f();hold(1/60)}window.follow=f};0");look(g,'wood1')
            g.evaluate("for(let i=0;i<300&&G.uav.r<0;i++){follow();hold(1/60)}for(let i=0;i<42;i++){follow();hold(1/60)};0");look(g,'wood2')
        b.close()
