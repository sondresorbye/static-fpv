# How his own motors sound beside a wall, from 4 m to 0.3 m: level against the open field, and the pitch of what comes back. python3 test/sound/wall.py
import sys,os,base64;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from moments import *
R=[4,3,2,1.4,1,.7,.5,.35]
with sync_playwright() as p:
    b,g=page(p,320,200,init=AUDIO,clock=5);g.evaluate(open(HERE+'/kit.js').read())
    # the end wall of a house in the ruined town, seen along its length
    w=g.evaluate("""(()=>{S.begin('free',22);G.units.men.length=0;const m=G.snd.c.room,H=G.world.ruins['Block 1'],y=H.y+2.2;let best;for(const n in G.world.ruins){const B=G.world.ruins[n];for(let gx=-24;gx<=24;gx+=8)for(let gz=-24;gz<=24;gz+=8)for(const c of G.world.solids.get(B.x+gx,B.z+gz)||[]){
        const long=Math.max(c.hx,c.hz),thin=Math.min(c.hx,c.hz);if(long<2.5||c.y1-c.y0<2.4)continue;for(const s of [-1,1]){const loc=c.hx<c.hz?[s*(thin+6),0]:[0,s*(thin+6)],W=(x,z)=>[c.x+x*c.c+z*c.s,(c.y0+c.y1)/2,c.z-x*c.s+z*c.c],a=W(...loc),e=W(loc[0]*.9,loc[1]*.9),l=Math.hypot(e[0]-a[0],e[2]-a[2]),d=[(e[0]-a[0])/l,0,(e[2]-a[2])/l];
        if(a[1]-G.world.height(a[0],a[2])<1)continue;const f=o=>m.ray(a[0]-d[2]*o,a[1],a[2]+d[0]*o,d[0],0,d[2],12),v=[-1.5,-.7,0,.7,1.5].map(f),sp=Math.max(...v)-Math.min(...v);if(v[2]>5.8&&v[2]<6.2&&sp<.05&&(!best||long>best.long))best={a,d,r:v[2],sp,n,long}}}}
      const at=r=>best.a.map((x,i)=>x+best.d[i]*(best.r-r)),P=[[0,20,G.world.height(20,300)+30,300],[2,20,G.world.height(20,300)+30,300]];let t=2.01;for(const r of %s){P.push([t,...at(r)],[t+1.99,...at(r)]);t+=2}
      S.om=1700;S.path(P,null);const L=at(0);S.rs=[];S.each=T=>{if(T>2.2)S.rs.push([+T.toFixed(2),+m.r.l.toFixed(2),+m.r.r.toFixed(2),+m.r.v.toFixed(2),+m.w.room.toFixed(2),+m.w.street.toFixed(2)])};
      // he looks along the wall, so that it is on his right
      const lk=G.cam.lookAt.bind(G.cam);G.cam.lookAt=()=>{const c=G.cam.position;lk(c.x+best.d[2],c.y,c.z-best.d[0])};return best})()"""%R)
    g.evaluate('S.run(18)');x=np.frombuffer(base64.b64decode(g.evaluate('S.wav()')),np.float32).reshape(-1,2);rs=g.evaluate("S.rs");b.close()
print(w)
def seg(t): return x[int((t+.8)*48000):int((t+1.9)*48000)]
db=lambda v:20*np.log10(np.sqrt((v**2).mean())+1e-9)
def spec(v):
    n=4096;W=np.hanning(n);return np.mean([abs(np.fft.rfft(v[i:i+n]*W))**2 for i in range(0,len(v)-n,n//2)],0)
F=np.fft.rfftfreq(4096,1/48000);base=seg(0);S0=[spec(base[:,c]) for c in (0,1)]
print('open air  %.1f %.1f dB'%(db(base[:,0]),db(base[:,1])))
for i,r in enumerate(R):
    v=seg(2+2*i);q=[z for z in rs if z[0]>3.5+2*i][0]
    s=spec(v[:,1])-0*S0[1];
    # pitch: the lag of the highest peak of the autocorrelation of the noise between 300 Hz and 6 kHz on the wall's side, motors' own tones flattened
    from scipy.ndimage import median_filter
    m=(F>250)&(F<7000);l=median_filter(np.log(s+1e-12),9);l=l[m]-np.convolve(np.pad(l,200,'edge'),np.ones(401)/401,'valid')[m];ac=np.abs(np.fft.rfft(l*np.hanning(len(l)),8192));tau=np.arange(len(ac))/(8192*(F[1]-F[0]));k=(tau>.0015)&(tau<.03);got=tau[k][ac[k].argmax()]*343/2
    print('%.2f m: wall side %+.1f dB, far side %+.1f dB, felt l/r/v %s, room %s street %s, heard distance %.2f m = %.0f Hz'%(r,db(v[:,1])-db(base[:,1]),db(v[:,0])-db(base[:,0]),q[1:4],q[4],q[5],got,343/2/got))
