# Cost of every mission while it is played: triangles and draw calls for ordinary frames and for frames that also draw the corner
# picture or the grenade camera, and milliseconds per step of the simulation. python3 perf_all.py [low|med|high]
import all as W
from all import *
Q=sys.argv[1] if len(sys.argv)>1 else 'med'
with sync_playwright() as p:
    b,g=page(p,640,400,init=ns['MOCK']+f";localStorage.setItem('frontlinje.set',JSON.stringify({{look:4,quality:'{Q}'}}))");b.close()
    P0=ns['MOCK'];ns['MOCK']=P0+f";localStorage.setItem('frontlinje.set',JSON.stringify({{look:4,quality:'{Q}'}}))"
    b,g=ready(p,480,300)
    g.evaluate("""window.shotc=()=>{const I=G.r.info,f=()=>{I.reset();G.draw(.001);return [I.render.calls,I.render.triangles]};I.autoReset=false;const C=G.ops.cut,B=G.bomb.eye;C.k=9;B.k=9;const a=f();C.k=-1;B.k=-1;const b=(C.on||G.bomb.on)?f():a;I.autoReset=true;return [a,b]};
     window.meas=(m,k)=>{G.set.tempo='high';window.S={};window.TT=null;window.job=null;window.vi=0;G.start(m,k);const T=[],a=[0,0],c=[0,0];let men=0,n=0;for(let i=0;i<60*150&&G.state==='fly';i++){brain();wits();help();const t=performance.now();step();T.push(performance.now()-t);men=Math.max(men,G.units.men.length);if((i%2400===600&&(n<2))||(G.ops.cut.on&&!G.obsOn&&i%40===0&&n<4)){n++;const s=shotc();for(const e of [0,1]){a[e]=Math.max(a[e],s[0][e]);c[e]=Math.max(c[e],s[1][e])}}}T.sort((x,y)=>x-y);return {vanlig:a,alt:c,men,ms:+(T.reduce((x,y)=>x+y,0)/T.length).toFixed(2),p99:+T[T.length*.99|0].toFixed(1),max:+T.at(-1).toFixed(1)}};0""")
    print(f"{'':18s}{'vanlig bilde':>20s}{'bilde som tegner alt':>24s}{'mann':>6s}{'ms snitt':>10s}{'99 %':>7s}{'verst':>7s}")
    for m,k in [(x.split('.')+[''])[:2] for x in (sys.argv[2].split(',') if len(sys.argv)>2 else ['front','storm','storm.bomber','forest','ruins','course','supply.bomber','convoy','jammer','recon','free'])]:
        r=g.evaluate(f"meas('{m}','{k}')");f=lambda q:f"{q[1]/1e6:.2f} M / {q[0]}"
        print(f"{m+' '+k:18s}{f(r['vanlig']):>20s}{f(r['alt']):>24s}{r['men']:6d}{r['ms']:10.2f}{r['p99']:7.1f}{r['max']:7.1f}",flush=True)
    b.close()
