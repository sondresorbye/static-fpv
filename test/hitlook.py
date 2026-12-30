# Pictures right after a hit, of the places where the view used to be covered: hitlook.py out=/tmp/hit [name ...]   HTML=another build
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
import lib
O=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a);OUT=O.get('out','/tmp/hit')+'/';os.makedirs(OUT,exist_ok=True);NAMES=[a for a in sys.argv[1:] if '=' not in a]
if os.environ.get('HTML'):lib.URL='file://'+os.environ['HTML'];URL=lib.URL
FRAME="window.frame=(dt)=>{G.input.poll();for(let i=0;i<2;i++)G.fly(dt/2);G.world.update(dt,G.cam.position);G.fx.update(dt,G.cam.position);G.osd.k=0;G.draw(dt);ui.tick(dt)};0"
# name: mission, part, what happens. MAN(i): the drone goes off beside enemy number i. PROP(n): beside the named target
HELP="""window.at=(x,y,z)=>{const q=G.q;q.p=[x,y,z];q.v=[0,0,-9];q.speed=9;G.loadLive=true;q.dead=false;G.ops.launch.air=99;G.ops.launch.guard=0;G.ops.launch.ride=null;G.ops.launch.saves=()=>false;G.flown=9};
window.beside=(p,r)=>{for(let i=0;i<12;i++){const e=[p[0]+Math.sin(i*.524)*r,p[1]+.3,p[2]+Math.cos(i*.524)*r];if(!G.world.collide(e,[0,0,0],.25)&&G.world.sees(...e,...p))return e}return p};
window.MAN=(f)=>{const m=G.units.enemies().filter(m=>!m.gone).find(f||(()=>1));at(...beside([m.x,m.y+.9,m.z],1));G.lose('crash')};
window.PROP=(n)=>{const p=G.story.stage.props.find(p=>p.name===n);at(p.x,p.y+.4,p.z+.5);G.lose('crash')};0"""
SHOTS=[('high_rise','tower','loop',"PROP('Firing post')"),('block9','blokk','fourth',"MAN((m)=>Math.abs(m.x+415)<2)"),('block9_gun','blokk','gun',"MAN()"),('engine','ship','down',"PROP('Main engine')"),
 ('crew','kroner','hunter',"PROP('Launch crew')"),('trench','front','dig',"MAN()"),('wire_jammer','wire','inside',"PROP('Jammer')"),('net','tur','kvern',"(()=>{const p=G.story.stage.props.find(p=>p.name==='Fuel tank');at(p.x-4.9,p.y+1,p.z);G.lose('crash')})()"),
 ('plane','blind','big',"(()=>{const S=G.story,H=S.hunt||S.h,a=H.a;at(...a.p);H.hit({p:a.p.slice(),zone:'wing'})})()"),('gun_truck','lastbus','way',"(()=>{const v=G.units.vehicles.find(v=>v.alive&&!v.own);at(v.x,v.y+1.5,v.z+2.6);G.lose('crash',{u:v})})()")]
with sync_playwright() as p:
    b,g=boot(p,960,540);g.evaluate(FRAME);g.evaluate(HELP)
    for n,m,beat,do in SHOTS:
        if NAMES and n not in NAMES:continue
        try:
            g.evaluate("([id,beat])=>{G.camp.mem.d.facts.intro=1;G.camp.from=null;G.start(id);const D=G.story.def,m={};if(!D.beats.some(b=>b.id===beat))throw Error('parts: '+D.beats.map(b=>b.id));D.skip&&D.skip({m},beat);if(id==='blokk')Object.assign(m,{lost:{},hurt:{},own:0,tank:0});G.toMenu();G.camp.from={id,beat,m};G.start(id);G.set.danger=0;for(let i=0;i<9&&G.story.film;i++){G.story.film.end();G.fly(1/60)}for(let i=0;i<70;i++)G.fly(1/60);for(let i=0;i<3;i++)frame(1/30)}",[m,beat])
            g.evaluate("()=>{"+do+"}")
            for k in range(26):g.evaluate("frame(1/30)")
            g.screenshot(path=OUT+n+'.png');print(n,g.evaluate("[G.ops.tv.V&&[G.ops.tv.V.hit,G.ops.tv.V.title,G.ops.tv.V.phase,G.ops.tv.V.blind],G.lost&&G.lost.at&&[G.lost.at.x-G.ops.tv.V.look[0],G.lost.at.y-G.ops.tv.V.look[1],G.lost.at.z-G.ops.tv.V.look[2]].map(v=>+v.toFixed(1))]"),flush=True)
        except Exception as e:print('FAIL',n,str(e)[:300],flush=True)
    b.close()
