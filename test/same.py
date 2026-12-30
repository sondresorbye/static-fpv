# Is the flight the same without a picture? The same pilot flies the same mission with the same random numbers in Node (no picture), in Chrome
# without drawing, and in Chrome with a picture every tenth of a second. After every step the whole state goes into a checksum: the drone,
# every man and vehicle, every round in the air, the link, the score, and how many random numbers were used. One bit off anywhere is a FAIL.
# Node and Chrome have different versions of V8, whose sin, pow and so on differ in the last bit, and soon the flights are then different ones.
# So both get those functions from src/rec/math.js here, and what is compared is the game.
# python3 same.py [missions, default tur kroner blokk front] [sec=60] [every=6: a picture every six steps]
#   own: only the two in Chrome, with the built page and Chrome's own functions, nothing replaced
import simlib,sys,os,time
from lib import *
import lib
LOG=r"""
window.sum=()=>{const f=new Float64Array(1),u=new Uint32Array(f.buffer);let a=0x811c9dc5,b=0x1234567;
 const put=(v)=>{f[0]=typeof v==='number'?v:v?1:0;a=Math.imul(a^u[0],0x01000193);a=Math.imul(a^u[1],0x01000193);b=Math.imul(b^(a>>>7),0x85ebca6b)+u[0]|0};
 return {put,get:()=>(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')}};
window.deep=(H,o,d,seen)=>{ // every number in a thing that flies or fires, wherever it lies
 if(o===null||o===undefined)return;const t=typeof o;if(t==='number'||t==='boolean')return H.put(o);if(t==='string')return H.put(o.length);if(t!=='object'||d<0||seen.has(o))return;seen.add(o);
 if(o.isObject3D||o.isMaterial||o.isBufferGeometry||o.isTexture)return;if(Array.isArray(o)||ArrayBuffer.isView(o)){H.put(o.length);if(o.length<400)for(const v of o)deep(H,v,d-1,seen);return}
 for(const k of Object.keys(o))deep(H,o[k],d-1,seen)};
window.flown=(id,n,every,brain)=>{simSeed(4711);simClock.now=1e5;const H=sum(),marks=[];G.start(id);let pics=0;
 for(let i=0;i<n&&G.state==='fly';i++){brain();const q=G.q,s=new Set();
  for(const l of [q.p,q.v,q.q,q.w,q.om,q.eff])for(const v of l)H.put(v);for(const v of [q.soc,q.vbat,q.dead,q.armed,G.link.v,G.link.c,G.t,G.left,G.sent,G.score,G.hits,G.men,G.units.men.length,simClock.count,simClock.now])H.put(v);
  for(const m of G.units.men){H.put(m.x);H.put(m.y);H.put(m.z);H.put(m.yaw);H.put(m.alive);H.put(m.t)}
  for(const v of G.units.vehicles){H.put(v.x);H.put(v.y);H.put(v.z);H.put(v.yaw);H.put(v.v);H.put(v.alive);H.put(v.hp)}
  deep(H,G.threats.live,3,s);deep(H,G.threats.stat,2,s);const c=G.cam.position;H.put(c.x);H.put(c.y);H.put(c.z);for(const v of G.cam.quaternion.toArray())H.put(v);
  if(every&&i%every===0){G.draw(every/60);pics++}
  if(i%60===59)marks.push(H.get())}
 const r={marks,end:H.get(),pics,steps:Math.round(G.t*60),t:+G.t.toFixed(2),sent:G.sent,score:G.score,men:G.men,hits:G.hits,p:G.q.p.map(v=>v.toFixed(12)).join(' '),rnd:simClock.count,xp:G.career.r.xp,why:G.result?JSON.stringify(G.result):G.state};G.toMenu();return r};0
"""
MAP=r"""(()=>{const H=sum(),W=G.world,n={};for(const k of ['solids','trunks']){n[k]=0;for(const l of W[k].m.values())for(const o of l){n[k]++;for(const v of Object.values(o))if(typeof v==='number')H.put(v)}}
 for(let i=0;i<4e4;i++){const x=(i%200)*11.9-1190,z=(i/200|0)*11.9-1190;H.put(W.height(x,z))}return {...n,sum:H.get()}})()"""
FAKE=open('../src/rec/math.js').read()
def ready(p,m,math=True):
    import camp
    init=(FAKE if math else '')+camp.MOCK
    g=page(p,320,200,init=init,clock=1)[1]
    if m in ('tur','daggry','kroner','blokk','bro'):
        camp.pilots(g);g.evaluate(f"{camp.skill(m,'A' if m in ('kroner','blokk','bro') else 'good')};window.brain0=go1;0")
    elif m=='front':
        g.evaluate(camp.BOT);g.evaluate(open('frontpilot.js').read());g.evaluate("G.set.voice='off';G.set.mode='acro';window.brain0=()=>{pilot();step()};0")
    else:
        import all as W
        for s in W.PARTS: g.evaluate(s)
        g.evaluate("G.set.voice='off';window.WV=1;window.SUP=1;window.TT=null;window.S={};window.brain0=()=>{brain();wits();help();step()};0")
    g.evaluate(LOG);g.evaluate("G.set.danger=1;0");return g
if __name__=='__main__':
    A=sys.argv[1:];o=dict(x.split('=') for x in A if '=' in x);own='own' in A;M=[x for x in A if '=' not in x and x!='own'] or ['tur','kroner','blokk','front'];n=int(60*float(o.get('sec',60)));ev=int(o.get('every',6));bad=0
    import tempfile,subprocess
    from playwright.sync_api import sync_playwright as chrome
    T=tempfile.TemporaryDirectory();subprocess.run(['node','sim/pack.mjs',T.name+'/sim.json','plain',lib.FILE,T.name+'/page.html'],check=True);simlib._pack[0]=T.name+'/sim.json'
    if not own: lib.URL='file://'+T.name+'/page.html'
    with chrome() as c:
        for m in M:
            R=[]
            for name,p,e in ((('Node, no picture',simlib.Sim(),0),) if not own else ())+(('Chrome, not drawn',c,0),('Chrome, drawn',c,ev)):
                t=time.time();g=ready(p,m,not own);mp=g.evaluate(MAP);t1=time.time();r=g.evaluate(f"flown('{m}',{n},{e},brain0)");R.append((name,mp,r));g.close()
                print(f"     {m:7s} {name:18s} start {t1-t:5.1f} s, flight {time.time()-t1:6.1f} s  map {mp['sum']}  end {r['end']}  {r['steps']} steps, {r['pics']} pictures, {r['sent']} drones, {r['men']} men, {r['score']} points, {r['rnd']} random numbers",flush=True)
            a=R[0]
            if a[2]['why']=='pause': bad+=1;print(f'FAIL {m}: the game was paused, nobody flew',flush=True)
            for b in R[1:]:
                same=a[1]==b[1] and {**a[2],'pics':0}=={**b[2],'pics':0};bad+=not same
                k=next((i for i,(x,y) in enumerate(zip(a[2]['marks'],b[2]['marks'])) if x!=y),None)
                print(('OK   ' if same else 'FAIL ')+f"{m}: {b[0]} is the same flight as {a[0]}",'' if same else ('the map is different' if a[1]!=b[1] else f'apart in second {k}',a[2]['p'],b[2]['p']),flush=True)
    sys.exit(bool(bad))
